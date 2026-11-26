"""FFmpeg media pre-processor: mutes audio, trims/loops video highlights, and normalizes to CFR 30fps."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any


def probe_duration(file_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(file_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0:
        return 0.0
    try:
        data = json.loads(res.stdout or "{}")
        dur = float(data.get("format", {}).get("duration") or 0.0)
        if dur <= 0:
            for st in data.get("streams", []):
                if st.get("codec_type") == "video" and st.get("duration"):
                    dur = float(st["duration"])
                    break
        return dur
    except Exception:
        return 0.0


def _normalize_video_clip(
    src: Path,
    dst: Path,
    start_sec: float,
    target_sec: float,
    raw_duration: float,
) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["ffmpeg", "-y"]
    if raw_duration > 0 and raw_duration < target_sec:
        # Seamlessly loop short clips so Remotion OffthreadVideo never runs past EOF
        cmd += ["-stream_loop", "-1", "-i", str(src), "-t", f"{target_sec:.2f}"]
    else:
        cmd += ["-ss", f"{max(0.0, start_sec):.2f}", "-i", str(src), "-t", f"{target_sec:.2f}"]

    vf = "scale='min(1080,iw)':-2,pad=ceil(iw/2)*2:ceil(ih/2)*2,fps=30,setsar=1,format=yuv420p"
    cmd += [
        "-an",
        "-vf",
        vf,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "22",
        "-movflags",
        "+faststart",
        str(dst),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not dst.is_file():
        raise RuntimeError(f"FFmpeg normalize failed for {src.name}: {res.stderr[-300:]}")


def _normalize_photo(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(src),
        "-vf",
        "scale='min(1080,iw)':-2",
        "-q:v",
        "3",
        str(dst),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not dst.is_file():
        # Fallback copy if image format edge-case occurs
        dst.write_bytes(src.read_bytes())


def prepare_product_media(
    product_entry: dict[str, Any],
    product_media_root: Path,
    prepared_dir: Path,
    clip_target_sec: float = 9.5,
) -> dict[str, list[dict[str, Any]]]:
    """Prepare normalized photos and highlight video clips inside prepared_dir."""
    prepared_dir.mkdir(parents=True, exist_ok=True)
    media = product_entry.get("media", {})

    out_photos: list[dict[str, Any]] = []
    out_prod_videos: list[dict[str, Any]] = []
    out_rev_videos: list[dict[str, Any]] = []

    # 1. Product Videos (extract up to 2 highlight windows from long product demos)
    pv_counter = 1
    for item in media.get("productVideos", []):
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        dur = float(item.get("durationSec") or 0) or probe_duration(src)
        windows = [max(0.0, dur * 0.15)] if dur >= 12.0 else [0.0]
        if dur >= 20.0:
            windows.append(max(0.0, dur * 0.55))
        for start_sec in windows:
            name = f"pv_{pv_counter:02d}.mp4"
            dst = prepared_dir / name
            _normalize_video_clip(src, dst, start_sec, clip_target_sec, dur)
            out_prod_videos.append({"relPath": name, "mediaType": "video", "durationSec": clip_target_sec})
            pv_counter += 1

    # 2. Review Videos (extract up to 2 windows if very long, cap total review clips cleanly)
    rv_counter = 1
    for item in media.get("reviewVideos", []):
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        dur = float(item.get("durationSec") or 0) or probe_duration(src)
        if dur >= 22.0:
            windows = [dur * 0.14, dur * 0.52]
        elif dur >= 12.0:
            windows = [dur * 0.15]
        else:
            windows = [0.0]

        for start_sec in windows:
            name = f"rv_{rv_counter:02d}.mp4"
            dst = prepared_dir / name
            _normalize_video_clip(src, dst, start_sec, clip_target_sec, dur)
            out_rev_videos.append({"relPath": name, "mediaType": "video", "durationSec": clip_target_sec})
            rv_counter += 1

    # 3. Photos (up to 12)
    ph_counter = 1
    for item in media.get("photos", [])[:12]:
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        name = f"ph_{ph_counter:02d}.jpg"
        dst = prepared_dir / name
        _normalize_photo(src, dst)
        out_photos.append({"relPath": name, "mediaType": "image"})
        ph_counter += 1

    return {
        "photos": out_photos,
        "productVideos": out_prod_videos,
        "reviewVideos": out_rev_videos,
    }
