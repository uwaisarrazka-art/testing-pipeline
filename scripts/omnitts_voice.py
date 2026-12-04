"""Permanent OmniTTS Engine (Voice 'Kore') batch export, -11.5 LUFS mastering, and Whisper alignment."""

from __future__ import annotations

import difflib
import json
import re
import shutil
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Any

from scripts.scan_and_prepare import scan_downloads
from scripts.script_diversity import audit_batch_diversity
from scripts.script_schema import STYLE_SPECS, load_and_validate_script_file
from scripts.tts_normalizer import normalize_indonesian_tts_text

AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".ogg", ".flac"}

# Permanent Audio Kore mastering chain (loud, crisp broadcast level: -11.5 LUFS, TP=-1.0 dB)
KORE_SILENCE_TRIM = (
    "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,"
    "areverse,"
    "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,"
    "areverse"
)
KORE_MASTER_CHAIN = (
    "highpass=f=75,"
    "equalizer=f=230:t=q:w=1.2:g=1.4,"
    "equalizer=f=3200:t=q:w=1.4:g=2.1,"
    "equalizer=f=7500:t=q:w=1.5:g=-1.2,"
    "acompressor=threshold=-20dB:ratio=2.4:attack=10:release=120:makeup=1.8,"
    "loudnorm=I=-11.5:TP=-1.0:LRA=7"
)


def _probe_audio_duration(audio_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    try:
        return float((res.stdout or "0").strip() or 0.0)
    except ValueError:
        return 0.0


def _build_style_spoken_script(style_obj: dict[str, Any]) -> str:
    """Join all segment spokenTexts into one clean Indonesian script for OmniTTS Kore."""
    lines: list[str] = []
    for seg in style_obj.get("narrationSegments", []):
        raw = str(seg.get("ttsText") or seg.get("spokenText") or "").strip()
        if not raw:
            continue
        clean = normalize_indonesian_tts_text(raw)
        if clean and clean[-1] not in ".!?":
            clean += "."
        lines.append(clean)
    return "\n".join(lines).strip()


def export_omnitts_jobs(
    cfg: dict[str, Any],
    *,
    product_id: str | None = None,
    all_pending: bool = False,
    limit: int | None = None,
    force_voices: bool = False,
    allow_diversity_warnings: bool = False,
    out_dir: Path | None = None,
    voice: str = "Kore",
    site: str = "aistudio_live",
) -> dict[str, Any]:
    """Export clean per-style .txt scripts + manifest for OmniTTS tts_batch_live_vo."""
    from scripts.voice_pack_manager import _resolve_target_item_id, validate_voice_pack_dir

    scripts_dir = Path(cfg["stateDir"]) / "scripts"
    voices_root = Path(cfg["stateDir"]) / "voices"

    if all_pending:
        scan_res = scan_downloads(cfg, probe_videos=False, persist_registry=False)
        candidates = [
            str(p["itemId"])
            for p in scan_res["products"]
            if p["eligible"] and p["hasEnhancedScripts"]
        ]
        if not candidates:
            raise RuntimeError("No eligible pending products with enhanced scripts found.")

        skipped_existing: list[str] = []
        pending_ids: list[str] = []
        for iid in candidates:
            vdir = voices_root / iid
            if not force_voices and (vdir / "voice_timings.json").is_file():
                try:
                    validate_voice_pack_dir(vdir, expected_item_id=iid)
                    skipped_existing.append(iid)
                    continue
                except Exception:
                    pass
            pending_ids.append(iid)

        if skipped_existing:
            print(
                f"[omnitts-export] Skipped {len(skipped_existing)} product(s) with existing valid voice packs "
                f"(use --force-voices to override)."
            )
        if limit is not None and limit > 0:
            pending_ids = pending_ids[:limit]
        if not pending_ids:
            print("[omnitts-export] All pending products already have validated voice packs.")
            return {"exportedCount": 0, "itemIds": [], "jobDir": "", "audioOutDir": ""}
        target_ids = pending_ids
    else:
        target_ids = [_resolve_target_item_id(cfg, product_id)]

    validated_payloads: list[tuple[str, Path, dict[str, Any]]] = []
    v4_payloads: list[dict[str, Any]] = []
    for iid in target_ids:
        sp = scripts_dir / f"{iid}_scripts_enhanced.json"
        if not sp.is_file():
            raise FileNotFoundError(f"Enhanced script file not found: {sp}")
        payload, errs = load_and_validate_script_file(sp)
        if errs:
            raise ValueError(f"Script validation errors for {iid}: {errs}")
        validated_payloads.append((iid, sp, payload))
        if "v4" in str(payload.get("generatedBy", "")).lower():
            v4_payloads.append(payload)

    if v4_payloads and not allow_diversity_warnings:
        div_res = audit_batch_diversity(v4_payloads)
        if not div_res["passed"]:
            preview = "\n".join(f"  - {e}" for e in div_res["errors"][:15])
            raise ValueError(
                f"Batch diversity gate blocked v4 export ({len(div_res['errors'])} violation(s)):\n{preview}"
            )

    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    wave_label = f"wave_{len(validated_payloads)}products_{stamp}" if len(validated_payloads) > 1 else f"item_{target_ids[0]}_{stamp}"
    job_dir = Path(out_dir) if out_dir else (Path(cfg["stagingDir"]) / "omnitts_jobs" / wave_label)
    audio_out_dir = Path(cfg["stagingDir"]) / "omnitts_outputs" / wave_label
    job_dir.mkdir(parents=True, exist_ok=True)
    audio_out_dir.mkdir(parents=True, exist_ok=True)

    jobs: list[dict[str, Any]] = []
    for iid, sp, payload in validated_payloads:
        for st in payload["styles"]:
            sid = st["styleId"]
            stem = f"{iid}__{sid}"
            txt_path = job_dir / f"{stem}.txt"
            spoken = _build_style_spoken_script(st)
            txt_path.write_text(spoken, encoding="utf-8")
            jobs.append(
                {
                    "id": stem,
                    "itemId": iid,
                    "styleId": sid,
                    "txtFile": txt_path.name,
                    "scriptPath": str(sp),
                    "wordCount": len(spoken.split()),
                }
            )

    manifest = {
        "version": 1,
        "engine": "omni-tts",
        "site": site,
        "voice": voice,
        "outputFormat": "mp3",
        "audioOutDir": str(audio_out_dir),
        "itemIds": target_ids,
        "jobs": jobs,
    }
    manifest_path = job_dir / "omnitts_job_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    print(f"[omnitts-export] Exported {len(jobs)} script(s) for {len(target_ids)} product(s) -> {job_dir}")
    print(f"[omnitts-export] Run OmniTTS MCP tool `tts_batch_live_vo` with:")
    print(f"  source        = \"{job_dir}\"")
    print(f"  output_dir    = \"{audio_out_dir}\"")
    print(f"  site          = \"{site}\"")
    print(f"  voice         = \"{voice}\"")
    print(f"  capture_mode  = \"hybrid\"")
    print(f"  output_format = \"mp3\"")
    print(f"  skip_existing = True")
    print(f"[omnitts-export] Then import with:")
    print(f"  python scripts/voice_pack_manager.py import-omnitts \"{audio_out_dir}\"")

    return {
        "exportedCount": len(validated_payloads),
        "jobCount": len(jobs),
        "itemIds": target_ids,
        "jobDir": str(job_dir),
        "audioOutDir": str(audio_out_dir),
        "manifestPath": str(manifest_path),
    }


def master_omnitts_audio(
    src_audio: Path,
    dst_mp3: Path,
    *,
    trim_silence: bool = True,
    tail_pad_sec: float = 0.45,
) -> float:
    """Trim start/end silence safely, apply -11.5 LUFS Audio Kore mastering, and export 44.1kHz MP3."""
    dst_mp3.parent.mkdir(parents=True, exist_ok=True)
    filters: list[str] = []
    if trim_silence:
        filters.append(KORE_SILENCE_TRIM)
    filters.append(KORE_MASTER_CHAIN)
    if tail_pad_sec > 0:
        filters.append(f"apad=pad_dur={tail_pad_sec:.2f}")

    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "quiet",
        "-i",
        str(src_audio),
        "-af",
        ",".join(filters),
        "-ac",
        "2",
        "-ar",
        "44100",
        "-c:a",
        "libmp3lame",
        "-q:a",
        "2",
        str(dst_mp3),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not dst_mp3.is_file() or dst_mp3.stat().st_size < 1000:
        raise RuntimeError(f"FFmpeg Audio Kore mastering failed for {src_audio.name}: {res.stderr[-300:]}")
    dur = _probe_audio_duration(dst_mp3)
    if dur <= 0:
        raise RuntimeError(f"Mastered audio has zero duration: {dst_mp3}")
    return dur


def _load_whisper_model(model_name: str = "small") -> Any:
    try:
        from faster_whisper import WhisperModel
    except Exception as exc:
        print(f"[omnitts-import] faster-whisper unavailable ({exc}); falling back to proportional timing.")
        return None

    has_cuda = False
    try:
        import torch
        has_cuda = bool(torch.cuda.is_available())
    except Exception:
        has_cuda = False

    device = "cuda" if has_cuda else "cpu"
    compute = "float16" if has_cuda else "int8"
    print(f"[omnitts-import] Loading faster-whisper '{model_name}' on {device} ({compute})...")
    return WhisperModel(model_name, device=device, compute_type=compute, cpu_threads=4)


def _transcribe_words(audio_path: Path, whisper_model: Any) -> list[tuple[str, float, float]]:
    if whisper_model is None:
        return []
    import numpy as np

    pcm_res = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "quiet",
            "-i",
            str(audio_path),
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
    segments, _ = whisper_model.transcribe(audio_np, language="id", word_timestamps=True)
    words: list[tuple[str, float, float]] = []
    for seg in segments:
        for w in getattr(seg, "words", None) or []:
            txt = str(w.word).strip()
            if txt:
                words.append((txt, float(w.start), float(w.end)))
    return words


def align_style_audio_to_segments(
    mp3_path: Path,
    style_obj: dict[str, Any],
    total_dur_sec: float,
    *,
    fps: int = 30,
    whisper_model: Any | None = None,
) -> dict[str, Any]:
    """Align full-style Audio Kore MP3 back to narrationSegments and word frame timings."""
    segs = style_obj.get("narrationSegments", [])
    total_frames = max(90, int(round(total_dur_sec * fps)))

    # Collect tokens per segment
    seg_tokens: list[list[str]] = []
    flat_tokens: list[tuple[int, str]] = []
    for s_idx, seg in enumerate(segs):
        toks = [w for w in re.split(r"\s+", str(seg.get("spokenText", "")).strip()) if w]
        seg_tokens.append(toks)
        for t in toks:
            flat_tokens.append((s_idx, t))

    raw_rec_words = _transcribe_words(mp3_path, whisper_model) if whisper_model is not None else []
    rec_words: list[tuple[str, float, float]] = []
    for rw, rs, re_ in raw_rec_words:
        expanded = [p for p in re.split(r"\s+", normalize_indonesian_tts_text(rw).strip()) if p] or [rw]
        span = max(0.04, re_ - rs)
        step = span / len(expanded)
        for idx, tok in enumerate(expanded):
            rec_words.append((tok, rs + idx * step, rs + (idx + 1) * step))
    norm_target = [re.sub(r"[^a-z0-9]", "", t.lower()) for _, t in flat_tokens]
    norm_rec = [re.sub(r"[^a-z0-9]", "", r[0].lower()) for r in rec_words]

    speech_end_cap = max(0.5, total_dur_sec - 0.35)
    matched_times: list[tuple[float, float] | None] = [None] * len(flat_tokens)
    asr_sim: float | None = None

    if rec_words and norm_target:
        matcher = difflib.SequenceMatcher(None, norm_target, norm_rec)
        asr_sim = round(matcher.ratio(), 3)
        for tag, i1, i2, j1, j2 in matcher.get_opcodes():
            if tag == "equal":
                for offset in range(i2 - i1):
                    _, rs, re_ = rec_words[j1 + offset]
                    matched_times[i1 + offset] = (max(0.0, rs), max(rs + 0.04, re_))
    elif not rec_words and flat_tokens:
        # Proportional fallback across speech_end_cap
        weights = [max(2, len(re.sub(r"[^A-Za-z0-9]", "", t))) for _, t in flat_tokens]
        total_w = float(sum(weights))
        cursor = 0.0
        for idx, wt in enumerate(weights):
            w_dur = speech_end_cap * (wt / total_w)
            matched_times[idx] = (cursor, cursor + w_dur)
            cursor += w_dur

    # Interpolate any unmatched spans
    n = len(flat_tokens)
    idx = 0
    while idx < n:
        if matched_times[idx] is not None:
            idx += 1
            continue
        span_start = idx
        while idx < n and matched_times[idx] is None:
            idx += 1
        span_end = idx
        left_t = matched_times[span_start - 1][1] if span_start > 0 else 0.0
        right_t = matched_times[span_end][0] if span_end < n else speech_end_cap
        if right_t <= left_t:
            right_t = min(total_dur_sec, left_t + 0.18 * (span_end - span_start))
        step = (right_t - left_t) / max(1, span_end - span_start)
        for k in range(span_end - span_start):
            s_t = left_t + k * step
            e_t = s_t + max(0.06, step)
            matched_times[span_start + k] = (s_t, e_t)

    # Group aligned words by segment
    words_by_seg: list[list[tuple[str, float, float]]] = [[] for _ in segs]
    all_words_out: list[dict[str, Any]] = []
    for (s_idx, tok), span in zip(flat_tokens, matched_times):
        s_t, e_t = span or (0.0, speech_end_cap)
        words_by_seg[s_idx].append((tok, s_t, e_t))
        s_f = max(0, int(round(s_t * fps)))
        e_f = max(s_f + 1, int(round(e_t * fps)))
        all_words_out.append({"text": tok, "startFrame": s_f, "endFrame": e_f})

    # Compute contiguous frame-accurate segment boundaries
    segment_frames: list[dict[str, Any]] = []
    for s_idx, seg in enumerate(segs):
        start_frame = 0 if s_idx == 0 else segment_frames[-1]["startFrame"] + segment_frames[-1]["durationFrames"]
        if s_idx < len(segs) - 1:
            curr_end = words_by_seg[s_idx][-1][2] if words_by_seg[s_idx] else (total_dur_sec * (s_idx + 1) / len(segs))
            next_start = words_by_seg[s_idx + 1][0][1] if words_by_seg[s_idx + 1] else curr_end
            mid_frame = int(round(((curr_end + next_start) / 2.0) * fps))
            remaining_segs = len(segs) - s_idx - 1
            max_allowed = total_frames - remaining_segs * 15
            end_frame = max(start_frame + 15, min(max_allowed, mid_frame))
        else:
            end_frame = total_frames
        dur_frames = max(15, end_frame - start_frame)
        seg_entry: dict[str, Any] = {
            "id": seg["id"],
            "role": seg["role"],
            "startFrame": start_frame,
            "durationFrames": dur_frames,
            "onScreenTitle": seg["onScreenTitle"],
            "bulletPoints": seg.get("bulletPoints", []),
            "preferredMedia": seg.get("preferredMedia", "photo"),
        }
        if asr_sim is not None:
            seg_entry["asrSimilarity"] = asr_sim
        segment_frames.append(seg_entry)

    if segment_frames:
        last = segment_frames[-1]
        last["durationFrames"] = max(15, total_frames - last["startFrame"])

    res: dict[str, Any] = {
        "voFilename": mp3_path.name,
        "durationSec": round(total_dur_sec, 2),
        "durationInFrames": total_frames,
        "segments": segment_frames,
        "words": all_words_out,
    }
    if asr_sim is not None:
        res["asrSimilarity"] = asr_sim
    return res


def _discover_omnitts_audio_files(source_dir: Path) -> dict[str, dict[str, Path]]:
    """Discover <itemId>__<styleId>.(mp3|wav|...) directly or via batch_manifest.json."""
    grouped: dict[str, dict[str, Path]] = {}
    valid_styles = {spec["styleId"] for spec in STYLE_SPECS}
    pattern = re.compile(r"^([A-Za-z0-9_-]+)__(gaya1_pov|gaya2_racun|gaya3_listicle)$", re.IGNORECASE)

    def _register(stem: str, path: Path) -> None:
        m = pattern.match(stem)
        if not m or not path.is_file():
            return
        iid, sid = m.group(1), m.group(2).lower()
        if sid in valid_styles:
            grouped.setdefault(iid, {})[sid] = path

    manifest_path = source_dir / "batch_manifest.json"
    if manifest_path.is_file():
        try:
            mdata = json.loads(manifest_path.read_text(encoding="utf-8"))
            entries = mdata if isinstance(mdata, list) else mdata.get("items") or mdata.get("results") or mdata.get("files") or []
            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                audio_raw = entry.get("output_path") or entry.get("audio_path") or entry.get("outputFile") or entry.get("file") or ""
                if not audio_raw:
                    continue
                ap = Path(str(audio_raw))
                if not ap.is_absolute():
                    ap = source_dir / ap
                stem_hint = str(entry.get("id") or Path(str(entry.get("source") or ap)).stem)
                _register(stem_hint, ap)
        except Exception:
            pass

    for f in sorted(source_dir.rglob("*")):
        if f.is_file() and f.suffix.lower() in AUDIO_EXTS:
            _register(f.stem, f)

    return grouped


def import_omnitts_outputs(
    cfg: dict[str, Any],
    source_dir: Path,
    *,
    scripts_dir: Path | None = None,
    whisper_model_name: str = "small",
    use_whisper: bool = True,
    trim_silence: bool = True,
    voice_name: str = "Kore",
) -> dict[str, Any]:
    """Master OmniTTS audio outputs to -11.5 LUFS, align with Whisper, and save validated voice packs."""
    from scripts.voice_pack_manager import validate_voice_pack_dir

    if not source_dir.is_dir():
        raise FileNotFoundError(f"OmniTTS output directory not found: {source_dir}")

    resolved_scripts_dir = scripts_dir or (Path(cfg["stateDir"]) / "scripts")
    voices_root = Path(cfg["stateDir"]) / "voices"
    tmp_root = Path(cfg["stagingDir"]) / "_omnitts_import_tmp"
    if tmp_root.exists():
        shutil.rmtree(tmp_root)
    tmp_root.mkdir(parents=True, exist_ok=True)

    grouped = _discover_omnitts_audio_files(source_dir)
    if not grouped:
        raise FileNotFoundError(
            f"No <itemId>__<styleId>.mp3/wav files found in {source_dir}"
        )

    whisper_model = _load_whisper_model(whisper_model_name) if use_whisper else None
    fps = int(cfg.get("video", {}).get("fps", 30))
    imported: list[str] = []
    skipped_incomplete: list[str] = []

    try:
        for item_id, style_files in sorted(grouped.items()):
            missing_styles = [s["styleId"] for s in STYLE_SPECS if s["styleId"] not in style_files]
            if missing_styles:
                print(f"[omnitts-import] Skipping {item_id}: missing style audio(s) {missing_styles}")
                skipped_incomplete.append(item_id)
                continue

            sp = resolved_scripts_dir / f"{item_id}_scripts_enhanced.json"
            if not sp.is_file():
                raise FileNotFoundError(f"Enhanced script missing for {item_id}: {sp}")
            payload, errs = load_and_validate_script_file(sp)
            if errs:
                raise ValueError(f"Script validation failed for {item_id}: {errs}")

            pack_tmp = tmp_root / item_id
            pack_tmp.mkdir(parents=True, exist_ok=True)
            styles_meta: dict[str, Any] = {}

            for style_obj in payload["styles"]:
                sid = style_obj["styleId"]
                src_audio = style_files[sid]
                dst_mp3 = pack_tmp / f"vo_{sid}.mp3"
                dur_sec = master_omnitts_audio(src_audio, dst_mp3, trim_silence=trim_silence)
                aligned = align_style_audio_to_segments(
                    dst_mp3,
                    style_obj,
                    dur_sec,
                    fps=fps,
                    whisper_model=whisper_model,
                )
                styles_meta[sid] = aligned

            timings_payload = {
                "version": 3,
                "itemId": item_id,
                "backend": f"omnitts_gemini_live_{voice_name.lower()}",
                "voice": voice_name,
                "fps": fps,
                "styles": styles_meta,
            }
            (pack_tmp / "voice_timings.json").write_text(
                json.dumps(timings_payload, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )

            validate_voice_pack_dir(pack_tmp, expected_item_id=item_id)
            dest_dir = voices_root / item_id
            if dest_dir.exists():
                shutil.rmtree(dest_dir)
            shutil.copytree(pack_tmp, dest_dir)
            imported.append(item_id)
            print(f"[omnitts-import] Validated & saved OmniTTS Kore voice pack -> {dest_dir}")
            for sid, info in styles_meta.items():
                sim_part = f", asr={info['asrSimilarity']:.3f}" if info.get("asrSimilarity") is not None else ""
                print(f"  - {sid}: {info['voFilename']} ({info['durationSec']}s, {len(info['words'])} words{sim_part})")

        print(f"[omnitts-import] Imported {len(imported)} voice pack(s), skipped={len(skipped_incomplete)}")
        return {"imported": imported, "skipped": skipped_incomplete}
    finally:
        if tmp_root.exists():
            shutil.rmtree(tmp_root, ignore_errors=True)
