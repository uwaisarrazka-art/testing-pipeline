"""Stage a render job for GitHub Actions parallel runners and ingest downloaded bundle into output/."""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import zipfile
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from kaggle.ffmpeg_prep import (
    select_best_review_videos,
    select_quality_photos,
    select_quality_product_videos,
)
from scripts.kaggle_runner import _ingest_output_dir
from scripts.merge_gh_outputs import merge_outputs
from scripts.scan_and_prepare import build_batch_manifest, load_config, scan_downloads
from scripts.voice_pack_manager import validate_voice_pack_dir


def _dir_size_mb(path: Path) -> float:
    total = sum(f.stat().st_size for f in path.rglob("*") if f.is_file())
    return total / (1024 * 1024)


def cmd_stage(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    force_set = set(args.force or [])
    scan_res = scan_downloads(
        cfg,
        probe_videos=True,
        force_ids=force_set,
        target_product_id=args.product,
    )
    effective_limit = 999 if getattr(args, "all", False) else args.limit
    raw_excludes = getattr(args, "exclude", None) or []
    exclude_set = {
        part.strip()
        for raw in raw_excludes
        for part in str(raw).split(",")
        if part.strip()
    }
    if exclude_set:
        skipped_excluded: list[str] = []
        for p in scan_res.get("products", []):
            if p.get("eligible") and str(p["itemId"]) in exclude_set:
                p["eligible"] = False
                skipped_excluded.append(str(p["itemId"]))
        if skipped_excluded:
            print(f"[stage] --exclude: skipped {len(skipped_excluded)} excluded product(s): {', '.join(skipped_excluded)}")

    if getattr(args, "voiced_only", False) or getattr(args, "require_video", False):
        voices_dir = Path(cfg["stateDir"]) / "voices"
        skipped_unvoiced = 0
        skipped_photo_only = 0
        for p in scan_res.get("products", []):
            if not p.get("eligible"):
                continue
            iid = str(p["itemId"])
            if getattr(args, "voiced_only", False):
                if not (voices_dir / iid / "voice_timings.json").is_file():
                    p["eligible"] = False
                    skipped_unvoiced += 1
                    continue
            if getattr(args, "require_video", False):
                media_block = p.get("media", {})
                vid_cnt = len(media_block.get("reviewVideos", [])) + len(media_block.get("productVideos", []))
                if vid_cnt == 0:
                    p["eligible"] = False
                    skipped_photo_only += 1
        if skipped_unvoiced:
            print(f"[stage] --voiced-only: skipped {skipped_unvoiced} product(s) without voice_timings.json.")
        if skipped_photo_only:
            print(f"[stage] --require-video: skipped {skipped_photo_only} photo-only product(s).")

    manifest = build_batch_manifest(scan_res, limit=effective_limit)
    if manifest["selectedCount"] == 0:
        print("[stage] No eligible pending products matched. Use --force <itemId> to re-render an existing product.")
        return 1

    # Validate all selected products before writing gh_job/
    for prod in manifest["products"]:
        item_id = str(prod["itemId"])
        voice_pack_src = Path(cfg["stateDir"]) / "voices" / item_id
        if not (voice_pack_src / "voice_timings.json").is_file():
            raise FileNotFoundError(
                f"Pre-generated Colab voice pack not found for {item_id} at {voice_pack_src}.\n"
                f"Run:\n"
                f"  1) python scripts/voice_pack_manager.py export --all-pending\n"
                f"  2) Run colab/generate_voice_f5tts.ipynb in Google Colab\n"
                f"  3) python scripts/voice_pack_manager.py import <downloaded_voice_pack_batch.zip>"
            )
        validate_voice_pack_dir(voice_pack_src, expected_item_id=item_id)
        script_src = Path(cfg["stateDir"]) / "scripts" / f"{item_id}_scripts_enhanced.json"
        if not script_src.is_file():
            raise FileNotFoundError(f"Enhanced scripts missing: {script_src}")

    gh_job_dir = Path(args.gh_job_dir) if args.gh_job_dir else (PROJECT_ROOT / "gh_job")
    if gh_job_dir.exists():
        shutil.rmtree(gh_job_dir)
    gh_job_dir.mkdir(parents=True, exist_ok=True)

    (gh_job_dir / "batch_manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    shutil.copy2(PROJECT_ROOT / "config.json", gh_job_dir / "config.json")

    scripts_dst = gh_job_dir / "scripts_enhanced"
    scripts_dst.mkdir(parents=True, exist_ok=True)

    staged_ids: list[str] = []
    for prod in manifest["products"]:
        item_id = str(prod["itemId"])
        script_src = Path(cfg["stateDir"]) / "scripts" / f"{item_id}_scripts_enhanced.json"
        shutil.copy2(script_src, scripts_dst / script_src.name)

        voice_pack_src = Path(cfg["stateDir"]) / "voices" / item_id
        vp_dst = gh_job_dir / "voice_packs" / item_id
        shutil.copytree(voice_pack_src, vp_dst)

        media_dst = gh_job_dir / "products" / item_id / "media"
        src_dir = Path(prod["sourceDir"])
        media = prod["media"]
        best_reviews = select_best_review_videos(media["reviewVideos"], src_dir, max_selected=None)
        good_photos = select_quality_photos(media["photos"], src_dir, max_selected=16)
        good_prod_vids = select_quality_product_videos(media["productVideos"], src_dir)
        for m in good_photos + good_prod_vids + best_reviews:
            src_file = src_dir / m["relPath"]
            if src_file.is_file():
                dst_file = media_dst / m["relPath"]
                dst_file.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src_file, dst_file)
        staged_ids.append(item_id)

    print(
        f"[stage] Staged GitHub Actions job for {len(staged_ids)} product(s) "
        f"({', '.join(staged_ids)}) -> {gh_job_dir} ({_dir_size_mb(gh_job_dir):.2f} MB)"
    )
    print('[stage] Next: git add . && git commit -m "Render batch" && git push')
    return 0


def cmd_ingest(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    sources = [Path(s) for s in args.source]
    for src in sources:
        if not src.exists():
            raise FileNotFoundError(f"Bundle path not found: {src}")

    tmp_dir = Path(cfg["stagingDir"]) / "gh_ingest_tmp"
    merged_dir = Path(cfg["stagingDir"]) / "gh_ingest_merged"
    for d in (tmp_dir, merged_dir):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True, exist_ok=True)

    try:
        for src in sources:
            if src.is_file() and src.suffix.lower() == ".zip":
                with zipfile.ZipFile(src, "r") as zf:
                    zf.extractall(tmp_dir)
            elif src.is_dir():
                shutil.copytree(src, tmp_dir, dirs_exist_ok=True)

        if (tmp_dir / "batch_report.json").is_file():
            root = tmp_dir
        elif list(tmp_dir.glob("batch_report_*.json")):
            merge_outputs(tmp_dir, merged_dir)
            root = merged_dir
        else:
            root = tmp_dir

        rc = _ingest_output_dir(cfg, root, auto_distribute=not getattr(args, "no_distribute", False))
        if rc == 0 and not args.keep_gh_job:
            gh_job_dir = Path(args.gh_job_dir) if args.gh_job_dir else (PROJECT_ROOT / "gh_job")
            if gh_job_dir.exists():
                shutil.rmtree(gh_job_dir)
                print(f"[ingest] Cleaned {gh_job_dir}")
        return rc
    finally:
        for d in (tmp_dir, merged_dir):
            if d.exists():
                shutil.rmtree(d, ignore_errors=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Stage and ingest GitHub Actions parallel render jobs.")
    parser.add_argument("--config", type=Path, default=None, help="Path to config.json")
    sub = parser.add_subparsers(dest="command", required=True)

    p_stage = sub.add_parser("stage", help="Stage gh_job/ with product media + Colab voice pack")
    p_stage.add_argument("--product", type=str, default=None, help="Target itemId")
    p_stage.add_argument("--force", action="append", default=[], help="Force re-render for already rendered itemId")
    p_stage.add_argument("--limit", type=int, default=1, help="Number of products (default 1)")
    p_stage.add_argument("--all", action="store_true", help="Stage all eligible pending products")
    p_stage.add_argument("--voiced-only", action="store_true", help="Only include eligible products that already have a voice pack in state/voices/")
    p_stage.add_argument("--require-video", action="store_true", help="Skip photo-only products (require at least 1 review or product video)")
    p_stage.add_argument("--exclude", action="append", default=[], help="Exclude specific itemId(s) without modifying registry (repeatable or comma-separated)")
    p_stage.add_argument("--gh-job-dir", type=Path, default=None, help="Override gh_job directory")

    p_ing = sub.add_parser("ingest", help="Verify and import downloaded affiliate-videos-bundle or per-style render-*.zip files")
    p_ing.add_argument("source", nargs="+", type=str, help="One or more zip/folder paths to ingest")
    p_ing.add_argument("--keep-gh-job", action="store_true", help="Do not delete gh_job/ after ingest")
    p_ing.add_argument("--no-distribute", action="store_true", help="Keep outputs in output/ instead of moving to output_accounts/")
    p_ing.add_argument("--gh-job-dir", type=Path, default=None, help="Override gh_job directory")

    args = parser.parse_args()
    cfg = load_config(args.config)

    if args.command == "stage":
        return cmd_stage(cfg, args)
    if args.command == "ingest":
        return cmd_ingest(cfg, args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
