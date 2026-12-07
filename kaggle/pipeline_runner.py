"""Main batch orchestrator for Kaggle GPU (and local visual preview): prep -> TTS -> bundle -> Remotion render."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from kaggle.ffmpeg_prep import extract_best_cover_frame, prepare_product_media
from kaggle.llm_fallback import generate_enhanced_scripts_with_qwen
from kaggle.tts_engine import OfflineIndonesianTTS
from scripts.script_schema import format_description_txt, validate_enhanced_scripts
from scripts.shopee_manifest import build_video_sidecar, write_video_sidecar

BGM_BY_STYLE = {
    "gaya1_pov": ("assets/bgm/bgm_gaya1_lofi.mp3", 0.12),
    "gaya2_racun": ("assets/bgm/bgm_gaya2_energetic.mp3", 0.14),
    "gaya3_listicle": ("assets/bgm/bgm_gaya3_editorial.mp3", 0.12),
}

SFX_BY_STYLE_AND_ROLE = {
    "gaya1_pov": {"hook": "pop", "feature": "pop", "problem": "", "proof": "chime", "cta": "ding"},
    "gaya2_racun": {"hook": "whoosh", "feature": "whoosh", "problem": "pop", "proof": "ding", "cta": "ding"},
    "gaya3_listicle": {"hook": "chime", "feature": "chime", "problem": "pop", "proof": "chime", "cta": "ding"},
}


NUM_BACKDROP_VARIANTS = 6
MAX_PHOTO_SEC = 3.0


def _prepare_boosted_vo(src_vo: Path, dst_vo: Path) -> None:
    """Master VO to loud, clear broadcast level (-11.5 LUFS, TP=-1.0dB) with zero duration drift."""
    dst_vo.parent.mkdir(parents=True, exist_ok=True)
    ext = dst_vo.suffix.lower()
    codec_args = ["-c:a", "libmp3lame", "-q:a", "2"] if ext == ".mp3" else ["-c:a", "pcm_s16le"]
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "quiet",
        "-i",
        str(src_vo),
        "-af",
        "loudnorm=I=-11.5:TP=-1.0:LRA=7",
        "-ar",
        "44100",
        *codec_args,
        str(dst_vo),
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if res.returncode == 0 and dst_vo.is_file() and dst_vo.stat().st_size > 1000:
            return
    except Exception:
        pass
    shutil.copy2(src_vo, dst_vo)


def _partition_for_style(
    items: list[dict[str, Any]],
    style_idx: int,
    start_offset: int = 0,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Deterministically partition items modulo-3 so each style owns an exclusive primary slice."""
    n = len(items)
    target = (style_idx - start_offset) % 3
    primary = [items[i] for i in range(n) if i % 3 == target]
    overflow = [
        items[i]
        for offset in (1, 2)
        for i in range(n)
        if i % 3 == (target + offset) % 3
    ]
    return primary, overflow


def _build_style_media_pools(
    prepared: dict[str, list[dict[str, Any]]],
    style_idx: int,
) -> dict[str, list[dict[str, Any]]]:
    """Build style-specific primary and overflow media pools for cross-style clip diversity."""
    revs = prepared.get("reviewVideos", [])
    prods = prepared.get("productVideos", [])
    photos = prepared.get("photos", [])
    rev_p, rev_o = _partition_for_style(revs, style_idx, start_offset=0)
    prod_p, prod_o = _partition_for_style(prods, style_idx, start_offset=len(revs) % 3)
    ph_p, ph_o = _partition_for_style(photos, style_idx, start_offset=0)
    return {
        "review_primary": rev_p,
        "review_overflow": rev_o,
        "prod_primary": prod_p,
        "prod_overflow": prod_o,
        "photos_primary": ph_p,
        "photos_overflow": ph_o,
    }


def _pick_from_pool_chain(
    pool_chain: list[list[dict[str, Any]]],
    used_rel_paths: set[str],
    exclude_rel: str | None = None,
    rotate_offset: int = 0,
) -> dict[str, Any] | None:
    """Pick first unused entry across ordered pool_chain, rotating cleanly if all used."""
    for pool in pool_chain:
        for cand in pool:
            rel = cand.get("relPath", "")
            if rel and rel not in used_rel_paths and rel != exclude_rel:
                return cand
    # All items already used: pick one avoiding exclude_rel if possible
    for pool in pool_chain:
        if not pool:
            continue
        start = rotate_offset % len(pool)
        for step in range(len(pool)):
            cand = pool[(start + step) % len(pool)]
            if cand.get("relPath") != exclude_rel:
                return cand
        return pool[start]
    return None


def _pick_primary_then_overflow(
    primary_pools: list[list[dict[str, Any]]],
    overflow_pools: list[list[dict[str, Any]]],
    used_rel_paths: set[str],
    exclude_rel: str | None = None,
    rotate_offset: int = 0,
) -> dict[str, Any] | None:
    """Use only this style's primary pools when non-empty; fall back to overflow only when primary is empty."""
    if any(bool(p) for p in primary_pools):
        return _pick_from_pool_chain(
            primary_pools,
            used_rel_paths,
            exclude_rel=exclude_rel,
            rotate_offset=rotate_offset,
        )
    return _pick_from_pool_chain(
        overflow_pools,
        used_rel_paths,
        exclude_rel=exclude_rel,
        rotate_offset=rotate_offset,
    )


def _entry_to_slice(entry: dict[str, Any], item_id: str, duration_frames: int) -> dict[str, Any]:
    return {
        "mediaType": entry["mediaType"],
        "mediaSrc": f"jobs/{item_id}/media/{entry['relPath']}",
        "mediaWidth": int(entry.get("width") or 0),
        "mediaHeight": int(entry.get("height") or 0),
        "durationFrames": max(1, int(duration_frames)),
    }


def _build_segment_media_timeline(
    style_pools: dict[str, list[dict[str, Any]]],
    preferred: str,
    seg_dur_frames: int,
    fps: int,
    item_id: str,
    used_rel_paths: set[str],
    seg_idx: int = 0,
    style_idx: int = 0,
    last_rel_path: str | None = None,
    media_hint: str | None = None,
) -> list[dict[str, Any]]:
    """Build segment media timeline keeping each style on unique videos (overflow fallback only if empty)."""
    max_photo_frames = max(30, int(round(MAX_PHOTO_SEC * fps)))
    all_pools_order = [
        style_pools["photos_primary"],
        style_pools["photos_overflow"],
        style_pools["prod_primary"],
        style_pools["prod_overflow"],
        style_pools["review_primary"],
        style_pools["review_overflow"],
    ]

    primary: dict[str, Any] | None = None
    if media_hint:
        for pool in all_pools_order:
            for entry in pool:
                if entry.get("relPath") == media_hint:
                    primary = entry
                    break
            if primary is not None:
                break

    if primary is None:
        rot = style_idx + seg_idx
        if preferred == "product_video":
            primary = _pick_primary_then_overflow(
                [style_pools["prod_primary"], style_pools["review_primary"]],
                [style_pools["prod_overflow"], style_pools["review_overflow"]],
                used_rel_paths,
                exclude_rel=last_rel_path,
                rotate_offset=rot,
            ) or _pick_primary_then_overflow(
                [style_pools["photos_primary"]],
                [style_pools["photos_overflow"]],
                used_rel_paths,
                exclude_rel=last_rel_path,
                rotate_offset=rot,
            )
        elif preferred == "photo":
            primary = _pick_primary_then_overflow(
                [style_pools["photos_primary"]],
                [style_pools["photos_overflow"]],
                used_rel_paths,
                exclude_rel=last_rel_path,
                rotate_offset=rot,
            ) or _pick_primary_then_overflow(
                [style_pools["review_primary"], style_pools["prod_primary"]],
                [style_pools["review_overflow"], style_pools["prod_overflow"]],
                used_rel_paths,
                exclude_rel=last_rel_path,
                rotate_offset=rot,
            )
        else:
            primary = _pick_primary_then_overflow(
                [style_pools["review_primary"], style_pools["prod_primary"]],
                [style_pools["review_overflow"], style_pools["prod_overflow"]],
                used_rel_paths,
                exclude_rel=last_rel_path,
                rotate_offset=rot,
            ) or _pick_primary_then_overflow(
                [style_pools["photos_primary"]],
                [style_pools["photos_overflow"]],
                used_rel_paths,
                exclude_rel=last_rel_path,
                rotate_offset=rot,
            )

    if primary is None:
        return [
            {
                "mediaType": "image",
                "mediaSrc": "",
                "mediaWidth": 1080,
                "mediaHeight": 1920,
                "durationFrames": max(1, int(seg_dur_frames)),
            }
        ]

    used_rel_paths.add(primary["relPath"])
    if primary["mediaType"] == "video" or seg_dur_frames <= max_photo_frames:
        return [_entry_to_slice(primary, item_id, seg_dur_frames)]

    # Photo exceeds max_photo_frames (3.0s): cut cleanly into <= 3.0s photo + video (priority) or distinct photos
    first_dur = min(max_photo_frames, seg_dur_frames)
    if seg_dur_frames - first_dur < 24 and seg_dur_frames >= 72:
        first_dur = min(max_photo_frames, seg_dur_frames - 36)
    rem = seg_dur_frames - first_dur
    timeline = [_entry_to_slice(primary, item_id, first_dur)]

    sub_vid = _pick_primary_then_overflow(
        [style_pools["review_primary"], style_pools["prod_primary"]],
        [style_pools["review_overflow"], style_pools["prod_overflow"]],
        used_rel_paths,
        exclude_rel=last_rel_path,
        rotate_offset=style_idx + seg_idx + 1,
    )
    if sub_vid is not None:
        used_rel_paths.add(sub_vid["relPath"])
        timeline.append(_entry_to_slice(sub_vid, item_id, rem))
        return timeline

    # Photo-only product fallback: split remainder into balanced <= max_photo_frames slices
    k = max(1, math.ceil(rem / max_photo_frames))
    base, extra = divmod(rem, k)
    photo_chain = (
        [style_pools["photos_primary"]]
        if len(style_pools["photos_primary"]) >= 2
        else [style_pools["photos_primary"], style_pools["photos_overflow"]]
    )
    prev_rel = primary["relPath"]
    for i in range(k):
        chunk_dur = base + (1 if i < extra else 0)
        next_ph = _pick_from_pool_chain(
            photo_chain, used_rel_paths, exclude_rel=prev_rel, rotate_offset=style_idx + seg_idx + i + 1
        )
        chosen = next_ph or primary
        used_rel_paths.add(chosen["relPath"])
        prev_rel = chosen["relPath"]
        timeline.append(_entry_to_slice(chosen, item_id, chunk_dur))

    return timeline


def _resolve_layout_and_backdrop(
    item_id: str,
    style_id: str,
    style_idx: int,
    style_obj: dict[str, Any],
) -> tuple[str, int]:
    """Resolve visual layout ('framed' default for Shopee 20:9 safe zone) and randomized backdrop variant (0..5)."""
    explicit_layout = str(style_obj.get("layoutMode", "")).strip().lower()
    if explicit_layout in ("fullscreen", "framed"):
        layout_mode = explicit_layout
    else:
        # Default 100% framed so hero media sits inside Shopee 20:9 + Keranjang Kuning safe zone
        layout_mode = "framed"

    explicit_bg = style_obj.get("backdropVariant")
    if isinstance(explicit_bg, int) and 0 <= explicit_bg < NUM_BACKDROP_VARIANTS:
        backdrop_variant = explicit_bg
    else:
        # Shuffled per-product base + coprime stride (1 or 5) guarantees 3 distinct backgrounds per product across 6 variants
        bg_seed = int(hashlib.sha256(f"backdrop:{item_id}:{style_id}".encode("utf-8")).hexdigest()[:8], 16)
        base_seed = int(hashlib.sha256(f"backdrop_base:{item_id}".encode("utf-8")).hexdigest()[:8], 16) % NUM_BACKDROP_VARIANTS
        stride = 1 if (bg_seed % 2 == 0) else 5
        backdrop_variant = (base_seed + style_idx * stride) % NUM_BACKDROP_VARIANTS

    return layout_mode, backdrop_variant


def _pick_media_for_segment(
    prepared: dict[str, list[dict[str, Any]]],
    preferred: str,
    style_idx: int,
    seg_idx: int,
    item_id: str,
    media_hint: str | None = None,
    used_rel_paths: set[str] | None = None,
) -> dict[str, Any]:
    """Select distinct high-quality primary (and optional secondary) media with exact dimensions."""
    photos = prepared.get("photos", [])
    prod_vids = prepared.get("productVideos", [])
    rev_vids = prepared.get("reviewVideos", [])
    used = used_rel_paths if used_rel_paths is not None else set()

    def _entry_to_result(primary: dict[str, Any], secondary: dict[str, Any] | None = None) -> dict[str, Any]:
        used.add(primary["relPath"])
        res: dict[str, Any] = {
            "mediaType": primary["mediaType"],
            "mediaSrc": f"jobs/{item_id}/media/{primary['relPath']}",
            "mediaWidth": int(primary.get("width") or 0),
            "mediaHeight": int(primary.get("height") or 0),
        }
        if secondary is not None:
            res["secondaryMediaType"] = secondary["mediaType"]
            res["secondaryMediaSrc"] = f"jobs/{item_id}/media/{secondary['relPath']}"
            res["secondaryMediaWidth"] = int(secondary.get("width") or 0)
            res["secondaryMediaHeight"] = int(secondary.get("height") or 0)
        return res

    if media_hint:
        for pool in (photos, prod_vids, rev_vids):
            for entry in pool:
                if entry.get("relPath") == media_hint:
                    return _entry_to_result(entry)

    all_videos = prod_vids + rev_vids
    fallback_pool = all_videos or photos
    if not fallback_pool:
        return {"mediaType": "image", "mediaSrc": "", "mediaWidth": 1080, "mediaHeight": 1920}

    def pick_from(pool: list[dict[str, Any]], offset: int) -> dict[str, Any]:
        active_pool = pool if pool else fallback_pool
        start = (style_idx * 2 + seg_idx + offset) % len(active_pool)
        # Prefer an unused clip/photo first so no video repeats the same clip twice
        for step in range(len(active_pool)):
            cand = active_pool[(start + step) % len(active_pool)]
            if cand["relPath"] not in used:
                return cand
        return active_pool[start]

    if preferred == "product_video":
        primary = pick_from(prod_vids or rev_vids or photos, 0)
        return _entry_to_result(primary)
    if preferred == "review":
        primary = pick_from(rev_vids or prod_vids or photos, 0)
        return _entry_to_result(primary)
    if preferred == "photo":
        primary = pick_from(photos or all_videos, 0)
        return _entry_to_result(primary)
    if preferred == "split":
        primary = pick_from(rev_vids or prod_vids or photos, 0)
        secondary = pick_from(photos or rev_vids or prod_vids, 1)
        return _entry_to_result(primary, secondary)

    primary = pick_from(fallback_pool, 0)
    return _entry_to_result(primary)


def _copy_assets_to_remotion_public(assets_dir: Path, remotion_public: Path) -> None:
    dst_assets = remotion_public / "assets"
    if dst_assets.exists():
        shutil.rmtree(dst_assets)
    shutil.copytree(assets_dir, dst_assets)


def _run_cmd(cmd: list[str], cwd: Path) -> subprocess.CompletedProcess[str]:
    print("[cmd]", " ".join(cmd))
    # On Windows, npx requires shell=True or npx.cmd
    if os.name == "nt" and cmd[0] == "npx":
        cmd = ["npx.cmd", *cmd[1:]]
    return subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True, check=False)


def _render_remotion_video(
    remotion_dir: Path,
    bundle_dir: Path,
    comp_id: str,
    out_mp4: Path,
    props_path: Path,
    concurrency: int = 4,
) -> None:
    out_mp4 = out_mp4.resolve()
    bundle_dir = bundle_dir.resolve()
    props_path = props_path.resolve()
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    effective_concurrency = max(1, min(int(concurrency), os.cpu_count() or 2))
    gl_candidates = ["swangle", "angle", "swiftshader"] if os.name != "nt" else ["angle", "swiftshader"]

    last_err = ""
    for gl_mode in gl_candidates:
        cmd = [
            "npx",
            "remotion",
            "render",
            str(bundle_dir),
            comp_id,
            str(out_mp4),
            f"--props={props_path}",
            f"--concurrency={effective_concurrency}",
            "--codec=h264",
            "--crf=20",
            f"--gl={gl_mode}",
        ]
        res = _run_cmd(cmd, cwd=remotion_dir)
        if res.returncode == 0 and out_mp4.is_file() and out_mp4.stat().st_size > 50_000:
            print(f"[render] Success ({gl_mode}): {out_mp4.name} ({out_mp4.stat().st_size // 1024} KB)")
            return
        last_err = (
            f"gl={gl_mode} exit={res.returncode}\n"
            f"STDOUT:\n{res.stdout[-1500:]}\n"
            f"STDERR:\n{res.stderr[:2500]}"
        )
        print(f"[render] Attempt failed ({gl_mode}), trying next GL backend...")

    raise RuntimeError(f"Remotion render failed for {comp_id} -> {out_mp4.name}\n{last_err}")


def _render_preview_stills(
    remotion_dir: Path,
    bundle_dir: Path,
    comp_id: str,
    props_path: Path,
    props_data: dict[str, Any],
    out_prefix: Path,
) -> list[str]:
    """Render 3 keyframe PNG stills (Hook, Body/Proof, CTA) for visual verification."""
    out_prefix.parent.mkdir(parents=True, exist_ok=True)
    segs = props_data.get("segments", [])
    total = int(props_data.get("durationInFrames", 300))

    hook_frame = min(max(12, segs[0]["startFrame"] + 18) if segs else 18, total - 1)
    mid_seg = segs[min(len(segs) - 1, max(1, len(segs) // 2))] if segs else None
    body_frame = min(max(30, (mid_seg["startFrame"] + 24) if mid_seg else total // 2), total - 1)
    cta_seg = segs[-1] if segs else None
    cta_frame = min(max(45, (cta_seg["startFrame"] + 20) if cta_seg else max(1, total - 45)), total - 1)

    keyframes = [("cover_f0", 0), ("hook", hook_frame), ("body", body_frame), ("cta", cta_frame)]
    rendered_paths: list[str] = []
    gl_flag = "--gl=angle" if os.name == "nt" else "--gl=swangle"

    for label, frame_no in keyframes:
        out_png = out_prefix.parent / f"{out_prefix.name}__{label}.png"
        cmd = [
            "npx",
            "remotion",
            "still",
            str(bundle_dir),
            comp_id,
            str(out_png),
            f"--frame={frame_no}",
            f"--props={props_path}",
            gl_flag,
        ]
        res = _run_cmd(cmd, cwd=remotion_dir)
        if res.returncode != 0 or not out_png.is_file():
            raise RuntimeError(
                f"Still render failed for {comp_id} frame={frame_no}: {res.stderr[-500:]}"
            )
        rendered_paths.append(str(out_png))
    return rendered_paths


def _find_voice_pack(
    work_dir: Path,
    item_id: str,
    voice_pack_dir_override: Path | None = None,
) -> tuple[Path, dict[str, Any]] | None:
    candidates: list[Path] = []
    if voice_pack_dir_override is not None:
        candidates.extend([
            voice_pack_dir_override / "voice_timings.json",
            voice_pack_dir_override / item_id / "voice_timings.json",
        ])
    candidates.extend([
        work_dir / "voice_packs" / item_id / "voice_timings.json",
        work_dir / "state" / "voices" / item_id / "voice_timings.json",
    ])
    for cand in candidates:
        if cand.is_file():
            data = json.loads(cand.read_text(encoding="utf-8"))
            if str(data.get("itemId", "")) == item_id:
                return cand.parent, data
    return None


def run_pipeline(
    work_dir: Path,
    out_dir: Path,
    models_dir: Path,
    local_preview: bool = False,
    tts_engine_override: str | None = None,
    concurrency: int = 4,
    sample_video_only: bool = False,
    style_filter: str = "all",
    product_filter: str | None = None,
    voice_pack_dir: Path | None = None,
    remotion_dir_override: Path | None = None,
    assets_dir_override: Path | None = None,
) -> dict[str, Any]:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(line_buffering=True)

    work_dir = work_dir.resolve()
    out_dir = out_dir.resolve()
    models_dir = models_dir.resolve()
    if voice_pack_dir is not None:
        voice_pack_dir = voice_pack_dir.resolve()
    if remotion_dir_override is not None:
        remotion_dir_override = remotion_dir_override.resolve()
    if assets_dir_override is not None:
        assets_dir_override = assets_dir_override.resolve()

    manifest_path = work_dir / "batch_manifest.json"
    if not manifest_path.is_file():
        alt_manifest = work_dir / "staging" / "batch_manifest.json"
        if alt_manifest.is_file():
            manifest_path = alt_manifest
        else:
            raise FileNotFoundError(f"Missing batch_manifest.json at {manifest_path}")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    products = manifest.get("products", [])
    if product_filter:
        products = [p for p in products if str(p.get("itemId")) == str(product_filter)]
    if not products:
        print("[pipeline] No products in batch_manifest.json. Nothing to do.")
        return {"renderedProducts": [], "totalVideos": 0}

    remotion_dir = remotion_dir_override or (work_dir / "remotion")
    remotion_public = remotion_dir / "public"
    remotion_public.mkdir(parents=True, exist_ok=True)
    assets_dir = assets_dir_override or (work_dir / "assets")
    _copy_assets_to_remotion_public(assets_dir, remotion_public)

    cfg_path = work_dir / "config.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.is_file() else {}
    tts_cfg = cfg.get("tts", {})
    fps = int(cfg.get("video", {}).get("fps", 30))

    engine_name = tts_engine_override or ("preview_stub" if local_preview else tts_cfg.get("engine", "auto"))
    tts_instance: OfflineIndonesianTTS | None = None

    def get_tts() -> OfflineIndonesianTTS:
        nonlocal tts_instance
        if tts_instance is None:
            tts_instance = OfflineIndonesianTTS(
                models_dir=models_dir,
                assets_dir=assets_dir,
                engine=engine_name,
                piper_url=tts_cfg.get("sherpaPiperUrl", ""),
                f5_repo=tts_cfg.get("f5Repo", "Eempostor/F5-TTS-INDO-FINETUNE-V2"),
                mms_repo=tts_cfg.get("mmsFallbackRepo", "facebook/mms-tts-ind"),
                whisper_model=tts_cfg.get("whisperModel", "small"),
            )
        return tts_instance

    out_dir.mkdir(parents=True, exist_ok=True)
    tmp_root = (work_dir / "staging" / "_pipeline_tmp") if (work_dir / "staging").is_dir() else (work_dir / "_pipeline_tmp")
    jobs_meta_dir = tmp_root / "jobs_props"
    jobs_meta_dir.mkdir(parents=True, exist_ok=True)

    render_tasks: list[dict[str, Any]] = []
    csv_rows: list[dict[str, str]] = []
    product_reports: list[dict[str, Any]] = []

    for product in products:
        item_id = str(product["itemId"])
        print(f"\n=== Preparing product {item_id}: {product.get('shortTitle', '')} ===")

        # 1. Load or generate scripts_enhanced.json
        local_script_file = work_dir / "scripts_enhanced" / f"{item_id}_scripts_enhanced.json"
        if not local_script_file.is_file():
            local_script_file = work_dir / "state" / "scripts" / f"{item_id}_scripts_enhanced.json"
        if local_script_file.is_file():
            enhanced = json.loads(local_script_file.read_text(encoding="utf-8"))
            ok, errs = validate_enhanced_scripts(enhanced)
            if not ok:
                print(f"[pipeline] Provided script failed validation ({errs}); running fallback.")
                enhanced = generate_enhanced_scripts_with_qwen(product)
        else:
            enhanced = generate_enhanced_scripts_with_qwen(product)

        # 2. Locate product media folder (in work_dir/products/<itemId>/media or sourceDir)
        packaged_media_dir = work_dir / "products" / item_id / "media"
        media_root = packaged_media_dir if packaged_media_dir.is_dir() else Path(product["sourceDir"])

        job_public_dir = remotion_public / "jobs" / item_id
        if job_public_dir.exists():
            shutil.rmtree(job_public_dir)
        prepared_media_dir = job_public_dir / "media"
        prepared_media = prepare_product_media(
            product,
            media_root,
            prepared_media_dir,
            clip_target_sec=9.5,
            max_review_sources=None,
        )

        prod_out_dir = out_dir / item_id
        prod_out_dir.mkdir(parents=True, exist_ok=True)

        voice_pack = _find_voice_pack(work_dir, item_id, voice_pack_dir)
        if voice_pack:
            print(f"[pipeline] Using pre-generated voice pack for {item_id} from {voice_pack[0]}")

        style_outputs: list[dict[str, Any]] = []
        for s_idx, style_obj in enumerate(enhanced["styles"]):
            style_id = style_obj["styleId"]
            if style_filter != "all" and style_id != style_filter:
                continue
            basename = style_obj["outputBasename"]

            # 3. Voiceover + aligned word timestamps (from Colab voice pack or local/Kaggle TTS)
            if voice_pack and style_id in voice_pack[1].get("styles", {}):
                pack_root, pack_json = voice_pack
                st_voice = pack_json["styles"][style_id]
                vo_filename = st_voice["voFilename"]
                src_vo = pack_root / vo_filename
                if not src_vo.is_file():
                    raise FileNotFoundError(f"Pre-generated VO missing: {src_vo}")
                _prepare_boosted_vo(src_vo, job_public_dir / vo_filename)
                vo_public_rel = f"jobs/{item_id}/{vo_filename}"
                vo_res = {
                    "durationSec": st_voice["durationSec"],
                    "durationInFrames": st_voice["durationInFrames"],
                    "segments": st_voice["segments"],
                    "words": st_voice["words"],
                    "backend": pack_json.get("backend", "f5_tts_indo_v2"),
                }
            else:
                vo_work = tmp_root / "tts_tmp" / item_id / style_id
                vo_wav = job_public_dir / f"vo_{style_id}.wav"
                vo_res = get_tts().generate_style_voiceover(style_obj, vo_work, vo_wav, fps=fps)
                vo_public_rel = f"jobs/{item_id}/vo_{style_id}.wav"

            # 4. Map segments to style-partitioned clips/photos + <=3s photo sub-cuts + layoutMode & backdropVariant
            layout_mode, backdrop_variant = _resolve_layout_and_backdrop(
                item_id, style_id, s_idx, style_obj
            )
            style_pools = _build_style_media_pools(prepared_media, s_idx)
            sfx_map_for_style = SFX_BY_STYLE_AND_ROLE.get(style_id, {})
            orig_segs = style_obj.get("narrationSegments", [])
            remotion_segments: list[dict[str, Any]] = []
            used_rel_paths: set[str] = set()
            last_rel_path: str | None = None
            total_prod_videos = len(prepared_media.get("reviewVideos", [])) + len(
                prepared_media.get("productVideos", [])
            )
            has_any_video = bool(
                style_pools["review_primary"]
                or style_pools["prod_primary"]
                or style_pools["review_overflow"]
                or style_pools["prod_overflow"]
            )
            for seg_idx, seg in enumerate(vo_res["segments"]):
                hint = orig_segs[seg_idx].get("mediaHint") if seg_idx < len(orig_segs) else None
                effective_pref = seg["preferredMedia"]
                if seg_idx == 0 and has_any_video:
                    # Always prefer real video footage over catalog photos on Frame 0 (avoids store logos)
                    if effective_pref == "photo":
                        effective_pref = "review"
                    if hint and not str(hint).lower().endswith((".mp4", ".mov", ".webm", ".mkv")):
                        hint = None
                timeline = _build_segment_media_timeline(
                    style_pools=style_pools,
                    preferred=effective_pref,
                    seg_dur_frames=int(seg["durationFrames"]),
                    fps=fps,
                    item_id=item_id,
                    used_rel_paths=used_rel_paths,
                    seg_idx=seg_idx,
                    style_idx=s_idx,
                    last_rel_path=last_rel_path,
                    media_hint=hint,
                )
                if (
                    seg_idx == 0
                    and timeline
                    and timeline[0].get("mediaType") == "video"
                    and "/media/" in str(timeline[0].get("mediaSrc", ""))
                ):
                    vid_rel = str(timeline[0]["mediaSrc"]).split("/media/", 1)[1]
                    vid_path = prepared_media_dir / vid_rel
                    cover_name = f"cover_{style_id}.jpg"
                    cover_path = prepared_media_dir / cover_name
                    rank_idx = s_idx if total_prod_videos < 3 else 0
                    dims = extract_best_cover_frame(vid_path, cover_path, rank_index=rank_idx)
                    if dims is not None:
                        cw, ch = dims
                        seg_dur = int(seg["durationFrames"])
                        cover_frames = min(38, max(24, seg_dur // 3))
                        cover_slice = {
                            "mediaType": "image",
                            "mediaSrc": f"jobs/{item_id}/media/{cover_name}",
                            "mediaWidth": cw,
                            "mediaHeight": ch,
                            "durationFrames": cover_frames if seg_dur >= cover_frames + 18 else seg_dur,
                        }
                        if seg_dur >= cover_frames + 18:
                            timeline[0]["durationFrames"] = max(1, seg_dur - cover_frames)
                            timeline = [cover_slice] + timeline
                        else:
                            timeline = [cover_slice]
                last_src = timeline[-1].get("mediaSrc", "") if timeline else ""
                if "/media/" in last_src:
                    last_rel_path = last_src.split("/media/", 1)[1]
                first_slice = timeline[0]
                seg_payload: dict[str, Any] = {
                    "id": seg["id"],
                    "role": seg["role"],
                    "startFrame": seg["startFrame"],
                    "durationFrames": seg["durationFrames"],
                    "onScreenTitle": seg["onScreenTitle"],
                    "bulletPoints": seg["bulletPoints"],
                    "mediaType": first_slice["mediaType"],
                    "mediaSrc": first_slice["mediaSrc"],
                    "mediaWidth": first_slice.get("mediaWidth", 0),
                    "mediaHeight": first_slice.get("mediaHeight", 0),
                    "mediaTimeline": timeline,
                    "sfxName": sfx_map_for_style.get(seg["role"], ""),
                }
                remotion_segments.append(seg_payload)

            bgm_src, bgm_vol = BGM_BY_STYLE.get(style_id, ("assets/bgm/bgm_gaya1_lofi.mp3", 0.12))
            props_payload = {
                "itemId": item_id,
                "styleId": style_id,
                "layoutMode": layout_mode,
                "backdropVariant": backdrop_variant,
                "productTitle": product.get("title", ""),
                "shortTitle": product.get("shortTitle", ""),
                "priceLabel": style_obj["priceLabel"],
                "socialProofLabel": style_obj["socialProofLabel"],
                "hookBadge": style_obj["hookBadge"],
                "ctaButtonLabel": style_obj["ctaButtonLabel"],
                "fps": fps,
                "durationInFrames": vo_res["durationInFrames"],
                "audio": {
                    "voSrc": vo_public_rel,
                    "bgmSrc": bgm_src,
                    "bgmVolume": bgm_vol,
                    "sfxMap": {
                        "whoosh": "assets/sfx/whoosh.wav",
                        "pop": "assets/sfx/pop.wav",
                        "chime": "assets/sfx/chime.wav",
                        "ding": "assets/sfx/ding.wav",
                    },
                },
                "segments": remotion_segments,
                "words": vo_res["words"],
            }
            print(
                f"  -> {style_id}: layout={layout_mode}, backdrop=#{backdrop_variant}, "
                f"segments={len(remotion_segments)}, dur={vo_res['durationSec']}s"
            )

            props_path = jobs_meta_dir / f"{basename}.props.json"
            props_path.write_text(json.dumps(props_payload, indent=2, ensure_ascii=False), encoding="utf-8")

            # Write ready-to-upload description .txt
            desc_txt_path = prod_out_dir / f"{basename}.txt"
            desc_txt_path.write_text(format_description_txt(product, style_obj), encoding="utf-8")

            # Write ShopeeBatchUploader sidecar .json beside the .mp4
            merged_product_meta = dict(enhanced)
            for k, v in product.items():
                if v not in (None, ""):
                    merged_product_meta[k] = v
            json_out_path = prod_out_dir / f"{basename}.json"
            sidecar_payload = build_video_sidecar(
                merged_product_meta, style_obj, video_file=f"{basename}.mp4"
            )
            write_video_sidecar(json_out_path, sidecar_payload)

            mp4_out_path = prod_out_dir / f"{basename}.mp4"
            render_tasks.append(
                {
                    "itemId": item_id,
                    "styleId": style_id,
                    "compositionId": style_obj["compositionId"],
                    "basename": basename,
                    "propsPath": props_path,
                    "propsData": props_payload,
                    "mp4Out": mp4_out_path,
                    "txtOut": desc_txt_path,
                    "jsonOut": json_out_path,
                    "durationSec": vo_res["durationSec"],
                    "ttsBackend": vo_res["backend"],
                }
            )
            style_outputs.append(
                {
                    "styleId": style_id,
                    "layoutMode": layout_mode,
                    "backdropVariant": backdrop_variant,
                    "basename": basename,
                    "mp4File": f"{item_id}/{basename}.mp4",
                    "txtFile": f"{item_id}/{basename}.txt",
                    "jsonFile": f"{item_id}/{basename}.json",
                    "durationSec": vo_res["durationSec"],
                    "ttsBackend": vo_res["backend"],
                }
            )
            csv_rows.append(
                {
                    "itemId": item_id,
                    "category": product.get("category", ""),
                    "folderName": product.get("folderName", ""),
                    "styleId": style_id,
                    "videoFile": f"{basename}.mp4",
                    "descriptionFile": f"{basename}.txt",
                    "title": style_obj["description"]["title"],
                    "caption": style_obj["description"]["fullText"],
                    "hashtags": style_obj["description"]["hashtags"],
                }
            )

        product_reports.append(
            {
                "itemId": item_id,
                "category": product.get("category", ""),
                "folderName": product.get("folderName", ""),
                "scriptSource": enhanced.get("generatedBy", "unknown"),
                "outputs": style_outputs,
            }
        )

    # 5. Bundle Remotion project ONCE after public/ has all prepared jobs & assets
    bundle_dir = remotion_dir / "build"
    if bundle_dir.exists():
        shutil.rmtree(bundle_dir)
    print("\n[bundle] Bundling Remotion project once for batch...")
    bundle_res = _run_cmd(
        ["npx", "remotion", "bundle", "src/index.ts", "--out-dir", str(bundle_dir)],
        cwd=remotion_dir,
    )
    if bundle_res.returncode != 0:
        raise RuntimeError(f"Remotion bundle failed:\n{bundle_res.stdout}\n{bundle_res.stderr}")

    # 6. Render either full videos or local preview stills
    preview_images: list[str] = []
    if local_preview:
        for task in render_tasks:
            stills = _render_preview_stills(
                remotion_dir=remotion_dir,
                bundle_dir=bundle_dir,
                comp_id=task["compositionId"],
                props_path=task["propsPath"],
                props_data=task["propsData"],
                out_prefix=out_dir / "previews" / task["basename"],
            )
            preview_images.extend(stills)
        if sample_video_only and render_tasks:
            first_task = render_tasks[0]
            _render_remotion_video(
                remotion_dir=remotion_dir,
                bundle_dir=bundle_dir,
                comp_id=first_task["compositionId"],
                out_mp4=first_task["mp4Out"],
                props_path=first_task["propsPath"],
                concurrency=min(2, concurrency),
            )
    else:
        for task in render_tasks:
            _render_remotion_video(
                remotion_dir=remotion_dir,
                bundle_dir=bundle_dir,
                comp_id=task["compositionId"],
                out_mp4=task["mp4Out"],
                props_path=task["propsPath"],
                concurrency=concurrency,
            )

    # 7. Write descriptions_summary.csv and batch_report.json (or per-product/style filenames when matrix-rendering)
    suffix_parts = []
    if product_filter:
        suffix_parts.append(str(product_filter))
    if style_filter != "all":
        suffix_parts.append(style_filter)
    file_suffix = ("_" + "_".join(suffix_parts)) if suffix_parts else ""
    csv_filename = f"descriptions_summary{file_suffix}.csv"
    report_filename = f"batch_report{file_suffix}.json"

    csv_path = out_dir / csv_filename
    if csv_rows:
        with csv_path.open("w", newline="", encoding="utf-8-sig") as f:
            writer = csv.DictWriter(f, fieldnames=list(csv_rows[0].keys()))
            writer.writeheader()
            writer.writerows(csv_rows)

    report = {
        "mode": "local_preview" if local_preview else "production_render",
        "styleFilter": style_filter,
        "totalProducts": len(product_reports),
        "totalVideosPlanned": len(render_tasks),
        "previewImages": preview_images,
        "csvSummary": csv_filename,
        "products": product_reports,
    }
    (out_dir / report_filename).write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"\n[pipeline] Completed! Report written to {out_dir / report_filename}")
    return report


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(line_buffering=True)
    parser = argparse.ArgumentParser(description="Run Affiliate Video Automation render pipeline.")
    parser.add_argument("--work-dir", type=Path, required=True, help="Directory with batch_manifest.json, products/, scripts_enhanced/")
    parser.add_argument("--out-dir", type=Path, required=True, help="Output directory for mp4, txt, csv, report")
    parser.add_argument("--models-dir", type=Path, default=None, help="Cache dir for TTS/Whisper models")
    parser.add_argument("--remotion-dir", type=Path, default=None, help="Override path to remotion/ project")
    parser.add_argument("--assets-dir", type=Path, default=None, help="Override path to assets/ folder")
    parser.add_argument("--voice-pack-dir", type=Path, default=None, help="Override path to pre-generated voice pack(s)")
    parser.add_argument("--style", type=str, default="all", choices=["all", "gaya1_pov", "gaya2_racun", "gaya3_listicle"], help="Render all styles or a single style")
    parser.add_argument("--product", type=str, default=None, help="Optional single itemId filter for matrix parallel render")
    parser.add_argument("--local-preview", action="store_true", help="Render still previews locally")
    parser.add_argument("--sample-video", action="store_true", help="In local-preview mode, also render 1 full sample video")
    parser.add_argument("--tts-engine", type=str, default=None, help="Override TTS engine (auto|piper|mms|preview_stub)")
    parser.add_argument("--concurrency", type=int, default=4, help="Remotion render concurrency")
    args = parser.parse_args()

    models_dir = args.models_dir or (args.work_dir / "models")
    run_pipeline(
        work_dir=args.work_dir,
        out_dir=args.out_dir,
        models_dir=models_dir,
        local_preview=args.local_preview,
        tts_engine_override=args.tts_engine,
        concurrency=args.concurrency,
        sample_video_only=args.sample_video,
        style_filter=args.style,
        product_filter=args.product,
        voice_pack_dir=args.voice_pack_dir,
        remotion_dir_override=args.remotion_dir,
        assets_dir_override=args.assets_dir,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
