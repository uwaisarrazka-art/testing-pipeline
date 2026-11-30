"""CLI tool to scan products, pack Kaggle batch payloads, push/monitor Kaggle GPU kernels, and sync rendered outputs."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import zipfile
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.scan_and_prepare import (
    build_batch_manifest,
    load_config,
    load_registry,
    now_iso,
    print_status_table,
    probe_video_ffprobe,
    save_registry,
    scan_downloads,
)
from scripts.script_schema import format_manual_upload_txt
from scripts.shopee_manifest import (
    index_product_infos,
    resolve_video_metadata,
    sync_shopee_manifests,
    write_video_sidecar,
)

MIN_RENDERED_MP4_BYTES = 150 * 1024


def _run_kaggle(args: list[str], capture: bool = True) -> subprocess.CompletedProcess[str]:
    cmd = ["kaggle", *args]
    return subprocess.run(cmd, capture_output=capture, text=True, check=False)


def _check_kaggle_auth() -> None:
    kaggle_dir = Path.home() / ".kaggle"
    has_token = (kaggle_dir / "access_token").is_file() or (kaggle_dir / "kaggle.json").is_file()
    has_env = bool(os.environ.get("KAGGLE_USERNAME") and os.environ.get("KAGGLE_KEY")) or bool(
        os.environ.get("KAGGLE_API_TOKEN")
    )
    if not (has_token or has_env):
        raise RuntimeError(
            "Kaggle credentials not found. Place kaggle.json or access_token inside "
            f"{kaggle_dir} (from Kaggle Settings -> API -> Create New Token)."
        )


def cmd_scan(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    res = scan_downloads(
        cfg,
        probe_videos=not args.no_probe,
        target_product_id=args.product,
    )
    if args.json:
        print(json.dumps(res, indent=2, ensure_ascii=False))
    else:
        print_status_table(res, show_all=True)
    return 0


def cmd_pack(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    force_set = set(args.force or [])
    res = scan_downloads(
        cfg,
        probe_videos=True,
        force_ids=force_set,
        target_product_id=args.product,
    )
    limit = args.limit if args.limit is not None else int(cfg["kaggle"].get("defaultBatchSize", 1))
    max_batch = int(cfg["kaggle"].get("maxProductsPerBatch", 5))
    limit = min(limit, max_batch)

    staging_root = Path(cfg["stagingDir"])
    manifest_path = staging_root / "batch_manifest.json"
    manifest = build_batch_manifest(res, limit=limit, output_manifest_path=manifest_path)

    if manifest["selectedCount"] == 0:
        print("[pack] No eligible pending products found. Nothing packaged.")
        print_status_table(res, show_all=True)
        return 0

    dataset_dir = staging_root / "kaggle_dataset"
    kernel_dir = staging_root / "kaggle_kernel"
    if dataset_dir.exists():
        shutil.rmtree(dataset_dir)
    if kernel_dir.exists():
        shutil.rmtree(kernel_dir)
    dataset_dir.mkdir(parents=True, exist_ok=True)
    kernel_dir.mkdir(parents=True, exist_ok=True)

    payload_zip = dataset_dir / "batch_payload.zip"
    print(f"[pack] Building {payload_zip} for {manifest['selectedCount']} product(s)...")

    with zipfile.ZipFile(payload_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        zf.write(manifest_path, "batch_manifest.json")
        zf.write(PROJECT_ROOT / "config.json", "config.json")

        # Scripts & Kaggle runner python files
        for rel_file in [
            "scripts/__init__.py",
            "scripts/script_schema.py",
            "scripts/tts_normalizer.py",
            "scripts/shopee_manifest.py",
            "kaggle/__init__.py",
            "kaggle/ffmpeg_prep.py",
            "kaggle/llm_fallback.py",
            "kaggle/tts_engine.py",
            "kaggle/pipeline_runner.py",
        ]:
            src = PROJECT_ROOT / rel_file
            if src.is_file():
                zf.write(src, rel_file)

        # Assets (bgm, sfx, optional voices)
        assets_dir = Path(cfg["assetsDir"])
        if assets_dir.is_dir():
            for f in assets_dir.rglob("*"):
                if f.is_file():
                    zf.write(f, f"assets/{f.relative_to(assets_dir).as_posix()}")

        # Remotion source (exclude node_modules, build, public/jobs)
        remotion_dir = PROJECT_ROOT / "remotion"
        for f in remotion_dir.rglob("*"):
            if not f.is_file():
                continue
            rel = f.relative_to(remotion_dir).as_posix()
            if (
                rel.startswith("node_modules/")
                or rel.startswith("build/")
                or rel.startswith("public/jobs/")
                or rel.startswith("public/assets/")
            ):
                continue
            zf.write(f, f"remotion/{rel}")

        # Selected products' media + enhanced scripts
        for prod in manifest["products"]:
            item_id = prod["itemId"]
            src_dir = Path(prod["sourceDir"])
            media = prod["media"]
            for m in media["photos"] + media["productVideos"] + media["reviewVideos"]:
                m_path = src_dir / m["relPath"]
                if m_path.is_file():
                    zf.write(m_path, f"products/{item_id}/media/{m['relPath']}")

            if prod.get("enhancedScriptsPath"):
                s_path = Path(prod["enhancedScriptsPath"])
                if s_path.is_file():
                    zf.write(s_path, f"scripts_enhanced/{item_id}_scripts_enhanced.json")
            else:
                print(
                    f"[pack] Note: {item_id} has no local scripts_enhanced.json; Kaggle Qwen2.5-7B fallback will generate it."
                )

    username = cfg["kaggle"]["username"]
    dataset_slug = cfg["kaggle"]["datasetSlug"]
    kernel_slug = cfg["kaggle"]["kernelSlug"]

    (dataset_dir / "dataset-metadata.json").write_text(
        json.dumps(
            {
                "title": "Affiliate Video Batch",
                "id": f"{username}/{dataset_slug}",
                "licenses": [{"name": "CC0-1.0"}],
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    enable_gpu = bool(cfg["kaggle"].get("enableGpu", False))
    if getattr(args, "gpu", False):
        enable_gpu = True
    elif getattr(args, "cpu", False):
        enable_gpu = False

    (kernel_dir / "kernel-metadata.json").write_text(
        json.dumps(
            {
                "id": f"{username}/{kernel_slug}",
                "title": "Affiliate Video Renderer",
                "code_file": "render_affiliate_videos.ipynb",
                "language": "python",
                "kernel_type": "notebook",
                "is_private": "true",
                "enable_gpu": "true" if enable_gpu else "false",
                "enable_tpu": "false",
                "enable_internet": "true",
                "dataset_sources": [f"{username}/{dataset_slug}"],
                "competition_sources": [],
                "kernel_sources": [],
                "model_sources": [],
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    shutil.copyfile(
        PROJECT_ROOT / "kaggle" / "render_affiliate_videos.ipynb",
        kernel_dir / "render_affiliate_videos.ipynb",
    )

    zip_mb = payload_zip.stat().st_size / (1024 * 1024)
    print(f"[pack] Ready! Payload size: {zip_mb:.2f} MB")
    print(f"[pack] Dataset dir : {dataset_dir}")
    print(f"[pack] Kernel dir  : {kernel_dir}")
    return 0


def cmd_push(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    _check_kaggle_auth()
    staging_root = Path(cfg["stagingDir"])
    dataset_dir = staging_root / "kaggle_dataset"
    kernel_dir = staging_root / "kaggle_kernel"
    if not (dataset_dir / "batch_payload.zip").is_file():
        raise FileNotFoundError("Dataset payload missing. Run 'pack' first.")

    username = cfg["kaggle"]["username"]
    dataset_slug = cfg["kaggle"]["datasetSlug"]
    dataset_ref = f"{username}/{dataset_slug}"

    if not getattr(args, "kernel_only", False):
        # Check if dataset already exists (check both status output and --mine list because Kaggle CLI may exit 0 on errors)
        check = _run_kaggle(["datasets", "status", dataset_ref])
        check_out = (check.stdout + check.stderr).strip().lower()
        exists = (check.returncode == 0 and "ready" in check_out)
        if not exists:
            mine = _run_kaggle(["datasets", "list", "--mine", "--search", dataset_slug, "-v"])
            exists = dataset_ref.lower() in (mine.stdout + mine.stderr).lower()

        if exists:
            print(f"[push] Updating existing Kaggle dataset {dataset_ref}...")
            up = _run_kaggle(
                ["datasets", "version", "-p", str(dataset_dir), "-m", f"Batch update {now_iso()}", "-q"]
            )
        else:
            print(f"[push] Creating private Kaggle dataset {dataset_ref}...")
            up = _run_kaggle(["datasets", "create", "-p", str(dataset_dir), "-q"])

        up_out = (up.stdout + "\n" + up.stderr).strip()
        print(up_out)
        if up.returncode != 0 or "creation error" in up_out.lower() or "version error" in up_out.lower():
            raise RuntimeError(f"Kaggle dataset upload failed:\n{up_out}")

        # Wait for dataset status == ready before pushing kernel
        print(f"[push] Waiting for dataset {dataset_ref} to process new version...")
        time.sleep(8)
        ready = False
        for attempt in range(36):  # up to 180s
            st = _run_kaggle(["datasets", "status", dataset_ref])
            out_txt = (st.stdout + st.stderr).strip().lower()
            if "ready" in out_txt:
                ready = True
                print(f"[push] Dataset ready! ({attempt * 5}s)")
                break
            if "error" in out_txt or "failed" in out_txt:
                raise RuntimeError(f"Dataset processing failed: {st.stdout} {st.stderr}")
            time.sleep(5)

        if not ready:
            raise TimeoutError(f"Timed out waiting for dataset {dataset_ref} to become ready.")

    print("[push] Pushing Kaggle notebook kernel...")
    kres = _run_kaggle(["kernels", "push", "-p", str(kernel_dir)])
    print(kres.stdout.strip())
    if kres.returncode != 0:
        raise RuntimeError(f"Kaggle kernel push failed:\n{kres.stdout}\n{kres.stderr}")
    return 0


def cmd_status(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    _check_kaggle_auth()
    kernel_ref = f"{cfg['kaggle']['username']}/{cfg['kaggle']['kernelSlug']}"
    res = _run_kaggle(["kernels", "status", kernel_ref])
    print(res.stdout.strip())
    if res.stderr.strip():
        print(res.stderr.strip(), file=sys.stderr)
    return res.returncode


def _ingest_output_dir(cfg: dict[str, Any], extracted_root: Path, *, auto_distribute: bool = False) -> int:
    # Locate batch_report.json either directly or under output/
    report_candidates = list(extracted_root.rglob("batch_report.json"))
    if not report_candidates:
        raise FileNotFoundError(
            f"batch_report.json not found in {extracted_root}. Kernel may have failed — inspect downloaded logs."
        )
    report_path = report_candidates[0]
    output_base = report_path.parent
    report = json.loads(report_path.read_text(encoding="utf-8"))

    output_root = Path(cfg["outputDir"])
    state_root = Path(cfg["stateDir"])
    source_dl_dir = Path(cfg["sourceDownloadsDir"]) if cfg.get("sourceDownloadsDir") else None
    product_infos_by_id = index_product_infos(source_dl_dir)
    reg_path = state_root / "processed_registry.json"
    registry = load_registry(reg_path)
    reg_products = registry.setdefault("products", {})

    csv_src = output_base / "descriptions_summary.csv"
    if csv_src.is_file():
        output_root.mkdir(parents=True, exist_ok=True)
        shutil.copy2(csv_src, output_root / "descriptions_summary_latest.csv")

    all_verified = True
    for prod in report.get("products", []):
        item_id = str(prod["itemId"])
        category = prod.get("category") or "Uncategorized"
        folder_name = prod.get("folderName") or item_id
        dest_dir = output_root / category / folder_name
        dest_dir.mkdir(parents=True, exist_ok=True)

        if csv_src.is_file():
            shutil.copy2(csv_src, dest_dir / "descriptions_summary.csv")

        script_file = state_root / "scripts" / f"{item_id}_scripts_enhanced.json"
        script_data: dict[str, Any] | None = None
        if script_file.is_file():
            script_data = json.loads(script_file.read_text(encoding="utf-8"))

        saved_mp4s: list[str] = []
        for out_item in prod.get("outputs", []):
            mp4_src = output_base / out_item["mp4File"]
            txt_src = output_base / out_item["txtFile"]
            json_rel = out_item.get("jsonFile") or str(Path(out_item["mp4File"]).with_suffix(".json")).replace("\\", "/")
            json_src = output_base / json_rel

            if not mp4_src.is_file():
                raise FileNotFoundError(f"Missing rendered MP4: {mp4_src}")
            if mp4_src.stat().st_size < MIN_RENDERED_MP4_BYTES:
                raise RuntimeError(f"Rendered MP4 suspiciously small: {mp4_src}")

            probe = probe_video_ffprobe(mp4_src)
            if probe["width"] != 1080 or probe["height"] != 1920 or not probe["hasAudio"] or probe["durationSec"] < 5.0:
                raise RuntimeError(f"MP4 failed verification ({mp4_src.name}): {probe}")

            mp4_dst = dest_dir / mp4_src.name
            shutil.copy2(mp4_src, mp4_dst)
            saved_mp4s.append(mp4_dst.name)

            if txt_src.is_file():
                shutil.copy2(txt_src, dest_dir / txt_src.name)

            json_dst = dest_dir / f"{mp4_src.stem}.json"
            if json_src.is_file():
                shutil.copy2(json_src, json_dst)
            else:
                synthesized = resolve_video_metadata(
                    mp4_path=mp4_dst,
                    output_root=output_root,
                    state_dir=state_root,
                    product_infos_by_id=product_infos_by_id,
                )
                if not synthesized.get("category"):
                    synthesized["category"] = category
                write_video_sidecar(json_dst, synthesized)

            print(
                f"[verified] {mp4_dst.name} -> {probe['width']}x{probe['height']} "
                f"{probe['fps']}fps {probe['durationSec']}s audio={probe['hasAudio']}"
            )

        if len(saved_mp4s) == 3:
            # Generate consolidated UPLOAD_MANUAL.txt (product link + all 3 captions) inside product subfolder
            if script_data is not None:
                manual_txt = format_manual_upload_txt(script_data, saved_mp4s=saved_mp4s)
                (dest_dir / "UPLOAD_MANUAL.txt").write_text(manual_txt, encoding="utf-8")

            reg_products[item_id] = {
                "category": category,
                "folderName": folder_name,
                "status": "rendered",
                "outputs": saved_mp4s,
                "manualUploadTxt": str(dest_dir / "UPLOAD_MANUAL.txt"),
                "outputDir": str(dest_dir),
                "scriptSource": prod.get("scriptSource", "unknown"),
                "renderedAt": now_iso(),
            }
        else:
            all_verified = False

    save_registry(reg_path, registry)
    manifest_summary = sync_shopee_manifests(
        output_root=output_root,
        state_dir=state_root,
        source_downloads_dir=source_dl_dir,
    )
    print(
        f"[manifest] Updated {manifest_summary['masterPath']} "
        f"({manifest_summary['totalRows']} total video(s), categories={len(manifest_summary['categoryManifests'])})"
    )
    if all_verified:
        print(f"\n[pull] Synced and verified {len(report.get('products', []))} product(s) -> {output_root}")
        if auto_distribute and cfg.get("accounts"):
            from scripts.distribute_accounts import distribute_output_to_accounts

            dist_res = distribute_output_to_accounts(cfg, mode="move")
            print(
                f"[distribute] Moved {dist_res['newlyDistributedCount']} product(s) into "
                f"{dist_res['accountsDir']} ({', '.join(cfg.get('accounts', []))})"
            )
    return 0 if all_verified else 1


def cmd_pull(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    _check_kaggle_auth()
    staging_out = Path(cfg["stagingDir"]) / "kaggle_output"
    if staging_out.exists():
        shutil.rmtree(staging_out)
    staging_out.mkdir(parents=True, exist_ok=True)

    kernel_ref = f"{cfg['kaggle']['username']}/{cfg['kaggle']['kernelSlug']}"
    print(f"[pull] Downloading outputs from {kernel_ref} -> {staging_out}...")
    res = _run_kaggle(["kernels", "output", kernel_ref, "-p", str(staging_out)])
    print(res.stdout.strip())
    if res.returncode != 0:
        raise RuntimeError(f"kaggle kernels output failed:\n{res.stdout}\n{res.stderr}")

    return _ingest_output_dir(cfg, staging_out, auto_distribute=not getattr(args, "no_distribute", False))


def cmd_import_zip(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    zip_path = Path(args.zip_path)
    if not zip_path.is_file():
        raise FileNotFoundError(f"Zip file not found: {zip_path}")
    staging_out = Path(cfg["stagingDir"]) / "kaggle_output"
    if staging_out.exists():
        shutil.rmtree(staging_out)
    staging_out.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(staging_out)
    return _ingest_output_dir(cfg, staging_out, auto_distribute=not getattr(args, "no_distribute", False))


def main() -> int:
    parser = argparse.ArgumentParser(description="Affiliate Video Automation Kaggle CLI runner.")
    parser.add_argument("--config", type=Path, default=None, help="Path to config.json")
    sub = parser.add_subparsers(dest="command", required=True)

    p_scan = sub.add_parser("scan", help="Scan downloads and show anti-duplicate status")
    p_scan.add_argument("--all-status", action="store_true", help="Show all products")
    p_scan.add_argument("--no-probe", action="store_true", help="Skip ffprobe")
    p_scan.add_argument("--product", type=str, default=None, help="Filter by itemId")
    p_scan.add_argument("--json", action="store_true", help="Output JSON")

    p_pack = sub.add_parser("pack", help="Package pending product(s) + code into Kaggle batch dataset")
    p_pack.add_argument("--limit", type=int, default=None, help="Products per batch (default from config.json = 1)")
    p_pack.add_argument("--product", type=str, default=None, help="Target specific itemId")
    p_pack.add_argument("--force", action="append", default=[], help="Force re-render for itemId")
    p_pack.add_argument("--gpu", action="store_true", help="Enable Kaggle GPU for kernel")
    p_pack.add_argument("--cpu", action="store_true", help="Use Kaggle CPU for kernel")

    p_push = sub.add_parser("push", help="Upload dataset and push/run Kaggle kernel")
    p_push.add_argument("--kernel-only", action="store_true", help="Push kernel only without re-uploading dataset")
    sub.add_parser("status", help="Check Kaggle kernel status")
    p_pull = sub.add_parser("pull", help="Download outputs from Kaggle, verify MP4s, update anti-duplicate registry")
    p_pull.add_argument("--no-distribute", action="store_true", help="Keep outputs in output/ instead of moving to output_accounts/")

    p_imp = sub.add_parser("import-zip", help="Import manually downloaded Kaggle output zip")
    p_imp.add_argument("zip_path", type=str, help="Path to downloaded Kaggle zip")
    p_imp.add_argument("--no-distribute", action="store_true", help="Keep outputs in output/ instead of moving to output_accounts/")

    args = parser.parse_args()
    cfg = load_config(args.config)

    if args.command == "scan":
        return cmd_scan(cfg, args)
    if args.command == "pack":
        return cmd_pack(cfg, args)
    if args.command == "push":
        return cmd_push(cfg, args)
    if args.command == "status":
        return cmd_status(cfg, args)
    if args.command == "pull":
        return cmd_pull(cfg, args)
    if args.command == "import-zip":
        return cmd_import_zip(cfg, args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
