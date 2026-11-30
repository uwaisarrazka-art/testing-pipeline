"""Schema definitions, filename sanitization, validation, and description formatting."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from scripts.tts_normalizer import audit_spoken_text

STYLE_SPECS: list[dict[str, Any]] = [
    {
        "styleId": "gaya1_pov",
        "compositionId": "Style1PovUgc",
        "styleLabel": "Gaya 1: POV Problem-Solution Storytelling",
        "fileSuffix": "Gaya1_POV_Storytelling",
        "ttsSpeed": 1.02,
    },
    {
        "styleId": "gaya2_racun",
        "compositionId": "Style2FlashPromo",
        "styleLabel": "Gaya 2: Hard-Sell Racun Shopee & Review Jujur Cepat",
        "fileSuffix": "Gaya2_Racun_Shopee",
        "ttsSpeed": 1.08,
    },
    {
        "styleId": "gaya3_listicle",
        "compositionId": "Style3EditorialListicle",
        "styleLabel": "Gaya 3: Listicle 3 Alasan Wajib Punya (Soft-Sell)",
        "fileSuffix": "Gaya3_Listicle_3_Alasan",
        "ttsSpeed": 1.04,
    },
]

STYLE_BY_ID: dict[str, dict[str, Any]] = {s["styleId"]: s for s in STYLE_SPECS}
ALLOWED_ROLES = {"hook", "problem", "feature", "proof", "cta"}
ALLOWED_MEDIA = {"review", "product_video", "photo", "split"}


def clean_short_title(title: str, max_len: int = 42) -> str:
    """Create a Windows-safe concise slug from a Shopee product title."""
    raw = str(title or "Produk_Pilihan")
    # Remove bracketed tags like [Promo], (Original), etc.
    raw = re.sub(r"\[[^\]]*\]|\([^\)]*\)", " ", raw)
    # Keep alphanumeric and spaces, convert separators to space
    raw = re.sub(r"[^A-Za-z0-9]+", " ", raw).strip()
    words = [w for w in raw.split() if w]
    if not words:
        return "Produk_Pilihan"

    parts: list[str] = []
    cur_len = 0
    for word in words:
        add_len = len(word) + (1 if parts else 0)
        if cur_len + add_len > max_len:
            break
        parts.append(word)
        cur_len += add_len

    if not parts:
        return words[0][:max_len]
    return "_".join(parts)


def build_output_basename(item_id: str, title: str, file_suffix: str) -> str:
    """Build deterministic Windows-safe basename: <itemId>_<ShortTitle>__<Suffix>."""
    safe_id = re.sub(r"[^A-Za-z0-9_-]", "", str(item_id or "").strip()) or "item"
    short = clean_short_title(title, max_len=42)
    safe_suffix = re.sub(r"[^A-Za-z0-9_-]", "", file_suffix)
    return f"{safe_id}_{short}__{safe_suffix}"


def _contains_undefined(value: Any) -> bool:
    if isinstance(value, str):
        return "undefined" in value.lower()
    if isinstance(value, list):
        return any(_contains_undefined(v) for v in value)
    if isinstance(value, dict):
        return any(_contains_undefined(v) for v in value.values())
    return False


def validate_enhanced_scripts(data: dict[str, Any], strict_tts: bool | None = None) -> tuple[bool, list[str]]:
    """Validate an enhanced script payload against the required schema."""
    errors: list[str] = []
    if not isinstance(data, dict):
        return False, ["Root payload must be a JSON object."]

    gen_by = str(data.get("generatedBy", "")).lower()
    is_v4 = "v4" in gen_by
    enforce_tts_spelling = strict_tts if strict_tts is not None else ("v3" in gen_by or is_v4)

    if _contains_undefined(data):
        errors.append("Payload contains literal 'undefined' string.")

    for key in ("itemId", "title", "styles"):
        if not data.get(key):
            errors.append(f"Missing required top-level field: {key}")

    styles = data.get("styles")
    if not isinstance(styles, list) or len(styles) != 3:
        errors.append("Field 'styles' must be a list of exactly 3 style objects.")
        return False, errors

    seen_ids: set[str] = set()
    for idx, st in enumerate(styles):
        prefix = f"styles[{idx}]"
        if not isinstance(st, dict):
            errors.append(f"{prefix} must be an object.")
            continue

        style_id = st.get("styleId", "")
        if style_id not in STYLE_BY_ID:
            errors.append(f"{prefix}.styleId '{style_id}' invalid.")
        elif style_id in seen_ids:
            errors.append(f"Duplicate styleId '{style_id}'.")
        seen_ids.add(style_id)

        expected = STYLE_BY_ID.get(style_id, {})
        if st.get("compositionId") != expected.get("compositionId"):
            errors.append(
                f"{prefix}.compositionId must be '{expected.get('compositionId')}', got '{st.get('compositionId')}'."
            )
        if st.get("fileSuffix") != expected.get("fileSuffix"):
            errors.append(
                f"{prefix}.fileSuffix must be '{expected.get('fileSuffix')}', got '{st.get('fileSuffix')}'."
            )

        for req in (
            "styleLabel",
            "outputBasename",
            "hookBadge",
            "priceLabel",
            "socialProofLabel",
            "ctaButtonLabel",
        ):
            val = str(st.get(req, "")).strip()
            if not val:
                errors.append(f"{prefix}.{req} cannot be empty.")

        hook_words = str(st.get("hookBadge", "")).strip().split()
        if len(hook_words) > 9:
            errors.append(f"{prefix}.hookBadge too long ({len(hook_words)} words, keep concise <= 7 words).")

        tts_speed = st.get("ttsSpeed")
        if not isinstance(tts_speed, (int, float)) or not (0.75 <= float(tts_speed) <= 1.35):
            errors.append(f"{prefix}.ttsSpeed must be a float between 0.75 and 1.35.")

        segs = st.get("narrationSegments")
        if not isinstance(segs, list) or not (3 <= len(segs) <= 6):
            errors.append(f"{prefix}.narrationSegments must contain 3 to 6 segments.")
        else:
            for s_idx, seg in enumerate(segs):
                sp = f"{prefix}.narrationSegments[{s_idx}]"
                if not isinstance(seg, dict):
                    errors.append(f"{sp} must be an object.")
                    continue
                if not str(seg.get("id", "")).strip():
                    errors.append(f"{sp}.id missing.")
                if seg.get("role") not in ALLOWED_ROLES:
                    errors.append(f"{sp}.role '{seg.get('role')}' invalid.")
                if len(str(seg.get("spokenText", "")).strip()) < 8:
                    errors.append(f"{sp}.spokenText too short.")
                elif enforce_tts_spelling:
                    for tts_err in audit_spoken_text(str(seg.get("spokenText", "")), strict_v4=is_v4):
                        errors.append(f"{sp}.spokenText TTS hazard: {tts_err}")
                if not str(seg.get("onScreenTitle", "")).strip():
                    errors.append(f"{sp}.onScreenTitle missing.")
                if not isinstance(seg.get("bulletPoints"), list):
                    errors.append(f"{sp}.bulletPoints must be a list.")
                if seg.get("preferredMedia") not in ALLOWED_MEDIA:
                    errors.append(f"{sp}.preferredMedia '{seg.get('preferredMedia')}' invalid.")

        desc = st.get("description")
        if not isinstance(desc, dict):
            errors.append(f"{prefix}.description must be an object.")
        else:
            for dreq in ("title", "caption", "ctaLine", "hashtags", "fullText"):
                if not str(desc.get(dreq, "")).strip():
                    errors.append(f"{prefix}.description.{dreq} cannot be empty.")

    return len(errors) == 0, errors


def format_description_txt(product_meta: dict[str, Any], style_obj: dict[str, Any]) -> str:
    """Format a ready-to-copy social/Shopee description text file for one rendered video."""
    desc = style_obj.get("description", {})
    segments = style_obj.get("narrationSegments", [])
    spoken_script = "\n".join(
        f"- [{seg.get('role', '').upper()}] {seg.get('spokenText', '')}" for seg in segments
    )

    lines = [
        "============================================================",
        f"FILE VIDEO   : {style_obj.get('outputBasename', '')}.mp4",
        f"PRODUK       : {product_meta.get('title', '')}",
        f"ITEM ID      : {product_meta.get('itemId', '')}",
        f"GAYA SCRIPT  : {style_obj.get('styleLabel', '')}",
        f"HARGA        : {product_meta.get('priceDisplay', '-')}",
        f"SOCIAL PROOF : {style_obj.get('socialProofLabel', '-')}",
        f"LINK PRODUK  : {product_meta.get('productUrl', '-') or '-'}",
        f"LINK AFFIL   : {product_meta.get('affiliateUrl', '-') or '-'}",
        "============================================================",
        "",
        "[JUDUL / HOOK VIDEO]",
        str(desc.get("title", "")).strip(),
        "",
        "[DESKRIPSI SIAP UPLOAD (COPY-PASTE)]",
        str(desc.get("fullText", "")).strip(),
        "",
        "[CAPTION TERPISAH]",
        str(desc.get("caption", "")).strip(),
        "",
        "[CTA]",
        str(desc.get("ctaLine", "")).strip(),
        "",
        "[HASHTAGS]",
        str(desc.get("hashtags", "")).strip(),
        "",
        "[RINGKASAN NARASI VOICEOVER]",
        spoken_script,
        "",
    ]
    return "\n".join(lines)


def format_manual_upload_txt(
    script_data: dict[str, Any],
    saved_mp4s: list[str] | None = None,
) -> str:
    """Create a single copy-paste-ready UPLOAD_MANUAL.txt per product with product link + all 3 captions."""
    title = str(script_data.get("title", "")).strip()
    item_id = str(script_data.get("itemId", "")).strip()
    price = str(script_data.get("priceDisplay", "-")).strip()
    rating = script_data.get("rating", "-")
    sold = script_data.get("soldCount", "-")
    product_url = str(script_data.get("productUrl", "") or "-").strip()
    affiliate_url = str(script_data.get("affiliateUrl", "") or "").strip()

    lines = [
        "======================================================================",
        "PANDUAN UPLOAD MANUAL — 1 PRODUK (LINK + 3 CAPTION SIAP COPAS)",
        "======================================================================",
        f"PRODUK   : {title}",
        f"ITEM ID  : {item_id}",
        f"HARGA    : {price}",
        f"RATING   : {rating} ★ | TERJUAL: {sold}+",
        "",
        "[LINK PRODUK SHOPEE]",
        product_url,
    ]
    if affiliate_url:
        lines.extend(["", "[LINK AFFILIATE]", affiliate_url])

    styles = script_data.get("styles", [])
    for idx, st in enumerate(styles, start=1):
        desc = st.get("description", {})
        mp4_name = f"{st.get('outputBasename', '')}.mp4"
        if saved_mp4s:
            for m in saved_mp4s:
                if st.get("fileSuffix", "") and st["fileSuffix"] in m:
                    mp4_name = m
                    break
        layout_label = st.get("layoutMode", "")
        bg_label = st.get("backdropVariant")
        style_extra = ""
        if layout_label:
            style_extra = f" | MODE: {layout_label.upper()}" + (f" (BG #{bg_label})" if bg_label is not None else "")
        lines.extend(
            [
                "",
                "----------------------------------------------------------------------",
                f"VIDEO {idx} — {st.get('styleLabel', st.get('styleId', ''))}{style_extra}",
                f"FILE VIDEO : {mp4_name}",
                "----------------------------------------------------------------------",
                "[JUDUL]",
                str(desc.get("title", "")).strip(),
                "",
                "[CAPTION SIAP COPAS]",
                str(desc.get("fullText", "")).strip(),
                "",
                "[HASHTAGS]",
                str(desc.get("hashtags", "")).strip(),
            ]
        )

    lines.append("")
    return "\n".join(lines)


def load_and_validate_script_file(path: Path) -> tuple[dict[str, Any], list[str]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    ok, errs = validate_enhanced_scripts(data)
    return data, errs
