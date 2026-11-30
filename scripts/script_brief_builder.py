"""Build Anti-Template v4 Fact Briefs and rotated Persona/Angle assignments from product_info.json."""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.scan_and_prepare import load_config, scan_downloads
from scripts.tts_normalizer import TTS_ALLOWED_ACRONYMS, _STORE_SUFFIX_RE

ANGLE_PERSONAS: list[dict[str, str]] = [
    {
        "id": "curhat_parenting",
        "label": "Curhat Harian -> Solusi Praktis",
        "instruction": "Mulai dari kejadian nyata sehari-hari yang sering bikin repot, lalu tunjukkan perubahan nyatanya.",
    },
    {
        "id": "unboxing_first_impression",
        "label": "Unboxing & Kesan Pertama",
        "instruction": "Fokus ke detail fisik saat barang dibuka: tekstur bahan, ukuran pas di tangan, dan kerapian finishing.",
    },
    {
        "id": "value_math",
        "label": "Hitung Value & Worth-It",
        "instruction": "Sorot perbandingan harga dengan jumlah isi/fungsi awetnya biar terasa hemat dan masuk akal.",
    },
    {
        "id": "kado_praktis",
        "label": "Ide Kado & Paket Siap Pakai",
        "instruction": "Angkat sisi praktisnya untuk hadiah anak/keluarga atau stok perlengkapan rumah yang langsung kepake.",
    },
    {
        "id": "eksperimen_banding",
        "label": "Banding Masalah Produk Biasa",
        "instruction": "Sentuh kelemahan umum barang murahan (mudah pecah/tumpah/cepat bosan) lalu jelaskan kenapa ini lebih aman.",
    },
    {
        "id": "edukasi_tumbuh_kembang",
        "label": "Manfaat Fungsional / Tumbuh Kembang",
        "instruction": "Fokus ke manfaat spesifik (motorik, kosakata, MPASI higienis, sensorik) dari spesifikasi produk.",
    },
    {
        "id": "review_pembeli_highlight",
        "label": "Sorotan Pengalaman Pembeli",
        "instruction": "Buka atau tekankan kepuasan nyata pemakai (repeat-use, keawetan, rating & jumlah ulasan) secara natural.",
    },
    {
        "id": "hemat_waktu_rutinitas",
        "label": "Ringkas & Hemat Waktu Rutinitas",
        "instruction": "Tunjukkan bagaimana produk ini memangkas waktu persiapan atau bikin aktivitas harian jauh lebih simpel.",
    },
]

_BRACKET_RE = re.compile(r"\[[^\]]*\]|\{\{[^\}]*\}\}|\([^\)]*\)")
_GREETING_SKIP_RE = re.compile(
    r"^(?:selamat datang|welcome|ikuti terus|follow toko|halo kak|terima kasih|harap menghubungi|"
    r"ketentuan toko|perhatian|syarat|note\s*:|catatan\s*:|jam operasional|pengiriman)",
    re.IGNORECASE,
)


def clean_product_name_for_speech(raw_title: str, max_words: int = 8) -> str:
    """Turn a noisy Shopee title into a clean, natural Title-Case name without ALL-CAPS shouting."""
    s = _BRACKET_RE.sub(" ", str(raw_title or ""))
    s = _STORE_SUFFIX_RE.sub(" ", s)
    s = re.sub(r"[/|•★✓✔🔥✨👉💥⭐]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    words: list[str] = []
    for raw_w in s.split():
        cleaned = raw_w.strip(",.;:-")
        if not cleaned:
            continue
        upper_core = re.sub(r"[^A-Za-z]", "", cleaned)
        if cleaned.isupper() and upper_core not in TTS_ALLOWED_ACRONYMS:
            words.append(cleaned.capitalize())
        else:
            words.append(cleaned)
        if len(words) >= max_words:
            break
    return " ".join(words) or "Produk Pilihan"


def extract_product_facts(info: dict[str, Any]) -> dict[str, Any]:
    """Extract concrete specs and non-boilerplate highlights from product_info.json."""
    title = str(info.get("title", "") or "")
    desc = str(info.get("description", "") or "")
    combined = f"{title}\n{desc}"

    piece_counts = list(dict.fromkeys(re.findall(r"\b\d+\s*(?:pcs|pc|buah|lembar|kartu|halaman|slot|bilah|pisau|set|in\s*1)\b", combined, re.IGNORECASE)))[:4]
    volumes = list(dict.fromkeys(re.findall(r"\b\d+(?:[.,]\d+)?\s*(?:ml|mili|liter|gr|gram|kg|cm|mm|watt|w)\b", combined, re.IGNORECASE)))[:4]
    materials = list(
        dict.fromkeys(
            m.lower()
            for m in re.findall(
                r"\b(?:silikon|silicone|food\s*grade|bpa\s*free|bebas\s*bpa|kaca|stainless\s*steel|kayu|plastik\s*abs|abs|pvc|kain|katun|magnet|waterproof|anti\s*bocor|anti\s*slip|pull\s*back|bilingual|suction)\b",
                combined,
                re.IGNORECASE,
            )
        )
    )[:6]

    highlights: list[str] = []
    seen_low: set[str] = set()
    for raw_line in desc.splitlines():
        line = re.sub(r"^[\s\-*•·✅✔🔥👉▶0-9.)]+", "", raw_line).strip()
        if len(line) < 18 or len(line) > 150:
            continue
        if _GREETING_SKIP_RE.search(line):
            continue
        low = line.lower()
        if low in seen_low:
            continue
        seen_low.add(low)
        highlights.append(line)
        if len(highlights) >= 4:
            break

    return {
        "pieceCounts": piece_counts,
        "volumesAndSizes": volumes,
        "materialsAndFeatures": materials,
        "descriptionHighlights": highlights,
    }


def build_wave_briefs(
    cfg: dict[str, Any],
    *,
    limit: int = 15,
    category_filter: str | None = None,
    product_id: str | None = None,
) -> dict[str, Any]:
    """Build structured Fact Briefs + rotated 8-angle assignments for pending eligible products."""
    scan_res = scan_downloads(cfg, probe_videos=False, persist_registry=False, target_product_id=product_id)
    pending = [p for p in scan_res["products"] if p.get("eligible")]
    if category_filter:
        pending = [p for p in pending if p.get("category") == category_filter]
    if limit > 0:
        pending = pending[:limit]

    cat_offsets: dict[str, int] = defaultdict(int)
    briefs: list[dict[str, Any]] = []
    n_angles = len(ANGLE_PERSONAS)

    for prod in pending:
        src_dir = Path(prod["sourceDir"])
        info_path = src_dir / "product_info.json"
        info = json.loads(info_path.read_text(encoding="utf-8")) if info_path.is_file() else {}
        cat = str(prod.get("category", "uncategorized"))
        idx_in_cat = cat_offsets[cat]
        cat_offsets[cat] += 1

        # Rotate 3 non-overlapping angles per product so consecutive products differ in voice & hook
        base = (idx_in_cat * 3) % n_angles
        a1 = ANGLE_PERSONAS[base]
        a2 = ANGLE_PERSONAS[(base + 2) % n_angles]
        a3 = ANGLE_PERSONAS[(base + 5) % n_angles]

        briefs.append(
            {
                "itemId": str(prod["itemId"]),
                "category": cat,
                "folderName": str(prod["folderName"]),
                "rawTitle": str(prod.get("title", "")),
                "cleanProductName": clean_product_name_for_speech(str(prod.get("title", ""))),
                "priceDisplay": str(info.get("priceDisplay") or prod.get("priceDisplay") or ""),
                "rating": info.get("rating") or info.get("bintang"),
                "soldCount": info.get("soldCount") or info.get("terjual"),
                "reviewCount": info.get("reviewCount") or info.get("jumlah_ulasan"),
                "facts": extract_product_facts(info),
                "assignedAngles": {
                    "gaya1_pov": a1,
                    "gaya2_racun": a2,
                    "gaya3_listicle": a3,
                },
                "mediaCounts": prod.get("media", {}).get("counts", {}),
            }
        )

    return {
        "schemaVersion": "v4_brief_1",
        "productCount": len(briefs),
        "products": briefs,
    }


def format_brief_markdown(payload: dict[str, Any]) -> str:
    """Render a concise Markdown brief for bespoke v4 script authoring."""
    lines = [
        f"# Wave Fact Brief ({payload['productCount']} Products — Anti-Template v4)",
        "",
        "Aturan wajib `antigravity_bespoke_v4`:",
        "- `spokenText` bebas angka mentah, satuan singkat, ALL-CAPS non-akronim, kata toko nempel, dan klausa berulang.",
        "- Setiap video memakai hook, pembuka segmen isi, social proof, dan kalimat CTA yang berbeda (0% klise baku).",
        "",
    ]
    for i, item in enumerate(payload.get("products", []), start=1):
        facts = item["facts"]
        ang = item["assignedAngles"]
        lines.extend(
            [
                f"## {i}. `{item['itemId']}` — {item['cleanProductName']}",
                f"- **Kategori:** `{item['category']}` | **Harga:** {item['priceDisplay']} | **Rating:** {item['rating']} | **Ulasan:** {item['reviewCount']} | **Terjual:** {item['soldCount']}",
                f"- **Spek/Angka:** {facts['pieceCounts'] + facts['volumesAndSizes'] or ['-']}",
                f"- **Material/Fitur:** {facts['materialsAndFeatures'] or ['-']}",
                f"- **Angle `gaya1_pov`:** `{ang['gaya1_pov']['id']}` ({ang['gaya1_pov']['instruction']})",
                f"- **Angle `gaya2_racun`:** `{ang['gaya2_racun']['id']}` ({ang['gaya2_racun']['instruction']})",
                f"- **Angle `gaya3_listicle`:** `{ang['gaya3_listicle']['id']}` ({ang['gaya3_listicle']['instruction']})",
            ]
        )
        for h in facts["descriptionHighlights"]:
            lines.append(f"  - Detail: {h}")
        lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Build Anti-Template v4 Fact Briefs from product_info.json.")
    parser.add_argument("--config", type=Path, default=None, help="Path to config.json")
    parser.add_argument("--limit", type=int, default=15, help="Max pending products (default 15, 0 = all)")
    parser.add_argument("--all", action="store_true", help="Include all pending eligible products")
    parser.add_argument("--category", type=str, default=None, help="Filter by category folder")
    parser.add_argument("--product", type=str, default=None, help="Target single itemId")
    parser.add_argument("--out", type=Path, default=None, help="Output JSON path (also writes .md)")
    args = parser.parse_args()

    cfg = load_config(args.config)
    eff_limit = 0 if args.all else args.limit
    payload = build_wave_briefs(cfg, limit=eff_limit, category_filter=args.category, product_id=args.product)

    out_path = args.out or (Path(cfg["stagingDir"]) / "briefs" / f"wave_brief_{payload['productCount']}products.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    md_path = out_path.with_suffix(".md")
    md_path.write_text(format_brief_markdown(payload), encoding="utf-8")

    print(f"[brief] Wrote {payload['productCount']} product Fact Brief(s) -> {out_path}")
    print(f"[brief] Markdown guide -> {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
