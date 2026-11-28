"""FFmpeg media pre-processor: smart review-video quality ranking, audio mute, trim/loop, CFR 30fps, and exact dimensions."""

from __future__ import annotations

import io
import json
import math
import subprocess
from pathlib import Path
from typing import Any


def probe_video_meta(file_path: Path) -> dict[str, Any]:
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
        return {"durationSec": 0.0, "width": 0, "height": 0}
    try:
        data = json.loads(res.stdout or "{}")
        streams = data.get("streams", [])
        v_st = next((s for s in streams if s.get("codec_type") == "video"), None)
        dur = float(data.get("format", {}).get("duration") or (v_st or {}).get("duration") or 0.0)
        w = int((v_st or {}).get("width") or 0)
        h = int((v_st or {}).get("height") or 0)
        # Account for rotation metadata if any
        rot = 0
        for sd in (v_st or {}).get("side_data_list", []) or []:
            if "rotation" in sd:
                rot = abs(int(float(sd["rotation"])))
        if rot in (90, 270) and w and h:
            w, h = h, w
        return {"durationSec": dur, "width": w, "height": h}
    except Exception:
        return {"durationSec": 0.0, "width": 0, "height": 0}


def probe_duration(file_path: Path) -> float:
    return float(probe_video_meta(file_path).get("durationSec") or 0.0)


def probe_image_size(file_path: Path) -> tuple[int, int]:
    try:
        from PIL import Image

        with Image.open(file_path) as im:
            return int(im.width), int(im.height)
    except Exception:
        meta = probe_video_meta(file_path)
        return int(meta.get("width") or 0), int(meta.get("height") or 0)


def _extract_frame_gray(src: Path, seek_sec: float) -> list[int] | None:
    """Extract a fast 96px-wide grayscale frame via ffmpeg + Pillow for visual quality scoring."""
    try:
        from PIL import Image
    except Exception:
        return None
    cmd = [
        "ffmpeg",
        "-v",
        "quiet",
        "-ss",
        f"{max(0.0, seek_sec):.2f}",
        "-i",
        str(src),
        "-frames:v",
        "1",
        "-vf",
        "scale=96:-2",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True, check=False, timeout=12)
    if res.returncode != 0 or not res.stdout:
        return None
    try:
        with Image.open(io.BytesIO(res.stdout)) as im:
            g = im.convert("L")
            return list(g.getdata())
    except Exception:
        return None


def score_review_video(src: Path, item_meta: dict[str, Any] | None = None) -> tuple[float, dict[str, Any]]:
    """Score a review video on portrait framing, resolution, duration, bitrate, sharpness, brightness & motion."""
    meta = dict(item_meta or {})
    w = int(meta.get("width") or 0)
    h = int(meta.get("height") or 0)
    dur = float(meta.get("durationSec") or 0.0)
    if not w or not h or dur <= 0:
        probed = probe_video_meta(src)
        w = w or probed["width"]
        h = h or probed["height"]
        dur = dur or probed["durationSec"]

    size_bytes = int(meta.get("sizeBytes") or (src.stat().st_size if src.is_file() else 0))
    ar = (w / h) if (w and h) else 0.5625
    short_side = min(w, h) if (w and h) else 0
    kbps = (size_bytes * 8.0) / max(dur, 1.0) / 1000.0

    score = 0.0

    # 1. Orientation match (Portrait 9:16 strongly preferred for vertical affiliate videos!)
    if 0.48 <= ar <= 0.65:
        score += 45.0
    elif 0.65 < ar <= 0.85:
        score += 22.0
    elif 0.85 < ar <= 1.15:
        score -= 14.0
    else:
        # Landscape review video: heavily penalized so portrait clips are chosen first
        score -= 68.0

    # 2. Resolution sharpness
    if short_side >= 720:
        score += 34.0
    elif short_side >= 600:
        score += 26.0
    elif short_side >= 500:
        score += 16.0
    elif short_side >= 420:
        score += 6.0
    else:
        score -= 26.0

    # 3. Duration sweet spot (enough footage without awkward rapid loops)
    if 7.5 <= dur <= 38.0:
        score += 18.0
    elif 5.2 <= dur < 7.5 or 38.0 < dur <= 65.0:
        score += 10.0
    elif dur < 4.5:
        score -= 18.0

    # 4. Bitrate density (penalize ultra-compressed tiny files like 57KB)
    if size_bytes < 180_000:
        score -= 22.0
    elif kbps >= 650:
        score += 14.0
    elif kbps >= 400:
        score += 9.0
    elif kbps >= 220:
        score += 4.0
    else:
        score -= 8.0

    # 5. Fast visual frame analysis (brightness, contrast, edge sharpness, motion between 22% & 58%)
    visual_info: dict[str, float] = {}
    if dur >= 1.5 and src.is_file():
        f1 = _extract_frame_gray(src, dur * 0.22)
        f2 = _extract_frame_gray(src, dur * 0.58)
        frames = [f for f in (f1, f2) if f and len(f) > 200]
        if frames:
            means = [sum(f) / len(f) for f in frames]
            mean_luma = sum(means) / len(means)
            stds = [
                math.sqrt(sum((px - m) ** 2 for px, m in zip(f, [mn] * len(f))) / len(f))
                for f, mn in zip(frames, means)
            ]
            mean_std = sum(stds) / len(stds)

            # Fast horizontal neighbor edge energy (sharpness proxy)
            edges = []
            for f in frames:
                diffs = [abs(f[i] - f[i - 1]) for i in range(1, len(f))]
                edges.append(sum(diffs) / len(diffs))
            mean_edge = sum(edges) / len(edges)

            # Brightness
            if 68 <= mean_luma <= 210:
                score += 10.0
            elif mean_luma < 45:
                score -= 22.0
            elif mean_luma > 235:
                score -= 14.0

            # Contrast
            if mean_std >= 34:
                score += 8.0
            elif mean_std < 14:
                score -= 20.0

            # Edge sharpness
            score += min(12.0, mean_edge * 0.75)

            motion = 0.0
            if f1 and f2 and len(f1) == len(f2):
                motion = sum(abs(a - b) for a, b in zip(f1, f2)) / len(f1)
                if 10.0 <= motion <= 75.0:
                    score += 10.0
                elif motion >= 5.0:
                    score += 5.0
                elif motion < 2.0:
                    score -= 8.0

            visual_info = {
                "luma": round(mean_luma, 1),
                "contrast": round(mean_std, 1),
                "sharpness": round(mean_edge, 1),
                "motion": round(motion, 1),
            }

    return round(score, 2), {
        "width": w,
        "height": h,
        "aspectRatio": round(ar, 3),
        "durationSec": round(dur, 2),
        "kbps": round(kbps, 1),
        **visual_info,
    }


def select_best_review_videos(
    review_items: list[dict[str, Any]],
    product_media_root: Path,
    max_selected: int = 5,
) -> list[dict[str, Any]]:
    """Rank review videos by technical + visual quality and return top candidates."""
    scored: list[tuple[float, dict[str, Any], dict[str, Any]]] = []
    for item in review_items:
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        sc, diag = score_review_video(src, item)
        scored.append((sc, item, diag))

    scored.sort(key=lambda t: t[0], reverse=True)
    if scored:
        print(f"[media-rank] Ranked {len(scored)} review video(s) -> keeping top {min(max_selected, len(scored))}:")
        for rank, (sc, it, diag) in enumerate(scored, start=1):
            mark = "KEEP" if rank <= max_selected else "DROP"
            print(
                f"  #{rank} [{mark}] {it['filename']:<16} score={sc:>6.1f} "
                f"{diag['width']}x{diag['height']} dur={diag['durationSec']}s "
                f"kbps={diag['kbps']} luma={diag.get('luma','-')} sharp={diag.get('sharpness','-')}"
            )
    return [it for _, it, _ in scored[:max_selected]]


def _normalize_video_clip(
    src: Path,
    dst: Path,
    start_sec: float,
    target_sec: float,
    raw_duration: float,
) -> tuple[int, int]:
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
        "21",
        "-movflags",
        "+faststart",
        str(dst),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not dst.is_file():
        raise RuntimeError(f"FFmpeg normalize failed for {src.name}: {res.stderr[-300:]}")
    out_meta = probe_video_meta(dst)
    return int(out_meta.get("width") or 720), int(out_meta.get("height") or 1280)


def _normalize_photo(src: Path, dst: Path) -> tuple[int, int]:
    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(src),
        "-vf",
        "scale='min(1080,iw)':-2",
        "-q:v",
        "2",
        str(dst),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not dst.is_file():
        dst.write_bytes(src.read_bytes())
    return probe_image_size(dst)


def prepare_product_media(
    product_entry: dict[str, Any],
    product_media_root: Path,
    prepared_dir: Path,
    clip_target_sec: float = 9.5,
    max_review_sources: int = 5,
) -> dict[str, list[dict[str, Any]]]:
    """Prepare normalized photos and top-ranked highlight video clips with exact dimensions."""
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
            w, h = _normalize_video_clip(src, dst, start_sec, clip_target_sec, dur)
            out_prod_videos.append(
                {
                    "relPath": name,
                    "mediaType": "video",
                    "durationSec": clip_target_sec,
                    "width": w,
                    "height": h,
                    "sourceFile": item["filename"],
                }
            )
            pv_counter += 1

    # 2. Review Videos: rank ALL available review videos and pick the TOP quality portrait clips!
    best_reviews = select_best_review_videos(
        media.get("reviewVideos", []),
        product_media_root,
        max_selected=max_review_sources,
    )
    rv_counter = 1
    for item in best_reviews:
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        dur = float(item.get("durationSec") or 0) or probe_duration(src)
        if dur >= 24.0:
            windows = [dur * 0.14, dur * 0.52]
        elif dur >= 13.0:
            windows = [dur * 0.14]
        else:
            windows = [0.0]

        for start_sec in windows:
            name = f"rv_{rv_counter:02d}.mp4"
            dst = prepared_dir / name
            w, h = _normalize_video_clip(src, dst, start_sec, clip_target_sec, dur)
            out_rev_videos.append(
                {
                    "relPath": name,
                    "mediaType": "video",
                    "durationSec": clip_target_sec,
                    "width": w,
                    "height": h,
                    "sourceFile": item["filename"],
                }
            )
            rv_counter += 1

    # 3. Photos (up to 12, portrait photos prioritized first so hero stays tall & crisp!)
    raw_photos = []
    for item in media.get("photos", [])[:12]:
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        pw, ph = probe_image_size(src)
        ar = (pw / ph) if (pw and ph) else 1.0
        # Sort portrait photos first (lower AR = taller), preserving original order for ties
        raw_photos.append((0 if ar <= 0.85 else (1 if ar <= 1.1 else 2), item))
    raw_photos.sort(key=lambda t: t[0])

    ph_counter = 1
    for _, item in raw_photos:
        src = product_media_root / item["relPath"]
        name = f"ph_{ph_counter:02d}.jpg"
        dst = prepared_dir / name
        w, h = _normalize_photo(src, dst)
        out_photos.append(
            {
                "relPath": name,
                "mediaType": "image",
                "width": w,
                "height": h,
                "sourceFile": item["filename"],
            }
        )
        ph_counter += 1

    return {
        "photos": out_photos,
        "productVideos": out_prod_videos,
        "reviewVideos": out_rev_videos,
    }
