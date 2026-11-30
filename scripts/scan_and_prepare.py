"""Scan ShopeeAffiliateStudio downloads, probe media, enforce anti-duplicate checks, and emit batch manifest."""

from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.script_schema import (
    STYLE_SPECS,
    build_output_basename,
    clean_short_title,
    load_and_validate_script_file,
)

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
VIDEO_EXTS = {".mp4", ".mov", ".webm", ".mkv"}
MIN_VALID_MP4_BYTES = 100 * 1024


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def load_config(config_path: Path | None = None) -> dict[str, Any]:
    path = config_path or (PROJECT_ROOT / "config.json")
    return json.loads(path.read_text(encoding="utf-8"))


def load_registry(registry_path: Path) -> dict[str, Any]:
    if not registry_path.exists():
        return {"version": 1, "updatedAt": now_iso(), "products": {}}
    return json.loads(registry_path.read_text(encoding="utf-8"))


def save_registry(registry_path: Path, registry: dict[str, Any]) -> None:
    registry["updatedAt"] = now_iso()
    registry_path.parent.mkdir(parents=True, exist_ok=True)
    registry_path.write_text(json.dumps(registry, indent=2, ensure_ascii=False), encoding="utf-8")


def probe_video_ffprobe(video_path: Path) -> dict[str, Any]:
    """Probe basic video stream metadata with ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(video_path),
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=15, check=False)
        if res.returncode != 0:
            return {"durationSec": 0.0, "width": 0, "height": 0, "fps": 0.0, "hasAudio": False}
        data = json.loads(res.stdout or "{}")
        streams = data.get("streams", [])
        v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
        a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
        dur = float(data.get("format", {}).get("duration") or (v_stream or {}).get("duration") or 0.0)
        fps = 0.0
        rate_str = (v_stream or {}).get("r_frame_rate", "0/1")
        if "/" in rate_str:
            num, den = rate_str.split("/", 1)
            if float(den) > 0:
                fps = round(float(num) / float(den), 2)
        return {
            "durationSec": round(dur, 2),
            "width": int((v_stream or {}).get("width") or 0),
            "height": int((v_stream or {}).get("height") or 0),
            "fps": fps,
            "hasAudio": a_stream is not None,
        }
    except Exception:
        return {"durationSec": 0.0, "width": 0, "height": 0, "fps": 0.0, "hasAudio": False}


def compute_product_source_hash(product_dir: Path, info_raw: bytes, media_rel_paths: list[str]) -> str:
    h = hashlib.sha256()
    h.update(info_raw)
    for rel in sorted(media_rel_paths):
        p = product_dir / rel
        stat = p.stat()
        h.update(f"{rel}:{stat.st_size}:{int(stat.st_mtime)}".encode("utf-8"))
    return f"sha256:{h.hexdigest()[:24]}"


def inventory_product_media(product_dir: Path, probe_videos: bool = True) -> dict[str, Any]:
    photos: list[dict[str, Any]] = []
    product_videos: list[dict[str, Any]] = []
    review_videos: list[dict[str, Any]] = []

    produk_dir = product_dir / "produk"
    if produk_dir.is_dir():
        for f in sorted(produk_dir.iterdir(), key=lambda p: p.name.lower()):
            if not f.is_file():
                continue
            ext = f.suffix.lower()
            rel = str(f.relative_to(product_dir)).replace("\\", "/")
            if ext in IMAGE_EXTS:
                photos.append({"relPath": rel, "filename": f.name, "sizeBytes": f.stat().st_size})
            elif ext in VIDEO_EXTS:
                meta = probe_video_ffprobe(f) if probe_videos else {}
                product_videos.append(
                    {"relPath": rel, "filename": f.name, "sizeBytes": f.stat().st_size, **meta}
                )

    review_dir = product_dir / "review_videos"
    if review_dir.is_dir():
        for f in sorted(review_dir.iterdir(), key=lambda p: p.name.lower()):
            if not f.is_file():
                continue
            ext = f.suffix.lower()
            rel = str(f.relative_to(product_dir)).replace("\\", "/")
            if ext in VIDEO_EXTS:
                meta = probe_video_ffprobe(f) if probe_videos else {}
                review_videos.append(
                    {"relPath": rel, "filename": f.name, "sizeBytes": f.stat().st_size, **meta}
                )

    return {
        "photos": photos,
        "productVideos": product_videos,
        "reviewVideos": review_videos,
        "counts": {
            "photos": len(photos),
            "productVideos": len(product_videos),
            "reviewVideos": len(review_videos),
            "total": len(photos) + len(product_videos) + len(review_videos),
        },
    }


def _index_account_mp4s(accounts_root: Path | None) -> set[str]:
    """Return all valid MP4 filenames currently residing in distributed per-account folders."""
    names: set[str] = set()
    if accounts_root is None or not accounts_root.is_dir():
        return names
    for mp4_path in accounts_root.rglob("*.mp4"):
        try:
            if mp4_path.is_file() and mp4_path.stat().st_size >= MIN_VALID_MP4_BYTES:
                names.add(mp4_path.name)
        except OSError:
            continue
    return names


def scan_downloads(
    config: dict[str, Any],
    registry_path: Path | None = None,
    probe_videos: bool = True,
    force_ids: set[str] | None = None,
    target_product_id: str | None = None,
    persist_registry: bool = True,
) -> dict[str, Any]:
    """Scan sourceDownloadsDir, detect physical outputs & registry status, and return structured results."""
    source_root = Path(config["sourceDownloadsDir"])
    output_root = Path(config["outputDir"])
    accounts_root = Path(config["accountsDir"]) if config.get("accountsDir") else None
    state_root = Path(config["stateDir"])
    reg_path = registry_path or (state_root / "processed_registry.json")
    registry = load_registry(reg_path)
    reg_products = registry.setdefault("products", {})
    force_set = force_ids or set()

    if not source_root.is_dir():
        raise FileNotFoundError(f"Source downloads dir not found: {source_root}")

    account_mp4_names = _index_account_mp4s(accounts_root)
    info_files = sorted(source_root.rglob("product_info.json"), key=lambda p: str(p).lower())
    discovered: list[dict[str, Any]] = []
    registry_dirty = False

    for info_file in info_files:
        product_dir = info_file.parent
        rel_parent = product_dir.parent.relative_to(source_root)
        category = str(rel_parent).replace("\\", "/") if str(rel_parent) != "." else "Uncategorized"
        folder_name = product_dir.name

        raw_bytes = info_file.read_bytes()
        info = json.loads(raw_bytes.decode("utf-8"))
        item_id = str(info.get("itemId") or folder_name.split("_", 1)[0]).strip()
        title = str(info.get("title") or folder_name).strip()

        expected_basenames = [
            build_output_basename(item_id, title, spec["fileSuffix"]) for spec in STYLE_SPECS
        ]
        product_output_dir = output_root / category / folder_name
        physical_mp4s = [product_output_dir / f"{bn}.mp4" for bn in expected_basenames]
        physical_complete = all(
            (p.is_file() and p.stat().st_size >= MIN_VALID_MP4_BYTES) or (p.name in account_mp4_names)
            for p in physical_mp4s
        )

        media = inventory_product_media(product_dir, probe_videos=probe_videos)
        all_rels = (
            [m["relPath"] for m in media["photos"]]
            + [m["relPath"] for m in media["productVideos"]]
            + [m["relPath"] for m in media["reviewVideos"]]
        )
        source_hash = compute_product_source_hash(product_dir, raw_bytes, all_rels)

        scripts_enhanced_path = state_root / "scripts" / f"{item_id}_scripts_enhanced.json"
        has_enhanced = False
        enhanced_errors: list[str] = []
        if scripts_enhanced_path.is_file():
            try:
                _, enhanced_errors = load_and_validate_script_file(scripts_enhanced_path)
                has_enhanced = len(enhanced_errors) == 0
            except Exception as exc:
                enhanced_errors = [str(exc)]

        reg_entry = reg_products.get(item_id, {})
        reg_status = reg_entry.get("status")

        # Anti-duplicate and eligibility resolution
        if item_id in force_set:
            if media["counts"]["total"] == 0:
                status = "skipped_no_media"
                eligible = False
            else:
                status = "pending_forced"
                eligible = True
        elif media["counts"]["total"] == 0:
            status = "skipped_no_media"
            eligible = False
            if reg_status != "skipped_no_media" and reg_status != "rendered":
                reg_products[item_id] = {
                    "category": category,
                    "folderName": folder_name,
                    "title": title,
                    "sourceHash": source_hash,
                    "status": "skipped_no_media",
                    "outputs": [],
                    "updatedAt": now_iso(),
                }
                registry_dirty = True
        elif physical_complete:
            status = "rendered"
            eligible = False
            if reg_status != "rendered":
                reg_products[item_id] = {
                    "category": category,
                    "folderName": folder_name,
                    "title": title,
                    "sourceHash": source_hash,
                    "status": "rendered",
                    "outputs": [f"{bn}.mp4" for bn in expected_basenames],
                    "renderedAt": reg_entry.get("renderedAt") or now_iso(),
                }
                registry_dirty = True
        elif reg_status == "rendered":
            status = "rendered"
            eligible = False
        else:
            status = "pending"
            eligible = True

        # Optional filter for specific itemId
        selected_match = (target_product_id is None) or (item_id == str(target_product_id))

        discovered.append(
            {
                "itemId": item_id,
                "shopId": str(info.get("shopId") or "").strip(),
                "category": category,
                "folderName": folder_name,
                "sourceDir": str(product_dir),
                "outputDir": str(product_output_dir),
                "title": title,
                "shortTitle": clean_short_title(title),
                "priceDisplay": info.get("priceDisplay", ""),
                "soldCount": info.get("soldCount", 0),
                "rating": info.get("rating", 0),
                "reviewCount": info.get("reviewCount", 0),
                "productUrl": info.get("productUrl", ""),
                "affiliateUrl": info.get("affiliateUrl", ""),
                "keywordTag": info.get("keywordTag", ""),
                "description": info.get("description", ""),
                "sourceHash": source_hash,
                "expectedBasenames": expected_basenames,
                "media": media,
                "hasEnhancedScripts": has_enhanced,
                "enhancedScriptsPath": str(scripts_enhanced_path) if has_enhanced else None,
                "enhancedErrors": enhanced_errors,
                "status": status,
                "eligible": eligible and selected_match,
            }
        )

    if persist_registry and registry_dirty:
        save_registry(reg_path, registry)

    return {
        "scannedAt": now_iso(),
        "sourceDownloadsDir": str(source_root),
        "totalFolders": len(discovered),
        "countsByStatus": {
            "pending": sum(1 for d in discovered if d["status"] in ("pending", "pending_forced")),
            "rendered": sum(1 for d in discovered if d["status"] == "rendered"),
            "skipped_no_media": sum(1 for d in discovered if d["status"] == "skipped_no_media"),
        },
        "products": discovered,
    }


def build_batch_manifest(
    scan_result: dict[str, Any],
    limit: int = 1,
    output_manifest_path: Path | None = None,
) -> dict[str, Any]:
    eligible = [p for p in scan_result["products"] if p["eligible"]]
    selected = eligible[: max(0, limit)]

    manifest = {
        "version": 1,
        "createdAt": now_iso(),
        "selectedCount": len(selected),
        "totalEligible": len(eligible),
        "products": selected,
    }
    if output_manifest_path is not None:
        output_manifest_path.parent.mkdir(parents=True, exist_ok=True)
        output_manifest_path.write_text(
            json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
        )
    return manifest


def print_status_table(scan_result: dict[str, Any], show_all: bool = True) -> None:
    products = scan_result["products"]
    if not show_all:
        products = [p for p in products if p["status"] != "rendered"]

    print(
        f"\nScanned {scan_result['totalFolders']} folders "
        f"(pending={scan_result['countsByStatus']['pending']}, "
        f"rendered={scan_result['countsByStatus']['rendered']}, "
        f"skipped_no_media={scan_result['countsByStatus']['skipped_no_media']})\n"
    )
    header = f"{'ITEM_ID':<13} {'STATUS':<17} {'MEDIA (P/PV/RV)':<16} {'SCRIPT':<10} {'TITLE'}"
    print(header)
    print("-" * len(header) + "-" * 24)
    for p in products:
        c = p["media"]["counts"]
        media_str = f"{c['photos']}/{c['productVideos']}/{c['reviewVideos']} (tot={c['total']})"
        script_str = "ENHANCED" if p["hasEnhancedScripts"] else "FALLBACK"
        print(
            f"{p['itemId']:<13} {p['status']:<17} {media_str:<16} {script_str:<10} {p['shortTitle']}"
        )
    print()


def main() -> int:
    parser = argparse.ArgumentParser(description="Scan downloads folder and prepare render batch manifest.")
    parser.add_argument("--config", type=Path, default=None, help="Path to config.json")
    parser.add_argument("--limit", type=int, default=1, help="Max pending products to include (default 1)")
    parser.add_argument("--product", type=str, default=None, help="Target specific itemId")
    parser.add_argument("--force", action="append", default=[], help="Force re-render for itemId")
    parser.add_argument("--all-status", action="store_true", help="Print status table of all discovered folders")
    parser.add_argument("--write-manifest", action="store_true", help="Write staging/batch_manifest.json")
    parser.add_argument("--no-probe", action="store_true", help="Skip ffprobe for faster scan")
    parser.add_argument("--json", action="store_true", help="Output scan summary as JSON")
    args = parser.parse_args()

    cfg = load_config(args.config)
    scan_result = scan_downloads(
        cfg,
        probe_videos=not args.no_probe,
        force_ids=set(args.force or []),
        target_product_id=args.product,
    )

    if args.write_manifest:
        manifest_path = Path(cfg["stagingDir"]) / "batch_manifest.json"
        manifest = build_batch_manifest(scan_result, limit=args.limit, output_manifest_path=manifest_path)
        if not args.json:
            print(f"Wrote manifest ({manifest['selectedCount']} selected / {manifest['totalEligible']} eligible) -> {manifest_path}")

    if args.json:
        print(json.dumps(scan_result, indent=2, ensure_ascii=False))
    else:
        print_status_table(scan_result, show_all=args.all_status or True)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
