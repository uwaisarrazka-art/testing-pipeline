"""Helpers for generating ShopeeBatchUploader-compatible sidecar JSONs and cumulative CSV manifests."""

from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.script_schema import STYLE_SPECS

MANIFEST_FILENAME = "shopee_batch_manifest.csv"
MANIFEST_COLUMNS = [
    "video_path",
    "product_url",
    "affiliate_url",
    "item_id",
    "shop_id",
    "product_title",
    "caption",
    "hashtags",
    "upload_mode",
    "tag_strategy",
    "scheduled_at",
]
SIDECAR_KEYS = (
    "item_id",
    "shop_id",
    "product_title",
    "product_url",
    "affiliate_url",
    "caption",
    "hashtags",
    "style_id",
    "category",
    "video_file",
)
DEFAULT_UPLOAD_MODE = "draft"
DEFAULT_TAG_STRATEGY = "impor_tautan"
DEFAULT_MAX_CAPTION_LEN = 220

_URL_RE = re.compile(
    r"(?:https?://\S+|www\.\S+|(?:s\.)?shopee\.co\.id/\S+|shp\.ee/\S+)",
    flags=re.IGNORECASE,
)
_HASHTAG_RE = re.compile(r"(?<!\w)#[^\s#]+")
_EMPTY_MARKERS = {"", "-", "none", "null"}


def _clean_str(value: Any) -> str:
    text = str(value or "").strip()
    return "" if text.lower() in _EMPTY_MARKERS else text


def extract_shop_and_item_id(
    product_url: str = "",
    explicit_shop_id: Any = "",
    explicit_item_id: Any = "",
) -> tuple[str, str]:
    """Extract (shop_id, item_id) from explicit fields or Shopee URL patterns."""
    shop_id = _clean_str(explicit_shop_id)
    item_id = _clean_str(explicit_item_id)
    url = _clean_str(product_url)

    if url and (not shop_id or not item_id):
        m_i = re.search(r"-i\.(\d+)\.(\d+)", url)
        if m_i:
            if not shop_id:
                shop_id = m_i.group(1)
            if not item_id:
                item_id = m_i.group(2)
        else:
            m_prod = re.search(r"/product/(\d+)/(\d+)", url)
            if m_prod:
                if not shop_id:
                    shop_id = m_prod.group(1)
                if not item_id:
                    item_id = m_prod.group(2)

    return shop_id, item_id


def build_canonical_product_url(shop_id: str, item_id: str, raw_product_url: str = "") -> str:
    """Build clean canonical Shopee product URL without query/fragment tracking parameters."""
    sid = _clean_str(shop_id)
    iid = _clean_str(item_id)
    if sid and iid:
        return f"https://shopee.co.id/product/{sid}/{iid}"

    raw = _clean_str(raw_product_url)
    if raw:
        return raw.split("?", 1)[0].split("#", 1)[0].strip()
    return ""


def clean_hashtags(raw_hashtags: str) -> str:
    """Normalize hashtags into space-separated deduplicated #tag tokens."""
    text = str(raw_hashtags or "")
    seen: set[str] = set()
    tokens: list[str] = []
    for match in re.findall(r"#[^\s#,;]+", text):
        cleaned = match.rstrip(".,;:")
        if len(cleaned) <= 1:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            tokens.append(cleaned)
    return " ".join(tokens)


def _strip_urls_and_hashtags(text: str) -> str:
    cleaned = _URL_RE.sub(" ", str(text or ""))
    cleaned = _HASHTAG_RE.sub(" ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    # Remove trailing orphan punctuation left after URL removal
    cleaned = re.sub(r"\s*[:\-–—]\s*$", "", cleaned).strip()
    return cleaned


def _truncate_word_boundary(text: str, max_len: int) -> str:
    if len(text) <= max_len:
        return text
    if max_len <= 3:
        return text[:max_len]
    cut = text[: max_len - 3].rstrip()
    if " " in cut:
        cut = cut.rsplit(" ", 1)[0].rstrip(" ,;:-")
    if not cut:
        cut = text[: max_len - 3].rstrip()
    return f"{cut}..."


def build_clean_shopee_caption(
    caption: str = "",
    cta_line: str = "",
    fallback_full_text: str = "",
    max_len: int = DEFAULT_MAX_CAPTION_LEN,
) -> str:
    """Build a clean Shopee Video caption (caption + CTA), without URLs or hashtags, <= max_len."""
    cap = _strip_urls_and_hashtags(caption)
    cta = _strip_urls_and_hashtags(cta_line)

    if not cap and not cta:
        combined = _strip_urls_and_hashtags(fallback_full_text)
        return _truncate_word_boundary(combined, max_len)

    if cap and cta:
        if cta.lower() in cap.lower():
            combined = cap
            return _truncate_word_boundary(combined, max_len)
        sep = " " if cap[-1] in ".!?" else ". "
        combined = f"{cap}{sep}{cta}"
        if len(combined) <= max_len:
            return combined
        if len(cta) <= max_len - 45:
            cap_budget = max_len - len(cta) - 1
            trimmed_cap = _truncate_word_boundary(cap, cap_budget)
            return f"{trimmed_cap} {cta}"
        return _truncate_word_boundary(combined, max_len)

    single = cap or cta
    return _truncate_word_boundary(single, max_len)


def load_product_info_for_product(product_meta: dict[str, Any]) -> dict[str, Any]:
    """Load product_info.json from product_meta['sourceDir'] when accessible."""
    src_dir = _clean_str(product_meta.get("sourceDir"))
    if not src_dir:
        return {}
    info_path = Path(src_dir) / "product_info.json"
    if not info_path.is_file():
        return {}
    try:
        return json.loads(info_path.read_text(encoding="utf-8"))
    except Exception:
        return {}


def build_video_sidecar(
    product_meta: dict[str, Any],
    style_obj: dict[str, Any],
    video_file: str | None = None,
    product_info: dict[str, Any] | None = None,
) -> dict[str, str]:
    """Build the 10-field ShopeeBatchUploader sidecar JSON payload for one rendered video."""
    info = product_info if product_info is not None else load_product_info_for_product(product_meta)
    desc = style_obj.get("description", {}) if isinstance(style_obj.get("description"), dict) else {}

    raw_url = (
        _clean_str(info.get("productUrl"))
        or _clean_str(product_meta.get("productUrl"))
    )
    shop_id, item_id = extract_shop_and_item_id(
        product_url=raw_url,
        explicit_shop_id=info.get("shopId") or product_meta.get("shopId"),
        explicit_item_id=info.get("itemId") or product_meta.get("itemId"),
    )

    product_title = (
        _clean_str(info.get("title"))
        or _clean_str(product_meta.get("product_title"))
        or _clean_str(product_meta.get("title"))
    )
    product_url = build_canonical_product_url(shop_id, item_id, raw_url)
    affiliate_url = (
        _clean_str(info.get("affiliateUrl"))
        or _clean_str(product_meta.get("affiliateUrl"))
    )

    caption = build_clean_shopee_caption(
        caption=str(desc.get("caption", "")),
        cta_line=str(desc.get("ctaLine", "")),
        fallback_full_text=str(desc.get("fullText", "")),
    )
    hashtags = clean_hashtags(str(desc.get("hashtags", "")))
    style_id = _clean_str(style_obj.get("styleId"))
    category = _clean_str(product_meta.get("category"))
    resolved_video_file = _clean_str(video_file) or (
        f"{_clean_str(style_obj.get('outputBasename'))}.mp4"
        if _clean_str(style_obj.get("outputBasename"))
        else ""
    )

    return {
        "item_id": item_id,
        "shop_id": shop_id,
        "product_title": product_title,
        "product_url": product_url,
        "affiliate_url": affiliate_url,
        "caption": caption,
        "hashtags": hashtags,
        "style_id": style_id,
        "category": category,
        "video_file": resolved_video_file,
    }


def write_video_sidecar(sidecar_path: Path, payload: dict[str, Any]) -> Path:
    """Write sidecar JSON payload (UTF-8) to disk."""
    sidecar_path.parent.mkdir(parents=True, exist_ok=True)
    normalized = {key: str(payload.get(key, "") or "") for key in SIDECAR_KEYS}
    sidecar_path.write_text(json.dumps(normalized, indent=2, ensure_ascii=False), encoding="utf-8")
    return sidecar_path


def infer_style_id_from_filename(filename: str) -> str:
    """Infer style_id from video/txt basename."""
    lower = filename.lower()
    for spec in STYLE_SPECS:
        if spec["fileSuffix"].lower() in lower:
            return spec["styleId"]
    if "gaya1" in lower:
        return "gaya1_pov"
    if "gaya2" in lower:
        return "gaya2_racun"
    if "gaya3" in lower:
        return "gaya3_listicle"
    return ""


def parse_description_txt(txt_path: Path) -> dict[str, str]:
    """Parse fields and sections from a legacy <basename>.txt description file."""
    if not txt_path.is_file():
        return {}
    lines = txt_path.read_text(encoding="utf-8", errors="replace").splitlines()
    parsed: dict[str, str] = {}
    sections: dict[str, list[str]] = {}
    current_section: str | None = None

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("[") and stripped.endswith("]"):
            current_section = stripped[1:-1].strip()
            sections.setdefault(current_section, [])
            continue
        if current_section is None:
            if ":" in line:
                key, val = line.split(":", 1)
                k_clean = key.strip().upper()
                v_clean = _clean_str(val)
                if k_clean == "PRODUK":
                    parsed["product_title"] = v_clean
                elif k_clean == "ITEM ID":
                    parsed["item_id"] = v_clean
                elif k_clean == "LINK PRODUK":
                    parsed["product_url_raw"] = v_clean
                elif k_clean == "LINK AFFIL":
                    parsed["affiliate_url"] = v_clean
        else:
            sections[current_section].append(line)

    parsed["caption_raw"] = "\n".join(sections.get("CAPTION TERPISAH", [])).strip()
    parsed["cta_raw"] = "\n".join(sections.get("CTA", [])).strip()
    parsed["hashtags_raw"] = "\n".join(sections.get("HASHTAGS", [])).strip()
    parsed["full_text_raw"] = "\n".join(
        sections.get("DESKRIPSI SIAP UPLOAD (COPY-PASTE)", [])
    ).strip()
    return parsed


def index_product_infos(source_downloads_dir: Path | None) -> dict[str, dict[str, Any]]:
    """Index product_info.json files by itemId from sourceDownloadsDir when available."""
    index: dict[str, dict[str, Any]] = {}
    if source_downloads_dir is None or not source_downloads_dir.is_dir():
        return index
    for info_file in sorted(source_downloads_dir.rglob("product_info.json"), key=lambda p: str(p).lower()):
        try:
            info = json.loads(info_file.read_text(encoding="utf-8"))
        except Exception:
            continue
        iid = _clean_str(info.get("itemId") or info_file.parent.name.split("_", 1)[0])
        if iid:
            info_copy = dict(info)
            rel_parent = info_file.parent.parent.relative_to(source_downloads_dir)
            category = str(rel_parent).replace("\\", "/") if str(rel_parent) != "." else "Uncategorized"
            info_copy.setdefault("_category", category)
            index[iid] = info_copy
    return index


def resolve_video_metadata(
    mp4_path: Path,
    output_root: Path,
    state_dir: Path | None = None,
    product_infos_by_id: dict[str, dict[str, Any]] | None = None,
) -> dict[str, str]:
    """Resolve complete sidecar metadata for any MP4 in output_root (preferring sibling .json)."""
    sidecar_path = mp4_path.with_suffix(".json")
    rel = mp4_path.relative_to(output_root)
    rel_category = rel.parts[0] if len(rel.parts) >= 2 else "Uncategorized"
    folder_item_id = mp4_path.stem.split("_", 1)[0]

    sidecar_data: dict[str, Any] = {}
    if sidecar_path.is_file():
        try:
            loaded = json.loads(sidecar_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                sidecar_data = loaded
        except Exception:
            sidecar_data = {}

    txt_data = parse_description_txt(mp4_path.with_suffix(".txt"))
    item_id_guess = (
        _clean_str(sidecar_data.get("item_id"))
        or _clean_str(txt_data.get("item_id"))
        or (folder_item_id if folder_item_id.isdigit() else "")
    )

    info = (product_infos_by_id or {}).get(item_id_guess, {})
    script_data: dict[str, Any] = {}
    if state_dir is not None and item_id_guess:
        script_path = state_dir / "scripts" / f"{item_id_guess}_scripts_enhanced.json"
        if script_path.is_file():
            try:
                script_data = json.loads(script_path.read_text(encoding="utf-8"))
            except Exception:
                script_data = {}

    style_id = _clean_str(sidecar_data.get("style_id")) or infer_style_id_from_filename(mp4_path.name)
    style_obj: dict[str, Any] = {}
    for st in script_data.get("styles", []):
        if st.get("styleId") == style_id or st.get("outputBasename") == mp4_path.stem:
            style_obj = st
            break
    desc = style_obj.get("description", {}) if isinstance(style_obj.get("description"), dict) else {}

    raw_url = (
        _clean_str(info.get("productUrl"))
        or _clean_str(script_data.get("productUrl"))
        or _clean_str(txt_data.get("product_url_raw"))
        or _clean_str(sidecar_data.get("product_url"))
    )
    shop_id, item_id = extract_shop_and_item_id(
        product_url=raw_url,
        explicit_shop_id=sidecar_data.get("shop_id") or info.get("shopId") or script_data.get("shopId"),
        explicit_item_id=item_id_guess,
    )
    # Also try extracting shop_id from raw URL if sidecar already had canonical url without shop_id
    if not shop_id and _clean_str(txt_data.get("product_url_raw")):
        shop_id, item_id = extract_shop_and_item_id(
            product_url=txt_data["product_url_raw"],
            explicit_shop_id=shop_id,
            explicit_item_id=item_id,
        )

    product_url = build_canonical_product_url(shop_id, item_id, raw_url)
    affiliate_url = (
        _clean_str(sidecar_data.get("affiliate_url"))
        or _clean_str(info.get("affiliateUrl"))
        or _clean_str(script_data.get("affiliateUrl"))
        or _clean_str(txt_data.get("affiliate_url"))
    )
    product_title = (
        _clean_str(sidecar_data.get("product_title"))
        or _clean_str(info.get("title"))
        or _clean_str(script_data.get("title"))
        or _clean_str(txt_data.get("product_title"))
    )

    if _clean_str(sidecar_data.get("caption")):
        caption = build_clean_shopee_caption(caption=str(sidecar_data["caption"]))
    else:
        caption = build_clean_shopee_caption(
            caption=str(desc.get("caption") or txt_data.get("caption_raw") or ""),
            cta_line=str(desc.get("ctaLine") or txt_data.get("cta_raw") or ""),
            fallback_full_text=str(desc.get("fullText") or txt_data.get("full_text_raw") or ""),
        )

    hashtags = clean_hashtags(
        str(sidecar_data.get("hashtags") or desc.get("hashtags") or txt_data.get("hashtags_raw") or "")
    )
    category = (
        _clean_str(sidecar_data.get("category"))
        or _clean_str(script_data.get("category"))
        or _clean_str(info.get("_category"))
        or rel_category
    )

    return {
        "item_id": item_id,
        "shop_id": shop_id,
        "product_title": product_title,
        "product_url": product_url,
        "affiliate_url": affiliate_url,
        "caption": caption,
        "hashtags": hashtags,
        "style_id": style_id,
        "category": category,
        "video_file": _clean_str(sidecar_data.get("video_file")) or mp4_path.name,
    }


def _norm_video_key(video_path: str | Path) -> str:
    return os.path.normcase(os.path.normpath(str(video_path)))


def _read_existing_manifest_rows(csv_path: Path) -> dict[str, dict[str, str]]:
    rows: dict[str, dict[str, str]] = {}
    if not csv_path.is_file():
        return rows
    try:
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for raw in reader:
                vp = str(raw.get("video_path", "")).strip()
                if not vp:
                    continue
                normalized = {col: str(raw.get(col, "") or "") for col in MANIFEST_COLUMNS}
                normalized["video_path"] = os.path.normpath(vp)
                rows[_norm_video_key(vp)] = normalized
    except Exception:
        return {}
    return rows


def _write_manifest_csv(csv_path: Path, rows: list[dict[str, str]]) -> Path:
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=MANIFEST_COLUMNS)
        writer.writeheader()
        for row in rows:
            writer.writerow({col: str(row.get(col, "") or "") for col in MANIFEST_COLUMNS})
    return csv_path


def sync_shopee_manifests(
    output_root: Path,
    state_dir: Path | None = None,
    source_downloads_dir: Path | None = None,
    backfill_sidecars: bool = False,
    prune_missing: bool = False,
) -> dict[str, Any]:
    """Cumulatively build/update master and per-category shopee_batch_manifest.csv files."""
    output_root = output_root.resolve()
    output_root.mkdir(parents=True, exist_ok=True)

    master_csv = output_root / MANIFEST_FILENAME
    prior_master = _read_existing_manifest_rows(master_csv)
    rows_by_key = {} if prune_missing else dict(prior_master)

    product_infos = index_product_infos(source_downloads_dir)
    mp4_files = sorted(
        output_root.rglob("*.mp4"),
        key=lambda p: p.relative_to(output_root).as_posix().lower(),
    )

    scanned_count = 0
    backfilled_count = 0
    category_rows_by_key: dict[str, dict[str, dict[str, str]]] = {}

    for mp4_path in mp4_files:
        scanned_count += 1
        meta = resolve_video_metadata(
            mp4_path=mp4_path,
            output_root=output_root,
            state_dir=state_dir,
            product_infos_by_id=product_infos,
        )
        sidecar_path = mp4_path.with_suffix(".json")
        if backfill_sidecars and not sidecar_path.is_file():
            write_video_sidecar(sidecar_path, meta)
            backfilled_count += 1

        abs_video_path = str(mp4_path.resolve())
        key = _norm_video_key(abs_video_path)
        prev = prior_master.get(key, {})

        row = {
            "video_path": abs_video_path,
            "product_url": meta["product_url"] or prev.get("product_url", ""),
            "affiliate_url": meta["affiliate_url"] if meta["affiliate_url"] else prev.get("affiliate_url", ""),
            "item_id": meta["item_id"] or prev.get("item_id", ""),
            "shop_id": meta["shop_id"] or prev.get("shop_id", ""),
            "product_title": meta["product_title"] or prev.get("product_title", ""),
            "caption": meta["caption"] or prev.get("caption", ""),
            "hashtags": meta["hashtags"] or prev.get("hashtags", ""),
            "upload_mode": prev.get("upload_mode") or DEFAULT_UPLOAD_MODE,
            "tag_strategy": prev.get("tag_strategy") or DEFAULT_TAG_STRATEGY,
            "scheduled_at": prev.get("scheduled_at", ""),
        }
        rows_by_key[key] = row

        rel = mp4_path.relative_to(output_root)
        if len(rel.parts) >= 2:
            cat_folder = rel.parts[0]
            if cat_folder not in category_rows_by_key:
                category_rows_by_key[cat_folder] = (
                    {}
                    if prune_missing
                    else _read_existing_manifest_rows(output_root / cat_folder / MANIFEST_FILENAME)
                )
            category_rows_by_key[cat_folder][key] = row

    master_rows = list(rows_by_key.values())
    _write_manifest_csv(master_csv, master_rows)

    written_categories: dict[str, int] = {}
    for cat_folder, cat_map in sorted(category_rows_by_key.items()):
        cat_csv = output_root / cat_folder / MANIFEST_FILENAME
        cat_rows = list(cat_map.values())
        _write_manifest_csv(cat_csv, cat_rows)
        written_categories[cat_folder] = len(cat_rows)

    return {
        "masterPath": str(master_csv),
        "totalRows": len(master_rows),
        "scannedVideos": scanned_count,
        "backfilledSidecars": backfilled_count,
        "categoryManifests": written_categories,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync ShopeeBatchUploader sidecar JSONs and cumulative CSV manifests.")
    sub = parser.add_subparsers(dest="command", required=True)
    p_sync = sub.add_parser("sync", help="Scan output directory and update master & category CSV manifests")
    p_sync.add_argument("--config", type=Path, default=None, help="Optional path to config.json")
    p_sync.add_argument("--output-dir", type=Path, default=None, help="Override output directory")
    p_sync.add_argument("--backfill-sidecars", action="store_true", help="Write missing <basename>.json sidecars")
    args = parser.parse_args()

    cfg_path = args.config or (PROJECT_ROOT / "config.json")
    cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.is_file() else {}
    output_dir = args.output_dir or Path(cfg.get("outputDir") or (PROJECT_ROOT / "output"))
    state_dir = Path(cfg["stateDir"]) if cfg.get("stateDir") else (PROJECT_ROOT / "state")
    source_dir = Path(cfg["sourceDownloadsDir"]) if cfg.get("sourceDownloadsDir") else None

    if args.command == "sync":
        summary = sync_shopee_manifests(
            output_root=output_dir,
            state_dir=state_dir,
            source_downloads_dir=source_dir,
            backfill_sidecars=args.backfill_sidecars,
        )
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
