"""FFmpeg media pre-processor: smart review-video quality ranking, audio mute, trim/loop, CFR 30fps, and exact dimensions."""

from __future__ import annotations

import io
import json
import math
import subprocess
from pathlib import Path
from typing import Any

MIN_VIDEO_SHORT_SIDE = 540
MIN_PHOTO_SHORT_SIDE = 600
MIN_VIDEO_DURATION_SEC = 2.0
MIN_VIDEO_BYTES = 150_000
SOFT_FALLBACK_MAX_VIDEOS = 2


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


def _extract_frame_gray(src: Path, seek_sec: float, width: int = 96) -> tuple[list[int], int, int] | None:
    """Extract a fast grayscale frame via ffmpeg + Pillow for visual quality scoring."""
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
        f"scale={int(width)}:-2",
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
            px = list(g.get_flattened_data()) if hasattr(g, "get_flattened_data") else list(g.getdata())
            return px, int(g.width), int(g.height)
    except Exception:
        return None


def _score_cover_candidate(src: Path, seek_sec: float) -> float:
    """Score a candidate cover frame on center-weighted sharpness, brightness, and contrast."""
    extracted = _extract_frame_gray(src, seek_sec, width=180)
    if not extracted:
        return -1e9
    px, w, h = extracted
    if w < 16 or h < 16 or not px:
        return -1e9
    mean = sum(px) / len(px)
    std = math.sqrt(sum((p - mean) ** 2 for p in px) / len(px))
    cx0, cx1 = int(w * 0.18), int(w * 0.82)
    cy0, cy1 = int(h * 0.18), int(h * 0.82)
    grad = []
    for y in range(cy0, max(cy0 + 1, cy1 - 1)):
        row = y * w
        for x in range(cx0, max(cx0 + 1, cx1 - 1)):
            p = px[row + x]
            grad.append(abs(p - px[row + x + 1]) + abs(p - px[row + w + x]))
    sharp = sum(grad) / max(1, len(grad))
    score = sharp * 2.0 + std * 0.45
    if mean < 55 or mean > 230:
        score -= 40.0
    elif 80 <= mean <= 200:
        score += 12.0
    return round(score, 2)


def extract_best_cover_frame(
    video_path: Path,
    out_jpg: Path,
    duration_sec: float = 0.0,
    rank_index: int = 0,
) -> tuple[int, int] | None:
    """Scan candidate timestamps in a video clip and extract the sharpest, well-lit cover frame."""
    if not video_path.is_file():
        return None
    dur = float(duration_sec or 0.0) or probe_duration(video_path)
    if dur <= 0.6:
        candidates = [0.0]
    else:
        pcts = [0.12, 0.24, 0.36, 0.48, 0.60, 0.72, 0.84]
        candidates = [max(0.25, min(dur - 0.25, dur * p)) for p in pcts]

    scored: list[tuple[float, float]] = []
    for t in candidates:
        scored.append((_score_cover_candidate(video_path, t), t))
    scored.sort(key=lambda item: item[0], reverse=True)
    chosen_sec = scored[min(max(0, rank_index), len(scored) - 1)][1] if scored else 0.0

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "quiet",
        "-ss",
        f"{max(0.0, chosen_sec):.2f}",
        "-i",
        str(video_path),
        "-frames:v",
        "1",
        "-vf",
        "scale='min(1080,iw)':-2",
        "-q:v",
        "2",
        str(out_jpg),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=20)
    if res.returncode != 0 or not out_jpg.is_file():
        return None
    w, h = probe_image_size(out_jpg)
    return (w, h) if (w > 0 and h > 0) else None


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
        r1 = _extract_frame_gray(src, dur * 0.22)
        r2 = _extract_frame_gray(src, dur * 0.58)
        f1 = r1[0] if r1 else None
        f2 = r2[0] if r2 else None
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


def select_quality_review_videos(
    review_items: list[dict[str, Any]],
    product_media_root: Path,
    min_short_side: int = MIN_VIDEO_SHORT_SIDE,
    max_selected: int | None = None,
    min_portrait_count: int = 3,
) -> list[dict[str, Any]]:
    """Filter out corrupted/low-res clips, retain ALL passing portrait videos, and soft-fallback if 0 pass."""
    usable: list[tuple[float, dict[str, Any], dict[str, Any], int, float]] = []
    for item in review_items:
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        sc, diag = score_review_video(src, item)
        w = int(diag.get("width") or 0)
        h = int(diag.get("height") or 0)
        dur = float(diag.get("durationSec") or 0.0)
        size_bytes = int(item.get("sizeBytes") or src.stat().st_size)
        short_side = min(w, h) if (w and h) else 0
        ar = float(diag.get("aspectRatio") or ((w / h) if (w and h) else 1.0))
        luma = diag.get("luma")
        contrast = diag.get("contrast")

        if w <= 0 or h <= 0 or dur < MIN_VIDEO_DURATION_SEC or size_bytes < MIN_VIDEO_BYTES:
            print(f"  [DROP-CORRUPT] {item.get('filename', src.name)} {w}x{h} dur={dur:.1f}s bytes={size_bytes}")
            continue
        if (luma is not None and luma < 35.0) or (contrast is not None and contrast < 10.0):
            print(f"  [DROP-DARK] {item.get('filename', src.name)} luma={luma} contrast={contrast}")
            continue

        usable.append((sc, item, diag, short_side, ar))

    passing = [t for t in usable if t[3] >= min_short_side]
    low_res = [t for t in usable if t[3] < min_short_side]

    selected_tuples: list[tuple[float, dict[str, Any], dict[str, Any], int, float]] = []
    if passing:
        portrait_pass = sorted([t for t in passing if t[4] <= 0.85], key=lambda t: t[0], reverse=True)
        other_pass = sorted([t for t in passing if t[4] > 0.85], key=lambda t: t[0], reverse=True)
        selected_tuples = list(portrait_pass)
        if len(portrait_pass) < min_portrait_count and other_pass:
            need = max(0, min_portrait_count - len(portrait_pass))
            selected_tuples.extend(other_pass[:need] if len(portrait_pass) > 0 else other_pass)
        if max_selected is not None:
            selected_tuples = selected_tuples[:max_selected]

        kept_paths = {t[1]["relPath"] for t in selected_tuples}
        print(
            f"[media-rank] Evaluated {len(review_items)} review video(s): "
            f"{len(passing)} passed >={min_short_side}px, keeping {len(selected_tuples)} good clip(s):"
        )
        for rank, (sc, it, diag, ss, ar) in enumerate(
            sorted(usable, key=lambda t: (t[1]["relPath"] in kept_paths, t[0]), reverse=True),
            start=1,
        ):
            mark = "KEEP" if it["relPath"] in kept_paths else ("DROP-RES" if ss < min_short_side else "RESERVE")
            print(
                f"  #{rank} [{mark}] {it['filename']:<16} score={sc:>6.1f} "
                f"{diag['width']}x{diag['height']} dur={diag['durationSec']}s "
                f"kbps={diag['kbps']} luma={diag.get('luma','-')} sharp={diag.get('sharpness','-')}"
            )
    elif low_res:
        low_sorted = sorted(
            low_res,
            key=lambda t: (1 if t[4] <= 0.85 else 0, t[3], t[0]),
            reverse=True,
        )
        fb_limit = SOFT_FALLBACK_MAX_VIDEOS if max_selected is None else min(SOFT_FALLBACK_MAX_VIDEOS, max_selected)
        selected_tuples = low_sorted[:fb_limit]
        print(
            f"[media-rank] SOFT-FALLBACK: 0 videos >= {min_short_side}px; "
            f"keeping {len(selected_tuples)} highest-res fallback clip(s): "
            + ", ".join(f"{t[1]['filename']}({t[2]['width']}x{t[2]['height']})" for t in selected_tuples)
        )

    return [t[1] for t in selected_tuples]


def select_best_review_videos(
    review_items: list[dict[str, Any]],
    product_media_root: Path,
    max_selected: int | None = None,
    min_short_side: int = MIN_VIDEO_SHORT_SIDE,
) -> list[dict[str, Any]]:
    """Backwards-compatible wrapper around select_quality_review_videos."""
    return select_quality_review_videos(
        review_items=review_items,
        product_media_root=product_media_root,
        min_short_side=min_short_side,
        max_selected=max_selected,
    )


def select_quality_product_videos(
    prod_video_items: list[dict[str, Any]],
    product_media_root: Path,
    min_short_side: int = MIN_VIDEO_SHORT_SIDE,
) -> list[dict[str, Any]]:
    """Filter product demo videos by minimum resolution with soft fallback."""
    usable: list[tuple[int, int, dict[str, Any], dict[str, Any]]] = []
    for item in prod_video_items:
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        meta = probe_video_meta(src)
        w = int(item.get("width") or meta.get("width") or 0)
        h = int(item.get("height") or meta.get("height") or 0)
        dur = float(item.get("durationSec") or meta.get("durationSec") or 0.0)
        size_bytes = int(item.get("sizeBytes") or src.stat().st_size)
        if w <= 0 or h <= 0 or dur < MIN_VIDEO_DURATION_SEC or size_bytes < MIN_VIDEO_BYTES:
            continue
        ss = min(w, h)
        ar = w / h
        usable.append((ss, 1 if ar <= 0.85 else 0, item, {"width": w, "height": h, "durationSec": dur}))

    passing = [t for t in usable if t[0] >= min_short_side]
    if passing:
        return [t[2] for t in passing]
    if usable:
        fb = sorted(usable, key=lambda t: (t[1], t[0]), reverse=True)[:SOFT_FALLBACK_MAX_VIDEOS]
        print(
            f"[media-filter] SOFT-FALLBACK productVideos: 0 >= {min_short_side}px; "
            f"keeping {len(fb)} fallback clip(s)"
        )
        return [t[2] for t in fb]
    return []


def select_quality_photos(
    photo_items: list[dict[str, Any]],
    product_media_root: Path,
    min_short_side: int = MIN_PHOTO_SHORT_SIDE,
    max_selected: int | None = 16,
) -> list[dict[str, Any]]:
    """Filter photos by minimum resolution (portrait-first), with soft fallback if 0 pass."""
    probed: list[tuple[int, int, int, dict[str, Any]]] = []
    for idx, item in enumerate(photo_items):
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        pw, ph = probe_image_size(src)
        if pw <= 0 or ph <= 0:
            continue
        ss = min(pw, ph)
        ar = pw / ph
        orient_rank = 0 if ar <= 0.85 else (1 if ar <= 1.1 else 2)
        probed.append((orient_rank, ss, idx, {**item, "width": pw, "height": ph}))

    passing = [t for t in probed if t[1] >= min_short_side]
    if passing:
        passing.sort(key=lambda t: (t[0], t[2]))
        chosen = passing if max_selected is None else passing[:max_selected]
        return [t[3] for t in chosen]

    if probed:
        fb = sorted(probed, key=lambda t: (t[1], t[3]["width"] * t[3]["height"]), reverse=True)
        fb_limit = min(6, max_selected) if max_selected is not None else 6
        chosen = fb[:fb_limit]
        print(
            f"[media-filter] SOFT-FALLBACK photos: 0 >= {min_short_side}px; "
            f"keeping {len(chosen)} highest-res photo(s)"
        )
        return [t[3] for t in chosen]
    return []


def _compute_clip_windows(dur: float, clip_target_sec: float = 9.5) -> list[float]:
    """Compute distinct non-overlapping start offsets for short, medium, and long videos."""
    if dur >= 28.0:
        return [round(dur * 0.06, 2), round(dur * 0.38, 2), round(dur * 0.70, 2)]
    if dur >= 18.0:
        return [round(dur * 0.08, 2), round(dur * 0.54, 2)]
    if dur >= 12.0:
        return [round(dur * 0.12, 2)]
    return [0.0]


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
    max_review_sources: int | None = None,
) -> dict[str, list[dict[str, Any]]]:
    """Prepare resolution-filtered photos and multi-window video clips (interleaved by window)."""
    prepared_dir.mkdir(parents=True, exist_ok=True)
    media = product_entry.get("media", {})

    out_photos: list[dict[str, Any]] = []
    out_prod_videos: list[dict[str, Any]] = []
    out_rev_videos: list[dict[str, Any]] = []

    # 1. Product Videos (resolution-filtered + non-overlapping multi-window slicing)
    good_prod_videos = select_quality_product_videos(
        media.get("productVideos", []),
        product_media_root,
    )
    pv_counter = 1
    for src_idx, item in enumerate(good_prod_videos):
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        dur = float(item.get("durationSec") or 0) or probe_duration(src)
        windows = _compute_clip_windows(dur, clip_target_sec)
        for w_idx, start_sec in enumerate(windows):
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
                    "windowIndex": w_idx,
                    "sourceRank": src_idx,
                }
            )
            pv_counter += 1

    # 2. Review Videos: retain ALL quality clips (no cap of 5) + multi-window slicing
    best_reviews = select_quality_review_videos(
        media.get("reviewVideos", []),
        product_media_root,
        max_selected=max_review_sources,
    )
    rv_counter = 1
    for src_idx, item in enumerate(best_reviews):
        src = product_media_root / item["relPath"]
        if not src.is_file():
            continue
        dur = float(item.get("durationSec") or 0) or probe_duration(src)
        windows = _compute_clip_windows(dur, clip_target_sec)
        for w_idx, start_sec in enumerate(windows):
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
                    "windowIndex": w_idx,
                    "sourceRank": src_idx,
                }
            )
            rv_counter += 1

    # Interleave by windowIndex so distinct source files are distributed before 2nd/3rd windows
    out_prod_videos.sort(key=lambda c: (int(c.get("windowIndex", 0)), int(c.get("sourceRank", 0))))
    out_rev_videos.sort(key=lambda c: (int(c.get("windowIndex", 0)), int(c.get("sourceRank", 0))))

    # 3. Photos (resolution-filtered >= 600px, portrait first, soft fallback)
    good_photos = select_quality_photos(
        media.get("photos", []),
        product_media_root,
        max_selected=16,
    )
    ph_counter = 1
    for item in good_photos:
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
