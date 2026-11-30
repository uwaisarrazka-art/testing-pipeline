"""Batch-level anti-template & anti-repetition diversity gate for v4 enhanced scripts."""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.tts_normalizer import find_repeated_ngrams

BANNED_V4_CLICHES: tuple[str, ...] = (
    "benar benar jadi favorit banyak pembeli di shopee",
    "sebelum stok promonya habis ya",
    "beneran sayang banget kalau dilewatkan",
)

OVERUSED_SEG2_OPENERS: tuple[str, ...] = (
    "kenalan sama ",
    "lihat deh ",
)


def _norm_tokens(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", str(text or "").lower())


def _norm_sentence(text: str) -> str:
    return " ".join(_norm_tokens(text))


def _ngrams(tokens: list[str], n: int = 3) -> set[tuple[str, ...]]:
    if len(tokens) < n:
        return {tuple(tokens)} if tokens else set()
    return {tuple(tokens[i : i + n]) for i in range(len(tokens) - n + 1)}


def _jaccard(a: set[tuple[str, ...]], b: set[tuple[str, ...]]) -> float:
    if not a or not b:
        return 0.0
    union = a | b
    return len(a & b) / len(union) if union else 0.0


def audit_batch_diversity(
    script_payloads: list[dict[str, Any]],
    *,
    max_ngram_jaccard: float = 0.25,
    max_opener_share: float = 0.20,
) -> dict[str, Any]:
    """Audit cross-product diversity and cliché/repetition bans across a batch of script payloads."""
    errors: list[str] = []
    warnings: list[str] = []

    hook_locations: dict[str, list[str]] = defaultdict(list)
    cta_by_style: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    opener_counts: Counter[str] = Counter()
    total_styles = 0
    max_observed_jaccard = 0.0

    # Group full-style 3-grams by (category, styleId) for same-category pairwise comparison
    by_cat_style: dict[tuple[str, str], list[tuple[str, set[tuple[str, ...]]]]] = defaultdict(list)

    for payload in script_payloads:
        iid = str(payload.get("itemId", "?"))
        cat = str(payload.get("category", "uncategorized"))
        for st in payload.get("styles", []):
            sid = str(st.get("styleId", "?"))
            segs = st.get("narrationSegments", [])
            if not segs:
                continue
            total_styles += 1

            # 1. Hook uniqueness
            hook_norm = _norm_sentence(segs[0].get("spokenText", ""))
            if hook_norm:
                hook_locations[hook_norm].append(f"{iid}/{sid}")

            # 2. Trailing 7-word CTA signature uniqueness per style
            cta_tokens = _norm_tokens(segs[-1].get("spokenText", ""))
            if cta_tokens:
                sig = " ".join(cta_tokens[-7:])
                cta_by_style[sid][sig].append(f"{iid}")

            # 3. Overused seg2 opener cap
            if len(segs) >= 2:
                seg2_norm = _norm_sentence(segs[1].get("spokenText", ""))
                for op in OVERUSED_SEG2_OPENERS:
                    if seg2_norm.startswith(op):
                        opener_counts[op.strip()] += 1

            # 4. Banned clichés & intra-segment self-repetition
            all_tokens: list[str] = []
            for seg in segs:
                spoken = str(seg.get("spokenText", ""))
                seg_norm = _norm_sentence(spoken)
                for cliche in BANNED_V4_CLICHES:
                    if cliche in seg_norm:
                        errors.append(f"[{iid}/{sid}/{seg.get('id', '?')}] Banned legacy cliche: '{cliche}'")
                rep = find_repeated_ngrams(spoken, n=5)
                if rep:
                    errors.append(f"[{iid}/{sid}/{seg.get('id', '?')}] Self-repeated clause(s): {rep}")
                all_tokens.extend(_norm_tokens(spoken))

            by_cat_style[(cat, sid)].append((iid, _ngrams(all_tokens, n=3)))

    # Evaluate hook duplicates
    dup_hooks = {h: locs for h, locs in hook_locations.items() if len(locs) > 1}
    for h, locs in dup_hooks.items():
        errors.append(f"Duplicate hook ({len(locs)}x) across {locs}: '{h[:70]}'")

    # Evaluate CTA duplicates per style
    max_cta_reuse = 1 if len(script_payloads) <= 20 else 2
    for sid, sig_map in cta_by_style.items():
        for sig, iids in sig_map.items():
            if len(iids) > max_cta_reuse:
                errors.append(f"Duplicate CTA ending in {sid} ({len(iids)}x) on {iids}: '...{sig}'")

    # Evaluate overused seg2 openers when batch has >= 4 style entries
    if total_styles >= 4:
        allowed_openers = max(1, int(total_styles * max_opener_share))
        for op, cnt in opener_counts.items():
            if cnt > allowed_openers:
                errors.append(
                    f"Overused seg2 opener '{op}' used {cnt}/{total_styles} times (max allowed {allowed_openers}, <= {int(max_opener_share*100)}%)"
                )

    # Evaluate pairwise 3-gram Jaccard within same (category, styleId)
    for (cat, sid), items in by_cat_style.items():
        for i in range(len(items)):
            id_a, grams_a = items[i]
            for j in range(i + 1, len(items)):
                id_b, grams_b = items[j]
                sim = _jaccard(grams_a, grams_b)
                if sim > max_observed_jaccard:
                    max_observed_jaccard = sim
                if sim >= max_ngram_jaccard:
                    errors.append(
                        f"High similarity ({sim:.1%} >= {max_ngram_jaccard:.0%}) in {cat}/{sid} between {id_a} and {id_b}"
                    )

    return {
        "passed": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "stats": {
            "productCount": len(script_payloads),
            "styleCount": total_styles,
            "uniqueHooks": len(hook_locations),
            "duplicateHookGroups": len(dup_hooks),
            "maxObserved3GramJaccard": round(max_observed_jaccard, 4),
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit cross-product diversity for enhanced scripts.")
    parser.add_argument("--scripts-dir", type=Path, default=PROJECT_ROOT / "state" / "scripts")
    parser.add_argument("--v4-only", action="store_true", help="Audit only generatedBy containing 'v4'")
    parser.add_argument("--item-ids", type=str, default=None, help="Comma-separated itemIds to audit")
    parser.add_argument("--max-jaccard", type=float, default=0.25, help="Max 3-gram Jaccard similarity (default 0.25)")
    args = parser.parse_args()

    filter_ids = {s.strip() for s in args.item_ids.split(",") if s.strip()} if args.item_ids else None
    payloads: list[dict[str, Any]] = []
    for sp in sorted(args.scripts_dir.glob("*_scripts_enhanced.json")):
        data = json.loads(sp.read_text(encoding="utf-8"))
        iid = str(data.get("itemId", ""))
        if filter_ids is not None and iid not in filter_ids:
            continue
        if args.v4_only and "v4" not in str(data.get("generatedBy", "")).lower():
            continue
        payloads.append(data)

    if not payloads:
        print("[diversity] No matching scripts found.")
        return 0

    res = audit_batch_diversity(payloads, max_ngram_jaccard=args.max_jaccard)
    print(f"[diversity] Audited {res['stats']['productCount']} product(s) ({res['stats']['styleCount']} styles)")
    print(f"[diversity] Stats: {json.dumps(res['stats'])}")
    if res["errors"]:
        print(f"[diversity] FAILED with {len(res['errors'])} violation(s):")
        for err in res["errors"][:30]:
            print(f"  - {err}")
        if len(res["errors"]) > 30:
            print(f"  ... and {len(res['errors']) - 30} more")
        return 1
    print("[diversity] PASSED!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
