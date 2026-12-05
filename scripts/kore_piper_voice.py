"""Permanent Piper Kore (id_ID-kore_affiliate-medium) script export and voice pack import."""

from __future__ import annotations

import json
import re
import shutil
import tempfile
import zipfile
from datetime import datetime
from pathlib import Path
from typing import Any

from scripts.omnitts_voice import master_omnitts_audio
from scripts.scan_and_prepare import scan_downloads
from scripts.script_diversity import audit_batch_diversity
from scripts.script_schema import STYLE_SPECS
from scripts.voice_pack_manager import load_and_validate_script_file, validate_voice_pack_dir

KORE_FORBIDDEN_CHARS = set('%&/@#*_"()[]{}:;—–-+\'')
KORE_FORBIDDEN_ABBREVS = re.compile(
    r"\b(Rp|Dr|dll|dsb|dst|No|Jl|cm|kg|gr|ml|mm|pcs|mAh)\b\.?",
    re.IGNORECASE,
)


def split_kore_sentences(text: str) -> list[str]:
    """Split script text into sentence strings."""
    return [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]


def validate_kore_script_text(item_id: str, style_id: str, text: str) -> list[str]:
    """Validate a single style script against Piper Kore briefing & spelling rules."""
    errors: list[str] = []
    if re.search(r"\d", text):
        errors.append("contains digits")
    bad_chars = [c for c in text if c in KORE_FORBIDDEN_CHARS]
    if bad_chars:
        errors.append(f"forbidden chars: {sorted(set(bad_chars))}")
    if "..." in text:
        errors.append("contains ellipsis")
    if KORE_FORBIDDEN_ABBREVS.search(text):
        matches = KORE_FORBIDDEN_ABBREVS.findall(text)
        errors.append(f"forbidden abbrev/unit: {matches}")
    if text.count("?") > 1:
        errors.append(f"too many '?': {text.count('?')}")
    if text.count("!") > 1:
        errors.append(f"too many '!': {text.count('!')}")

    sentences = split_kore_sentences(text)
    if len(sentences) != 5:
        errors.append(f"sentence count={len(sentences)} (expected 5)")
    for idx, sent in enumerate(sentences, 1):
        words = re.findall(r"[A-Za-zÀ-ÿ]+", sent)
        wc = len(words)
        if wc < 10 or wc > 21:
            errors.append(f"S{idx} word_count={wc} (expected 10-21)")
        if sent.count(",") > 2:
            errors.append(f"S{idx} too many commas ({sent.count(',')})")
        if "?" in sent and idx != 1:
            errors.append(f"S{idx} has '?' outside S1")
        if "!" in sent and idx != 5:
            errors.append(f"S{idx} has '!' outside S5")

    if style_id == "gaya3_listicle" and len(sentences) == 5:
        if not sentences[1].startswith("Pertama,"):
            errors.append("gaya3 S2 missing 'Pertama,'")
        if not sentences[2].startswith("Kedua,"):
            errors.append("gaya3 S3 missing 'Kedua,'")
        if not sentences[3].startswith("Ketiga,"):
            errors.append("gaya3 S4 missing 'Ketiga,'")

    return errors


def _interpolate_words(raw_words: list[dict[str, Any]], dur_frames: int) -> list[dict[str, Any]]:
    """Convert Piper/Whisper word timings and smoothly interpolate any None frames."""
    cleaned = [
        w for w in raw_words
        if str(w.get("word") or w.get("text") or "").strip()
    ]
    words_meta: list[dict[str, Any]] = []
    total = len(cleaned)
    for idx, w in enumerate(cleaned):
        txt = str(w.get("word") or w.get("text") or "").strip()
        sf_val = w.get("startFrame")
        ef_val = w.get("endFrame")
        if sf_val is not None and ef_val is not None:
            sf_i = int(sf_val)
            ef_i = max(sf_i + 1, int(ef_val))
        else:
            prev_end = words_meta[-1]["endFrame"] if words_meta else 0
            next_start = dur_frames
            gap_count = 1
            for j in range(idx + 1, total):
                if cleaned[j].get("startFrame") is not None:
                    next_start = int(cleaned[j]["startFrame"])
                    break
                gap_count += 1
            span = max(gap_count * 2, next_start - prev_end)
            step = max(2, span // gap_count)
            sf_i = prev_end
            ef_i = max(sf_i + 1, min(dur_frames, sf_i + step))
        words_meta.append({"text": txt, "startFrame": sf_i, "endFrame": ef_i})
    return words_meta


def export_kore_jobs(
    cfg: dict[str, Any],
    *,
    product_id: str | None = None,
    all_pending: bool = False,
    limit: int | None = None,
    force_voices: bool = False,
    allow_diversity_warnings: bool = False,
    out_dir: Path | None = None,
) -> dict[str, Any]:
    """Export validated 5-sentence Kore-safe .txt scripts and zip for the Piper Kore VO agent."""
    scripts_dir = Path(cfg["stateDir"]) / "scripts"
    voices_root = Path(cfg["stateDir"]) / "voices"

    if product_id:
        candidate_ids = [str(product_id)]
    elif all_pending:
        scan_res = scan_downloads(cfg, probe_videos=False, persist_registry=False)
        candidate_ids = [
            str(p["itemId"])
            for p in scan_res["products"]
            if p["eligible"] and p["hasEnhancedScripts"]
        ]
    else:
        raise ValueError("Pass --product <itemId> or --all-pending.")

    pending_ids: list[str] = []
    skipped_existing: list[str] = []
    for iid in candidate_ids:
        vdir = voices_root / iid
        if not force_voices and (vdir / "voice_timings.json").is_file():
            try:
                validate_voice_pack_dir(vdir, expected_item_id=iid)
                skipped_existing.append(iid)
                continue
            except Exception:
                pass
        pending_ids.append(iid)

    if skipped_existing:
        print(f"[kore-export] Skipped {len(skipped_existing)} product(s) with valid voice packs.")
    if limit is not None and limit > 0:
        pending_ids = pending_ids[:limit]
    if not pending_ids:
        print("[kore-export] Nothing to export.")
        return {"exported": [], "zipPath": None}

    payloads: list[dict[str, Any]] = []
    for iid in pending_ids:
        sp = scripts_dir / f"{iid}_scripts_enhanced.json"
        payload, errs = load_and_validate_script_file(sp)
        if errs:
            raise ValueError(f"Script validation errors for {iid}: {errs}")
        payloads.append(payload)

    v4_payloads = [p for p in payloads if "v4" in str(p.get("generatedBy", "")).lower()]
    if v4_payloads and not allow_diversity_warnings:
        div_report = audit_batch_diversity(v4_payloads)
        if not div_report["passed"]:
            raise ValueError(f"Batch diversity gate failed: {div_report['errors']}")

    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    job_dir = Path(out_dir) if out_dir else (Path(cfg["stagingDir"]) / "kore_jobs" / f"wave_{stamp}")
    txt_dir = job_dir / "scripts_txt"
    txt_dir.mkdir(parents=True, exist_ok=True)

    kore_errors: list[str] = []
    exported_files: list[Path] = []
    for payload in payloads:
        iid = str(payload["itemId"])
        for st in payload["styles"]:
            sid = st["styleId"]
            full_text = " ".join(str(seg["spokenText"]).strip() for seg in st["narrationSegments"])
            k_errs = validate_kore_script_text(iid, sid, full_text)
            if k_errs:
                kore_errors.append(f"{iid}__{sid}: " + "; ".join(k_errs))
            out_txt = txt_dir / f"{iid}__{sid}.txt"
            out_txt.write_text(full_text + "\n", encoding="utf-8")
            exported_files.append(out_txt)

    if kore_errors:
        raise ValueError("Kore script validation failed:\n - " + "\n - ".join(kore_errors))

    zip_path = job_dir / f"kore_scripts_{len(payloads)}prod_{len(exported_files)}txt.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(exported_files):
            zf.write(f, arcname=f.name)

    print(f"[kore-export] Exported {len(payloads)} product(s) ({len(exported_files)} .txt) -> {zip_path}")
    return {"exported": pending_ids, "zipPath": str(zip_path), "txtDir": str(txt_dir)}


def import_kore_outputs(
    cfg: dict[str, Any],
    source: Path,
    *,
    trim_silence: bool = False,
) -> dict[str, Any]:
    """Import Piper Kore .zip or folder (<itemId>__<styleId>.wav + .wav.timings.json), master to -11.5 LUFS, and validate."""
    src_path = Path(source)
    if not src_path.exists():
        raise FileNotFoundError(f"Source not found: {src_path}")

    scripts_dir = Path(cfg["stateDir"]) / "scripts"
    voices_root = Path(cfg["stateDir"]) / "voices"
    voices_root.mkdir(parents=True, exist_ok=True)

    tmp_root = Path(tempfile.mkdtemp(prefix="kore_import_"))
    try:
        work_dir = tmp_root / "extracted"
        if src_path.is_file() and src_path.suffix.lower() == ".zip":
            work_dir.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(src_path, "r") as zf:
                zf.extractall(work_dir)
        else:
            work_dir = src_path

        grouped: dict[str, dict[str, tuple[Path, Path]]] = {}
        for wav in sorted(work_dir.rglob("*.wav")):
            stem = wav.stem
            if "__" not in stem:
                continue
            item_id, style_id = stem.split("__", 1)
            tim_path = wav.with_name(f"{wav.name}.timings.json")
            if not tim_path.is_file():
                continue
            grouped.setdefault(item_id, {})[style_id] = (wav, tim_path)

        if not grouped:
            raise RuntimeError(f"No <itemId>__<styleId>.wav + .wav.timings.json pairs found in {src_path}")

        imported: list[str] = []
        skipped: list[str] = []

        for item_id, style_map in sorted(grouped.items()):
            missing = [s["styleId"] for s in STYLE_SPECS if s["styleId"] not in style_map]
            if missing:
                print(f"[kore-import] Skipping {item_id}: missing styles {missing}")
                skipped.append(item_id)
                continue

            sp = scripts_dir / f"{item_id}_scripts_enhanced.json"
            payload, errs = load_and_validate_script_file(sp)
            if errs:
                raise ValueError(f"Script validation failed for {item_id}: {errs}")

            pack_tmp = tmp_root / "packs" / item_id
            pack_tmp.mkdir(parents=True, exist_ok=True)
            styles_meta: dict[str, Any] = {}

            for style_obj in payload["styles"]:
                sid = style_obj["styleId"]
                raw_wav, tim_path = style_map[sid]
                raw_tim = json.loads(tim_path.read_text(encoding="utf-8"))

                dst_mp3 = pack_tmp / f"vo_{sid}.mp3"
                dur_sec = master_omnitts_audio(raw_wav, dst_mp3, trim_silence=trim_silence)
                fps = int(raw_tim.get("fps") or 30)
                dur_frames = max(1, int(round(dur_sec * fps)))

                piper_sents = raw_tim.get("sentences", [])
                script_segs = style_obj["narrationSegments"]
                if len(piper_sents) != len(script_segs):
                    raise ValueError(
                        f"{item_id}/{sid}: sentence count mismatch (piper={len(piper_sents)} vs script={len(script_segs)})"
                    )

                segs_meta = []
                for seg_i, s_obj in enumerate(script_segs):
                    ps = piper_sents[seg_i]
                    sf = int(ps["startFrame"])
                    ef = int(ps["endFrame"])
                    if seg_i == len(script_segs) - 1:
                        ef = max(ef, dur_frames)
                    segs_meta.append({
                        "id": s_obj["id"],
                        "role": s_obj["role"],
                        "startFrame": sf,
                        "durationFrames": max(1, ef - sf),
                        "onScreenTitle": s_obj["onScreenTitle"],
                        "bulletPoints": s_obj["bulletPoints"],
                        "preferredMedia": s_obj["preferredMedia"],
                    })

                words_meta = _interpolate_words(raw_tim.get("words", []), dur_frames)
                styles_meta[sid] = {
                    "voFilename": dst_mp3.name,
                    "durationSec": round(dur_sec, 3),
                    "durationInFrames": dur_frames,
                    "segments": segs_meta,
                    "words": words_meta,
                }

            timings_payload = {
                "version": 3,
                "itemId": item_id,
                "backend": "piper_kore_finetune",
                "voice": "Kore",
                "fps": 30,
                "styles": styles_meta,
            }
            (pack_tmp / "voice_timings.json").write_text(
                json.dumps(timings_payload, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            validate_voice_pack_dir(pack_tmp, expected_item_id=item_id)

            dest_dir = voices_root / item_id
            if dest_dir.exists():
                shutil.rmtree(dest_dir)
            shutil.copytree(pack_tmp, dest_dir)
            imported.append(item_id)
            print(f"[kore-import] Validated & saved Piper Kore voice pack -> {dest_dir}")

        print(f"[kore-import] Imported {len(imported)} voice pack(s), skipped={len(skipped)}")
        return {"imported": imported, "skipped": skipped}
    finally:
        shutil.rmtree(tmp_root, ignore_errors=True)
