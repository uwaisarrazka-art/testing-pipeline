"""Kaggle GPU offline LLM fallback (Qwen2.5-7B-Instruct 4-bit) when scripts_enhanced.json is absent."""

from __future__ import annotations

import gc
import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from scripts.script_schema import (
    STYLE_SPECS,
    build_output_basename,
    validate_enhanced_scripts,
)


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"```\s*$", "", cleaned).strip()
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    return json.loads(cleaned)


def _build_prompt(product: dict[str, Any]) -> str:
    title = product.get("title", "")
    item_id = product.get("itemId", "")
    price = product.get("priceDisplay", "harga promo")
    sold = product.get("soldCount", 0)
    rating = product.get("rating", 4.8)
    desc = str(product.get("description", ""))[:1100]

    basenames = {
        s["styleId"]: build_output_basename(item_id, title, s["fileSuffix"])
        for s in STYLE_SPECS
    }

    return f"""Kamu adalah copywriter profesional konten affiliate Shopee Video & TikTok Indonesia.
Buatkan JSON valid berisi 3 script video PENDEK (22-30 detik per video) dengan 3 gaya BERBEDA untuk produk berikut:
- itemId: {item_id}
- title: {title}
- priceDisplay: {price}
- soldCount: {sold}
- rating: {rating}
- deskripsi: {desc}

Aturan WAJIB:
1. Balas HANYA JSON valid (tanpa teks tambahan di luar JSON).
2. Di field "spokenText", tulis angka/simbol dalam Bahasa Indonesia lisan yang alami untuk TTS (contoh: "dua belas ribuan", "empat koma sembilan", "sepuluh ribu lebih terjual"). Di field layar ("onScreenTitle", "bulletPoints", "priceLabel", "description"), gunakan format angka biasa ("Rp12.349", "4.9").
3. JANGAN pernah ada kata "undefined".
4. Kembalikan objek JSON dengan field root:
   itemId, category, folderName, title, priceDisplay, rating, soldCount, productUrl, affiliateUrl, generatedBy ("qwen2.5_7b_kaggle"), styles (array tepat 3 objek).
5. Nilai wajib untuk 3 style:
   - styles[0]: styleId="gaya1_pov", compositionId="Style1PovUgc", fileSuffix="Gaya1_POV_Storytelling", outputBasename="{basenames['gaya1_pov']}", ttsSpeed=0.97
   - styles[1]: styleId="gaya2_racun", compositionId="Style2FlashPromo", fileSuffix="Gaya2_Racun_Shopee", outputBasename="{basenames['gaya2_racun']}", ttsSpeed=1.07
   - styles[2]: styleId="gaya3_listicle", compositionId="Style3EditorialListicle", fileSuffix="Gaya3_Listicle_3_Alasan", outputBasename="{basenames['gaya3_listicle']}", ttsSpeed=1.01
6. Setiap style harus punya:
   - styleLabel, hookBadge (<=7 kata), priceLabel, socialProofLabel, ctaButtonLabel
   - narrationSegments: array 4 atau 5 objek dengan field: id, role ("hook"|"problem"|"feature"|"proof"|"cta"), spokenText, onScreenTitle, bulletPoints (array 2 string pendek), preferredMedia ("review"|"product_video"|"photo"|"split")
   - description: {{ "title", "caption", "ctaLine", "hashtags", "fullText" }}
"""


def _deterministic_emergency_fallback(product: dict[str, Any]) -> dict[str, Any]:
    """Guaranteed schema-valid fallback if LLM download or generation fails."""
    item_id = str(product.get("itemId", "item"))
    title = str(product.get("title", "Produk Pilihan"))
    short_disp = str(product.get("shortTitle", "Produk Pilihan")).replace("_", " ")
    price = str(product.get("priceDisplay") or "harga promo")
    sold = int(product.get("soldCount") or 0)
    rating = float(product.get("rating") or 4.8)
    social = f"{sold:,}+ Terjual • ★ {rating:.1f}".replace(",", ".") if sold > 0 else f"Rating ★ {rating:.1f}"

    styles = []
    templates = [
        ("gaya1_pov", "POV: Nemu produk paling kepake!", "Cek Keranjang Kiri Bawah", "review"),
        ("gaya2_racun", "STOP SCROLL! Laku ribuan pcs!", "CHECKOUT KERANJANG SEKARANG!", "split"),
        ("gaya3_listicle", f"3 Alasan Wajib Punya {short_disp}", "Save Video & Cek Keranjang", "photo"),
    ]
    for idx, spec in enumerate(STYLE_SPECS):
        sid = spec["styleId"]
        _, hook_badge, cta_btn, pref_mid = templates[idx]
        basename = build_output_basename(item_id, title, spec["fileSuffix"])
        styles.append(
            {
                "styleId": sid,
                "compositionId": spec["compositionId"],
                "styleLabel": spec["styleLabel"],
                "fileSuffix": spec["fileSuffix"],
                "outputBasename": basename,
                "hookBadge": hook_badge,
                "priceLabel": price,
                "socialProofLabel": social,
                "ctaButtonLabel": cta_btn,
                "ttsSpeed": spec["ttsSpeed"],
                "narrationSegments": [
                    {
                        "id": f"{sid}_s1",
                        "role": "hook",
                        "spokenText": f"Kenalan sama {short_disp} yang lagi banyak dicari di Shopee karena praktis banget buat dipakai harian.",
                        "onScreenTitle": hook_badge,
                        "bulletPoints": ["Praktis & berkualitas", social],
                        "preferredMedia": "review",
                    },
                    {
                        "id": f"{sid}_s2",
                        "role": "feature",
                        "spokenText": f"Kualitas bahannya rapi, nyaman dipakai beraktivitas, dan desainnya modern.",
                        "onScreenTitle": f"Keunggulan {short_disp}",
                        "bulletPoints": ["Desain fungsional", "Nyaman dipakai harian"],
                        "preferredMedia": "product_video",
                    },
                    {
                        "id": f"{sid}_s3",
                        "role": "proof",
                        "spokenText": f"Banyak pembeli kasih ulasan positif dengan rating tinggi karena barang sesuai ekspektasi.",
                        "onScreenTitle": f"Review Pembeli {social}",
                        "bulletPoints": ["Ulasan terverifikasi", "Pengiriman cepat"],
                        "preferredMedia": pref_mid,
                    },
                    {
                        "id": f"{sid}_s4",
                        "role": "cta",
                        "spokenText": f"Mumpung promo masih tersedia, langsung cek keranjang kiri bawah sekarang ya.",
                        "onScreenTitle": f"Promo {price}",
                        "bulletPoints": ["Klik keranjang kiri bawah", "Klaim voucher promo"],
                        "preferredMedia": "photo",
                    },
                ],
                "description": {
                    "title": f"{hook_badge} - {short_disp}",
                    "caption": f"Rekomendasi {short_disp} dengan kualitas mantap ({social}). Harga {price}.",
                    "ctaLine": "Cek detail dan varian di keranjang kiri bawah sebelum kehabisan!",
                    "hashtags": "#ShopeeVideo #RacunShopee #SpillShopee #ShopeeHaul #KomisiXTRA",
                    "fullText": f"{hook_badge}\n\n{title}\n{social} | Harga: {price}\n\n👉 Klik keranjang kiri bawah untuk checkout!\n\n#ShopeeVideo #RacunShopee #SpillShopee #ShopeeHaul #KomisiXTRA",
                },
            }
        )

    return {
        "itemId": item_id,
        "category": product.get("category", "Umum"),
        "folderName": product.get("folderName", item_id),
        "title": title,
        "priceDisplay": price,
        "rating": rating,
        "soldCount": sold,
        "productUrl": product.get("productUrl", ""),
        "affiliateUrl": product.get("affiliateUrl", ""),
        "generatedBy": "deterministic_fallback",
        "styles": styles,
    }


def generate_enhanced_scripts_with_qwen(product: dict[str, Any], model_id: str = "Qwen/Qwen2.5-7B-Instruct") -> dict[str, Any]:
    """Generate enhanced 3-style scripts using Qwen2.5-7B-Instruct 4-bit on Kaggle GPU."""
    try:
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
    except Exception as exc:
        print(f"[llm_fallback] Transformers/bitsandbytes unavailable ({exc}); using deterministic fallback.")
        return _deterministic_emergency_fallback(product)

    if not torch.cuda.is_available():
        print("[llm_fallback] CUDA GPU not detected; using deterministic fallback.")
        return _deterministic_emergency_fallback(product)

    model = None
    tokenizer = None
    try:
        print(f"[llm_fallback] Loading {model_id} in 4-bit...")
        bnb_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.float16,
        )
        tokenizer = AutoTokenizer.from_pretrained(model_id)
        model = AutoModelForCausalLM.from_pretrained(
            model_id,
            quantization_config=bnb_config,
            device_map="auto",
        )

        prompt = _build_prompt(product)
        messages = [
            {"role": "system", "content": "Kamu hanya membalas dengan JSON valid tanpa markdown."},
            {"role": "user", "content": prompt},
        ]
        text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = tokenizer([text], return_tensors="pt").to(model.device)
        with torch.no_grad():
            generated_ids = model.generate(
                **inputs,
                max_new_tokens=2200,
                temperature=0.65,
                top_p=0.9,
                do_sample=True,
            )
        trimmed = generated_ids[0][inputs.input_ids.shape[1] :]
        raw = tokenizer.decode(trimmed, skip_special_tokens=True)
        parsed = _extract_json_object(raw)

        # Normalize fixed metadata fields cleanly
        parsed["itemId"] = str(product.get("itemId", ""))
        parsed["category"] = product.get("category", "Umum")
        parsed["folderName"] = product.get("folderName", "")
        parsed["title"] = product.get("title", "")
        parsed["priceDisplay"] = product.get("priceDisplay", "")
        parsed["rating"] = product.get("rating", 4.8)
        parsed["soldCount"] = product.get("soldCount", 0)
        parsed["productUrl"] = product.get("productUrl", "")
        parsed["affiliateUrl"] = product.get("affiliateUrl", "")
        parsed["generatedBy"] = "qwen2.5_7b_kaggle"

        for idx, spec in enumerate(STYLE_SPECS):
            if idx < len(parsed.get("styles", [])):
                st = parsed["styles"][idx]
                st["styleId"] = spec["styleId"]
                st["compositionId"] = spec["compositionId"]
                st["fileSuffix"] = spec["fileSuffix"]
                st["ttsSpeed"] = spec["ttsSpeed"]
                st["outputBasename"] = build_output_basename(
                    parsed["itemId"], parsed["title"], spec["fileSuffix"]
                )

        ok, errs = validate_enhanced_scripts(parsed)
        if not ok:
            print(f"[llm_fallback] Qwen JSON failed validation ({errs[:2]}); using deterministic fallback.")
            return _deterministic_emergency_fallback(product)
        return parsed
    except Exception as exc:
        print(f"[llm_fallback] Qwen error ({exc}); using deterministic fallback.")
        return _deterministic_emergency_fallback(product)
    finally:
        del model
        del tokenizer
        gc.collect()
        try:
            import torch as _t
            if _t.cuda.is_available():
                _t.cuda.empty_cache()
        except Exception:
            pass
