"""Offline Indonesian GPU/ONNX TTS (F5-TTS-Indo / Piper VITS id_ID / MMS-TTS) + faster-whisper word alignment."""

from __future__ import annotations

import array
import difflib
import math
import re
import shutil
import subprocess
import tarfile
import urllib.request
import wave
from pathlib import Path
from typing import Any

from scripts.tts_normalizer import normalize_indonesian_tts_text

DEFAULT_PIPER_URL = (
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/"
    "vits-piper-id_ID-news_tts-medium.tar.bz2"
)


def _write_pcm16_mono_wav(path: Path, float_samples: list[float], sample_rate: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = array.array("h")
    for s in float_samples:
        clamped = max(-0.98, min(0.98, float(s)))
        pcm.append(int(clamped * 32767))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm.tobytes())


def _read_wav_duration(path: Path) -> float:
    with wave.open(str(path), "rb") as wf:
        frames = wf.getnframes()
        rate = wf.getframerate()
        return frames / float(rate) if rate > 0 else 0.0


def _concat_wavs_with_gaps(
    segment_wavs: list[Path],
    out_wav: Path,
    gap_sec: float = 0.22,
    tail_sec: float = 1.0,
) -> tuple[list[tuple[float, float]], float]:
    """Concatenate mono PCM WAV files (resampling via ffmpeg first if needed) and return per-segment (start, end) sec."""
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    target_sr = 24000
    norm_paths: list[Path] = []
    timings: list[tuple[float, float]] = []
    cursor_sec = 0.0

    for idx, src in enumerate(segment_wavs):
        norm = out_wav.parent / f"_norm_seg_{idx:02d}.wav"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(src),
                "-ac",
                "1",
                "-ar",
                str(target_sr),
                "-c:a",
                "pcm_s16le",
                str(norm),
            ],
            capture_output=True,
            check=True,
        )
        dur = _read_wav_duration(norm)
        start_s = cursor_sec
        end_s = start_s + dur
        timings.append((start_s, end_s))
        cursor_sec = end_s + gap_sec
        norm_paths.append(norm)

    # Combine PCM frames cleanly in Python
    gap_samples = b"\x00\x00" * int(gap_sec * target_sr)
    tail_samples = b"\x00\x00" * int(tail_sec * target_sr)
    raw_concat = out_wav.with_suffix(".raw.wav")
    with wave.open(str(raw_concat), "wb") as out_wf:
        out_wf.setnchannels(1)
        out_wf.setsampwidth(2)
        out_wf.setframerate(target_sr)
        for idx, p in enumerate(norm_paths):
            with wave.open(str(p), "rb") as in_wf:
                out_wf.writeframes(in_wf.readframes(in_wf.getnframes()))
            if idx < len(norm_paths) - 1:
                out_wf.writeframes(gap_samples)
            else:
                out_wf.writeframes(tail_samples)

    # Loudness normalization (-11.5 LUFS) to stereo 44.1kHz WAV
    res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(raw_concat),
            "-af",
            "loudnorm=I=-11.5:TP=-1.0:LRA=7",
            "-ac",
            "2",
            "-ar",
            "44100",
            str(out_wav),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0 or not out_wav.is_file():
        shutil.copyfile(raw_concat, out_wav)

    for p in norm_paths:
        p.unlink(missing_ok=True)
    raw_concat.unlink(missing_ok=True)

    total_sec = _read_wav_duration(out_wav)
    return timings, total_sec


def _proportional_word_timings(
    text: str, seg_start_sec: float, seg_end_sec: float, fps: int
) -> list[dict[str, Any]]:
    words = [w for w in re.split(r"\s+", text.strip()) if w]
    if not words:
        return []
    dur = max(0.3, seg_end_sec - seg_start_sec)
    weights = [max(2, len(re.sub(r"[^A-Za-z0-9]", "", w))) for w in words]
    total_w = float(sum(weights))
    cursor = seg_start_sec
    out = []
    for w, wt in zip(words, weights):
        w_dur = dur * (wt / total_w)
        s_f = int(round(cursor * fps))
        e_f = max(s_f + 1, int(round((cursor + w_dur) * fps)))
        out.append({"text": w, "startFrame": s_f, "endFrame": e_f})
        cursor += w_dur
    return out


def _align_whisper_words_to_script(
    target_text: str,
    recognized_words: list[tuple[str, float, float]],
    seg_start_sec: float,
    seg_end_sec: float,
    fps: int,
) -> list[dict[str, Any]]:
    target_tokens = [w for w in re.split(r"\s+", target_text.strip()) if w]
    if not target_tokens:
        return []
    if not recognized_words:
        return _proportional_word_timings(target_text, seg_start_sec, seg_end_sec, fps)

    norm_target = [re.sub(r"[^a-z0-9]", "", t.lower()) for t in target_tokens]
    norm_rec = [re.sub(r"[^a-z0-9]", "", r[0].lower()) for r in recognized_words]

    matcher = difflib.SequenceMatcher(None, norm_target, norm_rec)
    matched_times: list[tuple[float, float] | None] = [None] * len(target_tokens)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                _, rs, re_ = recognized_words[j1 + offset]
                matched_times[i1 + offset] = (seg_start_sec + rs, seg_start_sec + re_)

    # Fill unmatched spans by linear interpolation between nearest anchors
    n = len(target_tokens)
    idx = 0
    while idx < n:
        if matched_times[idx] is not None:
            idx += 1
            continue
        span_start = idx
        while idx < n and matched_times[idx] is None:
            idx += 1
        span_end = idx  # exclusive

        left_t = matched_times[span_start - 1][1] if span_start > 0 else seg_start_sec
        right_t = matched_times[span_end][0] if span_end < n else seg_end_sec
        if right_t <= left_t:
            right_t = left_t + 0.18 * (span_end - span_start)
        step = (right_t - left_t) / max(1, span_end - span_start)
        for k in range(span_end - span_start):
            s_t = left_t + k * step
            e_t = s_t + max(0.08, step)
            matched_times[span_start + k] = (s_t, e_t)

    aligned: list[dict[str, Any]] = []
    for tok, span in zip(target_tokens, matched_times):
        s_t, e_t = span or (seg_start_sec, seg_end_sec)
        s_f = int(round(s_t * fps))
        e_f = max(s_f + 1, int(round(e_t * fps)))
        aligned.append({"text": tok, "startFrame": s_f, "endFrame": e_f})
    return aligned


class OfflineIndonesianTTS:
    """Manages Indonesian TTS synthesis + faster-whisper alignment."""

    def __init__(
        self,
        models_dir: Path,
        assets_dir: Path,
        engine: str = "auto",
        piper_url: str = DEFAULT_PIPER_URL,
        f5_repo: str = "Eempostor/F5-TTS-INDO-FINETUNE-V2",
        mms_repo: str = "facebook/mms-tts-ind",
        whisper_model: str = "small",
    ) -> None:
        self.models_dir = models_dir
        self.assets_dir = assets_dir
        self.requested_engine = engine
        self.piper_url = piper_url
        self.f5_repo = f5_repo
        self.mms_repo = mms_repo
        self.whisper_model_name = whisper_model

        self._backend: str | None = None
        self._piper_tts: Any = None
        self._mms_model: Any = None
        self._mms_tok: Any = None
        self._whisper: Any = None

    def _init_piper(self) -> bool:
        try:
            from piper import PiperVoice
        except Exception as exc:
            print(f"[tts] piper-tts unavailable: {exc}")
            return False

        piper_root = self.models_dir / "piper-id"
        piper_root.mkdir(parents=True, exist_ok=True)
        onnx_path = piper_root / "id_ID-news_tts-medium.onnx"
        json_path = piper_root / "id_ID-news_tts-medium.onnx.json"

        base_hf = "https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium"
        if not onnx_path.is_file() or not json_path.is_file():
            print("[tts] Downloading official Piper Indonesian voice (id_ID-news_tts-medium)...")
            urllib.request.urlretrieve(f"{base_hf}/id_ID-news_tts-medium.onnx", onnx_path)
            urllib.request.urlretrieve(f"{base_hf}/id_ID-news_tts-medium.onnx.json", json_path)

        try:
            voice = PiperVoice.load(str(onnx_path))
            # Self-test to guarantee non-empty audio synthesis
            test_wav = piper_root / "_selftest.wav"
            self._piper_write_wav(voice, "Tes suara bahasa Indonesia.", test_wav)
            dur = _read_wav_duration(test_wav)
            test_wav.unlink(missing_ok=True)
            if dur < 0.35:
                print(f"[tts] Piper self-test produced too-short audio ({dur:.2f}s).")
                return False
            self._piper_tts = voice
            self._backend = "piper_tts"
            print(f"[tts] Initialized Piper TTS Indonesian ({onnx_path.name}, selftest={dur:.2f}s)")
            return True
        except Exception as exc:
            print(f"[tts] PiperVoice load/self-test failed: {exc}")
            return False

    @staticmethod
    def _piper_write_wav(voice: Any, text: str, wav_path: Path, length_scale: float | None = None) -> None:
        syn_cfg = None
        if length_scale is not None:
            try:
                from piper.config import SynthesisConfig
                syn_cfg = SynthesisConfig(length_scale=length_scale)
            except Exception:
                syn_cfg = None

        if hasattr(voice, "synthesize_wav"):
            with wave.open(str(wav_path), "wb") as wf:
                if syn_cfg is not None:
                    voice.synthesize_wav(text, wf, syn_config=syn_cfg)
                else:
                    voice.synthesize_wav(text, wf)
        else:
            # Compatibility with piper-tts 1.2.x (voice.synthesize(text, wav_file))
            with wave.open(str(wav_path), "wb") as wf:
                if length_scale is not None:
                    voice.synthesize(text, wf, length_scale=length_scale)
                else:
                    voice.synthesize(text, wf)

    def _init_mms(self) -> bool:
        try:
            import torch
            from transformers import AutoTokenizer, VitsModel

            device = "cuda" if torch.cuda.is_available() else "cpu"
            print(f"[tts] Loading fallback MMS-TTS Indonesian ({self.mms_repo}) on {device}...")
            self._mms_tok = AutoTokenizer.from_pretrained(self.mms_repo)
            self._mms_model = VitsModel.from_pretrained(self.mms_repo).to(device)
            self._backend = "mms_tts_ind"
            return True
        except Exception as exc:
            print(f"[tts] MMS-TTS init failed: {exc}")
            return False

    def _ensure_backend(self) -> str:
        if self._backend is not None:
            return self._backend
        if self.requested_engine == "preview_stub":
            self._backend = "preview_stub"
            return self._backend

        # Check optional F5-TTS voice reference first
        ref_wav = self.assets_dir / "voices" / "ref.wav"
        ref_txt = self.assets_dir / "voices" / "ref.txt"
        if self.requested_engine in ("auto", "f5") and ref_wav.is_file() and ref_txt.is_file():
            try:
                import f5_tts  # noqa: F401
                # Placeholder hook for optional F5-TTS-Indo inference if user drops voice ref + f5-tts package
                print("[tts] Voice reference detected; checking F5-TTS-Indo availability.")
            except Exception:
                print("[tts] f5_tts package not installed; falling back to Piper VITS id_ID.")

        if self.requested_engine in ("auto", "piper") and self._init_piper():
            return self._backend  # type: ignore[return-value]

        if self._init_mms():
            return self._backend  # type: ignore[return-value]

        raise RuntimeError("All offline Indonesian TTS backends failed to initialize.")

    def _ensure_whisper(self) -> Any:
        if self._whisper is not None:
            return self._whisper
        try:
            from faster_whisper import WhisperModel

            has_cuda = False
            try:
                import torch
                has_cuda = bool(torch.cuda.is_available())
            except Exception:
                has_cuda = False

            device = "cuda" if has_cuda else "cpu"
            compute = "float16" if has_cuda else "int8"
            print(f"[tts] Loading faster-whisper '{self.whisper_model_name}' on {device} ({compute})...")
            self._whisper = WhisperModel(
                self.whisper_model_name,
                device=device,
                compute_type=compute,
                cpu_threads=4,
            )
        except Exception as exc:
            print(f"[tts] faster-whisper unavailable ({exc}); using proportional subtitle timing.")
            self._whisper = False
        return self._whisper

    def synthesize_segment(self, text: str, out_wav: Path, speed: float = 1.0) -> None:
        backend = self._ensure_backend()
        clean_text = re.sub(r"\s+", " ", text.strip())

        if backend == "preview_stub":
            words = max(4, len(clean_text.split()))
            dur = max(1.8, words / (2.5 * max(0.7, speed)))
            sr = 24000
            n = int(dur * sr)
            # Quiet soft harmonic shimmer for local preview testing
            samples = [0.04 * math.sin(2.0 * math.pi * 220.0 * (i / sr)) * math.exp(-(i % 12000) / 8000.0) for i in range(n)]
            _write_pcm16_mono_wav(out_wav, samples, sr)
            return

        if backend == "piper_tts":
            out_wav.parent.mkdir(parents=True, exist_ok=True)
            tmp_wav = out_wav.with_suffix(".raw_piper.wav")
            l_scale = round(1.0 / max(0.75, float(speed)), 3) if abs(speed - 1.0) > 0.02 else None
            self._piper_write_wav(self._piper_tts, clean_text, tmp_wav, length_scale=l_scale)
            tmp_wav.replace(out_wav)

            dur = _read_wav_duration(out_wav)
            if dur < 0.35:
                raise RuntimeError(f"Piper produced invalid short audio ({dur:.2f}s) for: {clean_text}")
            return

        if backend == "mms_tts_ind":
            import torch

            inputs = self._mms_tok(clean_text, return_tensors="pt").to(self._mms_model.device)
            with torch.no_grad():
                waveform = self._mms_model(**inputs).waveform[0].cpu().numpy().tolist()
            sr = int(getattr(self._mms_model.config, "sampling_rate", 16000))
            tmp_wav = out_wav.with_suffix(".raw_mms.wav")
            _write_pcm16_mono_wav(tmp_wav, waveform, sr)
            if abs(speed - 1.0) > 0.02:
                subprocess.run(
                    [
                        "ffmpeg",
                        "-y",
                        "-i",
                        str(tmp_wav),
                        "-af",
                        f"atempo={min(1.3, max(0.8, speed)):.2f}",
                        str(out_wav),
                    ],
                    capture_output=True,
                    check=True,
                )
                tmp_wav.unlink(missing_ok=True)
            else:
                tmp_wav.replace(out_wav)
            return

    def _transcribe_segment_words(self, seg_wav: Path) -> list[tuple[str, float, float]]:
        whisper = self._ensure_whisper()
        if not whisper:
            return []
        try:
            import numpy as np

            # Decode directly to 16kHz mono float32 numpy array to bypass PyAV 19 metadata_errors issue
            pcm_res = subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    str(seg_wav),
                    "-f",
                    "s16le",
                    "-acodec",
                    "pcm_s16le",
                    "-ar",
                    "16000",
                    "-ac",
                    "1",
                    "-",
                ],
                capture_output=True,
                check=True,
            )
            audio_np = np.frombuffer(pcm_res.stdout, dtype=np.int16).astype(np.float32) / 32768.0
            segments, _ = whisper.transcribe(audio_np, language="id", word_timestamps=True)
            words: list[tuple[str, float, float]] = []
            for seg in segments:
                for w in getattr(seg, "words", None) or []:
                    words.append((str(w.word).strip(), float(w.start), float(w.end)))
            return words
        except Exception as exc:
            print(f"[tts] Whisper word alignment fallback for {seg_wav.name}: {exc}")
            return []

    def generate_style_voiceover(
        self,
        style_obj: dict[str, Any],
        work_dir: Path,
        out_vo_wav: Path,
        fps: int = 30,
    ) -> dict[str, Any]:
        """Generate full voiceover WAV and aligned word/segment frame timings for one video style."""
        work_dir.mkdir(parents=True, exist_ok=True)
        segs = style_obj.get("narrationSegments", [])
        speed = float(style_obj.get("ttsSpeed", 1.0))

        seg_wavs: list[Path] = []
        for idx, seg in enumerate(segs):
            seg_wav = work_dir / f"seg_{idx:02d}.wav"
            raw_tts = str(seg.get("ttsText") or seg["spokenText"])
            clean_tts = normalize_indonesian_tts_text(raw_tts)
            self.synthesize_segment(clean_tts, seg_wav, speed=speed)
            seg_wavs.append(seg_wav)

        timings_sec, total_sec = _concat_wavs_with_gaps(
            seg_wavs, out_vo_wav, gap_sec=0.22, tail_sec=1.0
        )

        # Build frame-accurate segment schedule (contiguous frames filling gaps smoothly)
        total_frames = max(90, int(round(total_sec * fps)))
        segment_frames: list[dict[str, Any]] = []
        all_words: list[dict[str, Any]] = []

        for idx, (seg, (s_sec, e_sec)) in enumerate(zip(segs, timings_sec)):
            start_frame = 0 if idx == 0 else segment_frames[-1]["startFrame"] + segment_frames[-1]["durationFrames"]
            if idx < len(segs) - 1:
                next_s = timings_sec[idx + 1][0]
                end_frame = int(round(((e_sec + next_s) / 2.0) * fps))
            else:
                end_frame = total_frames
            dur_frames = max(15, end_frame - start_frame)

            rec_words = (
                []
                if self.requested_engine == "preview_stub"
                else self._transcribe_segment_words(seg_wavs[idx])
            )
            aligned_words = _align_whisper_words_to_script(
                seg["spokenText"], rec_words, s_sec, e_sec, fps
            )
            all_words.extend(aligned_words)

            segment_frames.append(
                {
                    "id": seg["id"],
                    "role": seg["role"],
                    "startFrame": start_frame,
                    "durationFrames": dur_frames,
                    "onScreenTitle": seg["onScreenTitle"],
                    "bulletPoints": seg.get("bulletPoints", []),
                    "preferredMedia": seg.get("preferredMedia", "photo"),
                }
            )

        # Ensure exact sum matches total_frames
        if segment_frames:
            last = segment_frames[-1]
            last["durationFrames"] = max(15, total_frames - last["startFrame"])

        return {
            "voPath": str(out_vo_wav),
            "durationSec": round(total_sec, 2),
            "durationInFrames": total_frames,
            "segments": segment_frames,
            "words": all_words,
            "backend": self._backend,
        }
