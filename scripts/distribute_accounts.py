"""Distribute 3-style product videos randomly and evenly across 3 Shopee accounts/phones."""

from __future__ import annotations

import argparse
import itertools
import json
import os
import random
import shutil
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.scan_and_prepare import load_config, now_iso
from scripts.script_schema import STYLE_SPECS
from scripts.shopee_manifest import (
    MANIFEST_FILENAME,
    index_product_infos,
    infer_style_id_from_filename,
    resolve_video_metadata,
    sync_shopee_manifests,
)

DEFAULT_ACCOUNTS = ["Gallery Aika", "Byme22", "Farid"]
STYLE_IDS = [spec["styleId"] for spec in STYLE_SPECS]


def _load_distribution_registry(reg_path: Path, accounts: list[str]) -> dict[str, Any]:
    if not reg_path.is_file():
        return {"version": 1, "updatedAt": now_iso(), "accounts": list(accounts), "products": {}}
    data = json.loads(reg_path.read_text(encoding="utf-8"))
    data.setdefault("version", 1)
    data["accounts"] = list(accounts)
    data.setdefault("products", {})
    return data


def _save_distribution_registry(reg_path: Path, data: dict[str, Any]) -> None:
    data["updatedAt"] = now_iso()
    reg_path.parent.mkdir(parents=True, exist_ok=True)
    reg_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


def _build_counts_matrix(registry: dict[str, Any], accounts: list[str]) -> dict[str, dict[str, int]]:
    counts: dict[str, dict[str, int]] = {acc: {sid: 0 for sid in STYLE_IDS} for acc in accounts}
    for entry in registry.get("products", {}).values():
        for acc, info in entry.get("assignments", {}).items():
            sid = str(info.get("styleId", ""))
            if acc in counts and sid in counts[acc]:
                counts[acc][sid] += 1
    return counts


def _choose_balanced_random_assignment(
    counts: dict[str, dict[str, int]],
    accounts: list[str],
    styles: list[str],
    rng: random.Random,
) -> dict[str, str]:
    """Return {account: styleId} maximizing balance across (account, style) via random tie-breaking."""
    if len(accounts) != len(styles):
        raise ValueError(f"Expected {len(styles)} accounts for {len(styles)} styles, got {accounts}")

    best_score: int | None = None
    best_maps: list[dict[str, str]] = []
    for perm_styles in itertools.permutations(styles):
        mapping = dict(zip(accounts, perm_styles))
        score = 0
        for acc in accounts:
            assigned_sid = mapping[acc]
            for sid in styles:
                val = counts[acc][sid] + (1 if sid == assigned_sid else 0)
                score += val * val
        if best_score is None or score < best_score:
            best_score = score
            best_maps = [mapping]
        elif score == best_score:
            best_maps.append(mapping)

    return dict(rng.choice(best_maps))


def _transfer_file(src: Path, dst: Path, mode: str) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists():
        dst.unlink()
    if mode == "move":
        shutil.move(str(src), str(dst))
    elif mode == "copy":
        shutil.copy2(src, dst)
    elif mode == "hardlink":
        try:
            os.link(src, dst)
        except OSError:
            shutil.copy2(src, dst)
    else:
        raise ValueError(f"Unsupported transfer mode: {mode}")


def _discover_ready_products_in_output(output_root: Path) -> list[dict[str, Any]]:
    """Find product folders under output_root/<category>/<folderName>/ that hold all 3 styles."""
    ready: list[dict[str, Any]] = []
    if not output_root.is_dir():
        return ready

    by_folder: dict[Path, dict[str, Path]] = defaultdict(dict)
    for mp4_path in sorted(output_root.rglob("*.mp4"), key=lambda p: str(p).lower()):
        sid = infer_style_id_from_filename(mp4_path.name)
        if sid in STYLE_IDS:
            by_folder[mp4_path.parent][sid] = mp4_path

    for prod_dir, style_map in sorted(by_folder.items(), key=lambda kv: str(kv[0]).lower()):
        if not all(sid in style_map for sid in STYLE_IDS):
            continue
        rel = prod_dir.relative_to(output_root)
        category = rel.parts[0] if len(rel.parts) >= 2 else "Uncategorized"
        folder_name = prod_dir.name
        first_stem = style_map[STYLE_IDS[0]].stem
        item_id = first_stem.split("_", 1)[0]
        if not item_id.isdigit():
            item_id = folder_name.split("_", 1)[0]
        ready.append(
            {
                "itemId": item_id,
                "category": category,
                "folderName": folder_name,
                "prodDir": prod_dir,
                "styles": style_map,
            }
        )
    return ready


def _write_account_manual(
    account_dir: Path,
    account_name: str,
    state_dir: Path | None,
    product_infos: dict[str, dict[str, Any]],
) -> Path:
    """Write a consolidated UPLOAD_MANUAL.txt inside account_dir listing only that account's assigned videos."""
    mp4s = sorted(account_dir.rglob("*.mp4"), key=lambda p: p.relative_to(account_dir).as_posix().lower())
    lines = [
        "======================================================================",
        f"PANDUAN UPLOAD AKUN: {account_name} ({len(mp4s)} VIDEO)",
        "======================================================================",
        "",
    ]
    for idx, mp4_path in enumerate(mp4s, start=1):
        meta = resolve_video_metadata(
            mp4_path=mp4_path,
            output_root=account_dir,
            state_dir=state_dir,
            product_infos_by_id=product_infos,
        )
        rel_mp4 = mp4_path.relative_to(account_dir).as_posix()
        lines.extend(
            [
                "----------------------------------------------------------------------",
                f"[{idx}] {meta.get('product_title') or mp4_path.stem}",
                f"FILE     : {rel_mp4}",
                f"STYLE    : {meta.get('style_id', '')}",
                f"ITEM ID  : {meta.get('item_id', '')}",
                f"LINK     : {meta.get('product_url', '') or '-'}",
                f"CAPTION  : {meta.get('caption', '')}",
                f"HASHTAGS : {meta.get('hashtags', '')}",
                "",
            ]
        )
    manual_path = account_dir / "UPLOAD_MANUAL.txt"
    manual_path.write_text("\n".join(lines), encoding="utf-8")
    return manual_path


def _cleanup_empty_output_tree(output_root: Path) -> None:
    """Remove leftover auxiliary files and empty product/category directories in output_root after move."""
    if not output_root.is_dir():
        return
    # Remove per-product auxiliary files in folders that have zero remaining .mp4 files
    for dirpath, _, filenames in os.walk(output_root, topdown=False):
        p = Path(dirpath)
        if list(p.glob("*.mp4")):
            continue
        for fn in filenames:
            fp = p / fn
            if fn in ("UPLOAD_MANUAL.txt", "descriptions_summary.csv", "descriptions_summary_latest.csv", MANIFEST_FILENAME):
                fp.unlink(missing_ok=True)
        if p != output_root:
            try:
                if not any(p.iterdir()):
                    p.rmdir()
            except OSError:
                pass
    # If zero MP4s remain anywhere in output_root, remove top-level summary/manifest files too
    if not list(output_root.rglob("*.mp4")):
        for top_aux in (output_root / MANIFEST_FILENAME, output_root / "descriptions_summary_latest.csv"):
            top_aux.unlink(missing_ok=True)


def distribute_output_to_accounts(
    cfg: dict[str, Any],
    *,
    mode: str = "move",
    seed: int | None = None,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Distribute 3-style product bundles in outputDir evenly & randomly across configured accounts."""
    output_root = Path(cfg["outputDir"])
    accounts_root = Path(cfg.get("accountsDir") or (output_root.parent / "output_accounts"))
    accounts = list(cfg.get("accounts") or DEFAULT_ACCOUNTS)
    state_root = Path(cfg["stateDir"])
    source_dl_dir = Path(cfg["sourceDownloadsDir"]) if cfg.get("sourceDownloadsDir") else None
    reg_path = state_root / "distribution_registry.json"

    registry = _load_distribution_registry(reg_path, accounts)
    reg_products = registry.setdefault("products", {})
    counts = _build_counts_matrix(registry, accounts)
    rng = random.Random(seed)

    ready_products = _discover_ready_products_in_output(output_root)
    distributed_now: list[str] = []
    skipped_existing: list[str] = []

    for prod in ready_products:
        iid = str(prod["itemId"])
        if iid in reg_products and not dry_run:
            # Skip already-distributed product unless its files were re-rendered into output/
            existing_accs = set(reg_products[iid].get("assignments", {}).keys())
            if existing_accs == set(accounts):
                all_present_in_accounts = all(
                    (accounts_root / acc / prod["category"] / reg_products[iid]["assignments"][acc]["videoFile"]).is_file()
                    for acc in accounts
                )
                if all_present_in_accounts:
                    skipped_existing.append(iid)
                    continue

        assignment = _choose_balanced_random_assignment(counts, accounts, STYLE_IDS, rng)
        for acc, sid in assignment.items():
            counts[acc][sid] += 1

        if dry_run:
            distributed_now.append(iid)
            continue

        item_assignments: dict[str, dict[str, str]] = {}
        for acc, sid in assignment.items():
            mp4_src: Path = prod["styles"][sid]
            acc_cat_dir = accounts_root / acc / prod["category"]
            acc_cat_dir.mkdir(parents=True, exist_ok=True)

            mp4_dst = acc_cat_dir / mp4_src.name
            _transfer_file(mp4_src, mp4_dst, mode=mode)

            for ext in (".json", ".txt"):
                aux_src = mp4_src.with_suffix(ext)
                if aux_src.is_file():
                    _transfer_file(aux_src, mp4_dst.with_suffix(ext), mode=mode)

            item_assignments[acc] = {
                "styleId": sid,
                "videoFile": mp4_dst.name,
                "relPath": f"{prod['category']}/{mp4_dst.name}",
            }

        reg_products[iid] = {
            "category": prod["category"],
            "folderName": prod["folderName"],
            "mode": mode,
            "assignments": item_assignments,
            "distributedAt": now_iso(),
        }
        distributed_now.append(iid)

    account_summaries: dict[str, Any] = {}
    if not dry_run:
        product_infos = index_product_infos(source_dl_dir)
        for acc in accounts:
            acc_dir = accounts_root / acc
            acc_dir.mkdir(parents=True, exist_ok=True)
            manifest_res = sync_shopee_manifests(
                output_root=acc_dir,
                state_dir=state_root,
                source_downloads_dir=source_dl_dir,
                backfill_sidecars=True,
                prune_missing=True,
            )
            manual_path = _write_account_manual(acc_dir, acc, state_root, product_infos)
            account_summaries[acc] = {
                "totalVideos": manifest_res["totalRows"],
                "categories": len(manifest_res["categoryManifests"]),
                "manifestPath": manifest_res["masterPath"],
                "manualPath": str(manual_path),
                "styleCounts": dict(counts[acc]),
            }

        if mode == "move" and distributed_now:
            _cleanup_empty_output_tree(output_root)

        _save_distribution_registry(reg_path, registry)

    return {
        "accountsDir": str(accounts_root),
        "mode": mode,
        "dryRun": dry_run,
        "newlyDistributedCount": len(distributed_now),
        "newlyDistributedIds": distributed_now,
        "skippedExistingCount": len(skipped_existing),
        "styleBalance": counts,
        "accounts": account_summaries,
    }


def cmd_run(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    res = distribute_output_to_accounts(
        cfg,
        mode=args.mode,
        seed=args.seed,
        dry_run=args.dry_run,
    )
    print(
        f"[distribute] mode={res['mode']} dry_run={res['dryRun']} "
        f"distributed={res['newlyDistributedCount']} skipped_existing={res['skippedExistingCount']}"
    )
    for acc, st_counts in res["styleBalance"].items():
        tot = sum(st_counts.values())
        print(
            f"  - {acc:14s}: total={tot:3d} | "
            + ", ".join(f"{sid}={st_counts[sid]}" for sid in STYLE_IDS)
        )
    return 0


def cmd_status(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    output_root = Path(cfg["outputDir"])
    accounts_root = Path(cfg.get("accountsDir") or (output_root.parent / "output_accounts"))
    accounts = list(cfg.get("accounts") or DEFAULT_ACCOUNTS)
    reg_path = Path(cfg["stateDir"]) / "distribution_registry.json"
    registry = _load_distribution_registry(reg_path, accounts)
    counts = _build_counts_matrix(registry, accounts)
    pending_in_output = _discover_ready_products_in_output(output_root)

    print(f"\nAccount Distribution Status ({accounts_root}):")
    print(f"  Registered products : {len(registry.get('products', {}))}")
    print(f"  Ready in output/    : {len(pending_in_output)}")
    for acc in accounts:
        acc_dir = accounts_root / acc
        disk_mp4s = len(list(acc_dir.rglob("*.mp4"))) if acc_dir.is_dir() else 0
        st_counts = counts[acc]
        print(
            f"  - {acc:14s}: disk_mp4={disk_mp4s:3d} | reg_total={sum(st_counts.values()):3d} | "
            + ", ".join(f"{sid}={st_counts[sid]}" for sid in STYLE_IDS)
        )
    print()
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Distribute 3-style affiliate videos across 3 Shopee accounts/phones.")
    parser.add_argument("--config", type=Path, default=None, help="Path to config.json")
    sub = parser.add_subparsers(dest="command", required=True)

    p_run = sub.add_parser("run", help="Distribute ready 3-style products from output/ to output_accounts/")
    p_run.add_argument("--mode", choices=("move", "copy", "hardlink"), default="move", help="File transfer mode (default: move)")
    p_run.add_argument("--seed", type=int, default=None, help="Optional RNG seed for reproducible assignment")
    p_run.add_argument("--dry-run", action="store_true", help="Preview balanced assignments without moving files")

    sub.add_parser("status", help="Show per-account and per-style distribution counts")

    args = parser.parse_args()
    cfg = load_config(args.config)
    if args.command == "run":
        return cmd_run(cfg, args)
    if args.command == "status":
        return cmd_status(cfg, args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
