"""Synthesize pleasant, royalty-free starter BGM tracks and SFX using Python stdlib + FFmpeg."""

from __future__ import annotations

import array
import math
import random
import subprocess
import wave
from pathlib import Path

SAMPLE_RATE = 44100
PROJECT_ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = PROJECT_ROOT / "assets"
BGM_DIR = ASSETS_DIR / "bgm"
SFX_DIR = ASSETS_DIR / "sfx"
VOICES_DIR = ASSETS_DIR / "voices"


def write_mono_wav(path: Path, samples: list[float], sample_rate: int = SAMPLE_RATE) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = array.array("h")
    for s in samples:
        clamped = max(-0.98, min(0.98, s))
        pcm.append(int(clamped * 32767))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm.tobytes())


def wav_to_mp3(wav_path: Path, mp3_path: Path, bitrate: str = "160k") -> None:
    mp3_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(wav_path),
        "-ac",
        "2",
        "-ar",
        "44100",
        "-b:a",
        bitrate,
        str(mp3_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg mp3 encode failed: {res.stderr[-300:]}")
    wav_path.unlink(missing_ok=True)


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def synthesize_pad_chord(
    freqs: list[float], duration_sec: float, sr: int = SAMPLE_RATE, amp: float = 0.22
) -> list[float]:
    n = int(duration_sec * sr)
    out = [0.0] * n
    attack = int(0.18 * sr)
    release = int(0.35 * sr)
    per_note = amp / max(1, len(freqs))
    for i in range(n):
        env = 1.0
        if i < attack:
            env = i / max(1, attack)
        elif i > n - release:
            env = max(0.0, (n - i) / max(1, release))
        t = i / sr
        val = 0.0
        for idx, f in enumerate(freqs):
            # Soft warm electric-piano timbre (fundamental + gentle 2nd harmonic)
            val += math.sin(2.0 * math.pi * f * t) * 0.82
            val += math.sin(2.0 * math.pi * (f * 2.0) * t) * 0.14 * math.exp(-t * 1.4)
            if idx == 0:
                val += math.sin(2.0 * math.pi * (f * 0.5) * t) * 0.18
        out[i] = val * per_note * env
    return out


def generate_bgm_lofi(out_mp3: Path) -> None:
    """Warm 85 BPM Lo-Fi chill progression (~45s seamless)."""
    bpm = 85.0
    beat_sec = 60.0 / bpm
    bar_sec = beat_sec * 4.0
    # Fmaj7 -> Em7 -> Dm7 -> Cmaj7 (warm lo-fi)
    chords = [
        [53, 57, 60, 64],
        [52, 55, 59, 62],
        [50, 53, 57, 60],
        [48, 52, 55, 59],
    ]
    total_bars = 16  # ~45.17s
    total_samples = int(total_bars * bar_sec * SAMPLE_RATE)
    buf = [0.0] * total_samples

    for bar in range(total_bars):
        chord = chords[bar % len(chords)]
        freqs = [midi_to_hz(m) for m in chord]
        chord_samples = synthesize_pad_chord(freqs, bar_sec, amp=0.28)
        start_idx = int(bar * bar_sec * SAMPLE_RATE)
        for j, v in enumerate(chord_samples):
            if start_idx + j < total_samples:
                buf[start_idx + j] += v

        # Soft lo-fi pulse on beats 1 and 3
        for beat_offset in (0.0, 2.0):
            b_idx = int((bar * bar_sec + beat_offset * beat_sec) * SAMPLE_RATE)
            kick_len = int(0.14 * SAMPLE_RATE)
            for k in range(kick_len):
                if b_idx + k < total_samples:
                    t = k / SAMPLE_RATE
                    f_sweep = 95.0 * math.exp(-t * 22.0) + 42.0
                    buf[b_idx + k] += math.sin(2.0 * math.pi * f_sweep * t) * math.exp(-t * 18.0) * 0.22

    wav_tmp = out_mp3.with_suffix(".tmp.wav")
    write_mono_wav(wav_tmp, buf)
    wav_to_mp3(wav_tmp, out_mp3)


def generate_bgm_energetic(out_mp3: Path) -> None:
    """Upbeat 122 BPM bright groove (~47s)."""
    bpm = 122.0
    beat_sec = 60.0 / bpm
    eighth_sec = beat_sec / 2.0
    # C5 -> G4 -> Am -> F progression with arpeggiated plucks + clean kick/hat
    chords = [
        [60, 64, 67, 72],
        [55, 59, 62, 67],
        [57, 60, 64, 69],
        [53, 57, 60, 65],
    ]
    total_bars = 24  # ~47.2s
    bar_sec = beat_sec * 4.0
    total_samples = int(total_bars * bar_sec * SAMPLE_RATE)
    buf = [0.0] * total_samples
    rng = random.Random(42)

    for bar in range(total_bars):
        chord = chords[bar % len(chords)]
        # Warm light backing pad
        pad = synthesize_pad_chord([midi_to_hz(m - 12) for m in chord[:3]], bar_sec, amp=0.14)
        bar_start = int(bar * bar_sec * SAMPLE_RATE)
        for j, v in enumerate(pad):
            if bar_start + j < total_samples:
                buf[bar_start + j] += v

        # Pluck arpeggio every 8th note
        for step in range(8):
            note_hz = midi_to_hz(chord[step % len(chord)])
            s_idx = int((bar * bar_sec + step * eighth_sec) * SAMPLE_RATE)
            n_len = int(eighth_sec * 0.9 * SAMPLE_RATE)
            for k in range(n_len):
                if s_idx + k < total_samples:
                    t = k / SAMPLE_RATE
                    env = math.exp(-t * 9.5) * min(1.0, t / 0.008)
                    tone = (
                        math.sin(2.0 * math.pi * note_hz * t) * 0.7
                        + math.sin(2.0 * math.pi * note_hz * 2.0 * t) * 0.2
                    )
                    buf[s_idx + k] += tone * env * 0.16

        # 4-on-the-floor soft kick + offbeat light hi-hat
        for beat in range(4):
            k_idx = int((bar * bar_sec + beat * beat_sec) * SAMPLE_RATE)
            for k in range(int(0.13 * SAMPLE_RATE)):
                if k_idx + k < total_samples:
                    t = k / SAMPLE_RATE
                    f_sw = 115.0 * math.exp(-t * 25.0) + 48.0
                    buf[k_idx + k] += math.sin(2.0 * math.pi * f_sw * t) * math.exp(-t * 20.0) * 0.24

            hat_idx = int((bar * bar_sec + (beat + 0.5) * beat_sec) * SAMPLE_RATE)
            for k in range(int(0.045 * SAMPLE_RATE)):
                if hat_idx + k < total_samples:
                    t = k / SAMPLE_RATE
                    noise = rng.uniform(-1.0, 1.0)
                    buf[hat_idx + k] += noise * math.exp(-t * 65.0) * 0.06

    wav_tmp = out_mp3.with_suffix(".tmp.wav")
    write_mono_wav(wav_tmp, buf)
    wav_to_mp3(wav_tmp, out_mp3)


def generate_bgm_editorial(out_mp3: Path) -> None:
    """Clean modern marimba/tech-review groove at 105 BPM (~45.7s)."""
    bpm = 105.0
    beat_sec = 60.0 / bpm
    bar_sec = beat_sec * 4.0
    # Dmin9 -> G13 -> Cmaj9 -> Amin7
    patterns = [
        [62, 65, 69, 72, 69, 65, 62, 69],
        [55, 62, 64, 67, 64, 62, 55, 67],
        [60, 64, 67, 71, 67, 64, 60, 71],
        [57, 60, 64, 67, 64, 60, 57, 64],
    ]
    total_bars = 20  # ~45.7s
    total_samples = int(total_bars * bar_sec * SAMPLE_RATE)
    buf = [0.0] * total_samples

    for bar in range(total_bars):
        pat = patterns[bar % len(patterns)]
        step_sec = bar_sec / 8.0
        # Soft bass root on beat 1 & 3
        bass_hz = midi_to_hz(pat[0] - 12)
        for beat_off in (0.0, 2.0):
            b_idx = int((bar * bar_sec + beat_off * beat_sec) * SAMPLE_RATE)
            for k in range(int(beat_sec * 1.6 * SAMPLE_RATE)):
                if b_idx + k < total_samples:
                    t = k / SAMPLE_RATE
                    env = math.exp(-t * 2.5) * min(1.0, t / 0.015)
                    buf[b_idx + k] += math.sin(2.0 * math.pi * bass_hz * t) * env * 0.22

        # Clean marimba-like mallet notes
        for step, midi in enumerate(pat):
            hz = midi_to_hz(midi)
            s_idx = int((bar * bar_sec + step * step_sec) * SAMPLE_RATE)
            for k in range(int(step_sec * 1.4 * SAMPLE_RATE)):
                if s_idx + k < total_samples:
                    t = k / SAMPLE_RATE
                    env = math.exp(-t * 7.5) * min(1.0, t / 0.005)
                    mallet = (
                        math.sin(2.0 * math.pi * hz * t) * 0.85
                        + math.sin(2.0 * math.pi * hz * 4.0 * t) * 0.12 * math.exp(-t * 35.0)
                    )
                    buf[s_idx + k] += mallet * env * 0.18

    wav_tmp = out_mp3.with_suffix(".tmp.wav")
    write_mono_wav(wav_tmp, buf)
    wav_to_mp3(wav_tmp, out_mp3)


def generate_sfx_files() -> None:
    # 1. Whoosh (0.35s smooth bandpass-like swept noise)
    n_w = int(0.35 * SAMPLE_RATE)
    rng = random.Random(101)
    whoosh: list[float] = []
    prev = 0.0
    for i in range(n_w):
        t = i / SAMPLE_RATE
        env = math.sin(math.pi * (i / n_w)) ** 1.6
        raw = rng.uniform(-1.0, 1.0)
        alpha = 0.08 + 0.25 * math.sin(math.pi * (i / n_w))
        prev = prev + alpha * (raw - prev)
        whoosh.append(prev * env * 0.55)
    write_mono_wav(SFX_DIR / "whoosh.wav", whoosh)

    # 2. Pop (0.16s crisp UI pop)
    n_p = int(0.16 * SAMPLE_RATE)
    pop: list[float] = []
    for i in range(n_p):
        t = i / SAMPLE_RATE
        freq = 320.0 + 480.0 * math.exp(-t * 35.0)
        env = math.exp(-t * 28.0) * min(1.0, t / 0.004)
        pop.append(math.sin(2.0 * math.pi * freq * t) * env * 0.55)
    write_mono_wav(SFX_DIR / "pop.wav", pop)

    # 3. Chime (0.45s pleasant two-tone harmonic chime)
    n_c = int(0.45 * SAMPLE_RATE)
    chime: list[float] = []
    for i in range(n_c):
        t = i / SAMPLE_RATE
        env1 = math.exp(-t * 7.5) * min(1.0, t / 0.006)
        v = math.sin(2.0 * math.pi * 880.0 * t) * 0.55 * env1
        if t > 0.07:
            t2 = t - 0.07
            env2 = math.exp(-t2 * 7.0) * min(1.0, t2 / 0.006)
            v += math.sin(2.0 * math.pi * 1318.5 * t2) * 0.5 * env2
        chime.append(v * 0.5)
    write_mono_wav(SFX_DIR / "chime.wav", chime)

    # 4. Ding (0.35s bright bell ping)
    n_d = int(0.35 * SAMPLE_RATE)
    ding: list[float] = []
    for i in range(n_d):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 10.0) * min(1.0, t / 0.003)
        v = (
            math.sin(2.0 * math.pi * 1046.5 * t) * 0.7
            + math.sin(2.0 * math.pi * 2093.0 * t) * 0.25
        )
        ding.append(v * env * 0.45)
    write_mono_wav(SFX_DIR / "ding.wav", ding)


def main() -> int:
    BGM_DIR.mkdir(parents=True, exist_ok=True)
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    VOICES_DIR.mkdir(parents=True, exist_ok=True)

    print("Generating starter BGM tracks...")
    generate_bgm_lofi(BGM_DIR / "bgm_gaya1_lofi.mp3")
    generate_bgm_energetic(BGM_DIR / "bgm_gaya2_energetic.mp3")
    generate_bgm_editorial(BGM_DIR / "bgm_gaya3_editorial.mp3")

    print("Generating starter SFX files...")
    generate_sfx_files()

    print("Done! Generated assets in:", ASSETS_DIR)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
