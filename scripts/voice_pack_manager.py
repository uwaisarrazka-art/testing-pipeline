"""Export single or batch voice generation jobs for Google Colab (F5-TTS-Indo) and import finished voice_pack zip(s) locally."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.scan_and_prepare import load_config, scan_downloads
from scripts.script_diversity import audit_batch_diversity
from scripts.script_schema import STYLE_SPECS, load_and_validate_script_file

AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".ogg", ".flac"}
MIN_ASR_SIMILARITY = 0.72


def _probe_audio_duration(audio_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    try:
        return float((res.stdout or "0").strip() or 0.0)
    except ValueError:
        return 0.0


def _find_voice_sample(assets_dir: Path, explicit_voice: Path | None = None) -> tuple[Path, Path | None]:
    if explicit_voice is not None:
        if not explicit_voice.is_file():
            raise FileNotFoundError(f"Voice sample not found: {explicit_voice}")
        txt = explicit_voice.with_suffix(".txt")
        return explicit_voice, (txt if txt.is_file() else None)

    voices_dir = assets_dir / "voices"
    if not voices_dir.is_dir():
        raise FileNotFoundError(f"Voices directory not found: {voices_dir}")

    preferred = ["ref_kore_trimmed.wav", "ref.wav", "Sample Suara.mp3", "ref.mp3"]
    for name in preferred:
        cand = voices_dir / name
        if cand.is_file():
            txt = cand.with_suffix(".txt")
            if not txt.is_file() and (voices_dir / "ref.txt").is_file():
                txt = voices_dir / "ref.txt"
            return cand, (txt if txt.is_file() else None)

    audio_files = sorted(
        [p for p in voices_dir.iterdir() if p.is_file() and p.suffix.lower() in AUDIO_EXTS],
        key=lambda p: p.name.lower(),
    )
    if not audio_files:
        raise FileNotFoundError(f"No reference audio file found in {voices_dir}")

    chosen = audio_files[0]
    txt = chosen.with_suffix(".txt")
    if not txt.is_file() and (voices_dir / "ref.txt").is_file():
        txt = voices_dir / "ref.txt"
    return chosen, (txt if txt.is_file() else None)


def _resolve_target_item_id(cfg: dict[str, Any], requested_id: str | None) -> str:
    if requested_id:
        return str(requested_id).strip()
    scripts_dir = Path(cfg["stateDir"]) / "scripts"
    scan_res = scan_downloads(cfg, probe_videos=False, persist_registry=False)
    for prod in scan_res["products"]:
        if prod["eligible"] and prod["hasEnhancedScripts"]:
            return prod["itemId"]
    if scripts_dir.is_dir():
        files = sorted(scripts_dir.glob("*_scripts_enhanced.json"))
        if files:
            return files[0].name.split("_scripts_enhanced.json", 1)[0]
    raise RuntimeError("No product with scripts_enhanced.json found. Pass --product <itemId>.")


def validate_voice_pack_dir(pack_dir: Path, expected_item_id: str | None = None) -> dict[str, Any]:
    timings_path = pack_dir / "voice_timings.json"
    if not timings_path.is_file():
        raise FileNotFoundError(f"voice_timings.json missing in {pack_dir}")

    data = json.loads(timings_path.read_text(encoding="utf-8"))
    item_id = str(data.get("itemId") or "").strip()
    if not item_id:
        raise ValueError("voice_timings.json missing 'itemId'.")
    if expected_item_id and item_id != str(expected_item_id):
        raise ValueError(f"Voice pack itemId '{item_id}' does not match expected '{expected_item_id}'.")

    styles = data.get("styles", {})
    for spec in STYLE_SPECS:
        sid = spec["styleId"]
        if sid not in styles:
            raise ValueError(f"voice_timings.json missing style '{sid}'.")
        st = styles[sid]
        vo_name = st.get("voFilename", "")
        vo_path = pack_dir / vo_name
        if not vo_name or not vo_path.is_file():
            raise FileNotFoundError(f"Missing voiceover file for {sid}: {vo_path}")
        dur = _probe_audio_duration(vo_path)
        if dur < 10.0:
            raise ValueError(f"Voiceover audio {vo_name} too short ({dur:.2f}s < 10s).")
        if not st.get("segments") or not st.get("words"):
            raise ValueError(f"Style '{sid}' missing segments or aligned words.")
        wps = len(st["words"]) / max(1.0, dur)
        if wps > 4.0:
            raise ValueError(
                f"Voiceover {vo_name} speaks abnormally fast ({wps:.2f} words/sec, {len(st['words'])} words in {dur:.2f}s) — "
                f"likely ref_audio vs ref_text mismatch! Re-run TTS notebook."
            )
        asr_sim = st.get("asrSimilarity")
        if asr_sim is not None and float(asr_sim) < MIN_ASR_SIMILARITY:
            raise ValueError(
                f"Voiceover {vo_name} failed ASR pronunciation similarity check ({float(asr_sim):.3f} < {MIN_ASR_SIMILARITY}) "
                f"for {item_id}/{sid} — likely mangled/mispronounced words! Re-run TTS."
            )
    return data


def cmd_export(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    voice_file, voice_txt = _find_voice_sample(Path(cfg["assetsDir"]), args.voice)
    voice_dur = _probe_audio_duration(voice_file)
    if voice_dur < 1.5:
        raise ValueError(f"Reference voice sample too short ({voice_dur:.2f}s): {voice_file}")

    out_dir = Path(cfg["stagingDir"]) / "colab_upload"
    out_dir.mkdir(parents=True, exist_ok=True)
    scripts_dir = Path(cfg["stateDir"]) / "scripts"

    if getattr(args, "all_pending", False):
        scan_res = scan_downloads(cfg, probe_videos=False, persist_registry=False)
        candidates = [
            str(p["itemId"])
            for p in scan_res["products"]
            if p["eligible"] and p["hasEnhancedScripts"]
        ]
        if not candidates:
            raise RuntimeError("No eligible pending products with enhanced scripts found.")

        voices_root = Path(cfg["stateDir"]) / "voices"
        force_voices = getattr(args, "force_voices", False)
        skipped_existing: list[str] = []
        pending_ids: list[str] = []
        for iid in candidates:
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
            print(
                f"[export-batch] Skipped {len(skipped_existing)} product(s) with existing valid voice packs "
                f"(use --force-voices to override)."
            )

        limit = getattr(args, "limit", None)
        if limit is not None and limit > 0:
            pending_ids = pending_ids[:limit]

        if not pending_ids:
            print("[export-batch] All pending products already have validated voice packs. Nothing to export.")
            return 0

        validated_scripts: list[tuple[str, Path]] = []
        v4_payloads: list[dict[str, Any]] = []
        for iid in pending_ids:
            sp = scripts_dir / f"{iid}_scripts_enhanced.json"
            payload, errs = load_and_validate_script_file(sp)
            if errs:
                raise ValueError(f"Script validation errors for {iid}: {errs}")
            validated_scripts.append((iid, sp))
            if "v4" in str(payload.get("generatedBy", "")).lower():
                v4_payloads.append(payload)

        if v4_payloads and not getattr(args, "allow_diversity_warnings", False):
            div_res = audit_batch_diversity(v4_payloads)
            if not div_res["passed"]:
                preview = "\n".join(f"  - {e}" for e in div_res["errors"][:15])
                raise ValueError(
                    f"Batch diversity gate blocked v4 export ({len(div_res['errors'])} violation(s)):\n{preview}"
                )

        zip_path = out_dir / f"voice_job_batch_{len(validated_scripts)}products.zip"
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for iid, sp in validated_scripts:
                zf.write(sp, f"scripts/{sp.name}")
            zf.write(voice_file, f"ref_audio{voice_file.suffix.lower()}")
            if voice_txt is not None:
                zf.write(voice_txt, "ref.txt")

        print(f"[export-batch] Created Colab batch job -> {zip_path} ({zip_path.stat().st_size / 1024:.1f} KB)")
        print(f"[export-batch] Included {len(validated_scripts)} products ({len(validated_scripts)*3} voiceovers):")
        for iid, sp in validated_scripts:
            print(f"  - {iid}: {sp.name}")
        print(f"[export-batch] Included voice: {voice_file.name} ({voice_dur:.2f}s)")
        return 0

    item_id = _resolve_target_item_id(cfg, args.product)
    script_path = scripts_dir / f"{item_id}_scripts_enhanced.json"
    if not script_path.is_file():
        raise FileNotFoundError(f"Enhanced script file not found: {script_path}")

    _, errs = load_and_validate_script_file(script_path)
    if errs:
        raise ValueError(f"Script validation errors for {item_id}: {errs}")

    zip_path = out_dir / f"voice_job_{item_id}.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(script_path, "scripts_enhanced.json")
        zf.write(voice_file, f"ref_audio{voice_file.suffix.lower()}")
        if voice_txt is not None:
            zf.write(voice_txt, "ref.txt")

    print(f"[export] Created Colab upload job -> {zip_path} ({zip_path.stat().st_size / 1024:.1f} KB)")
    print(f"[export] Included script  : {script_path.name}")
    print(f"[export] Included voice   : {voice_file.name} ({voice_dur:.2f}s)")
    if voice_txt:
        print(f"[export] Included ref.txt : {voice_txt.name}")
    return 0


def cmd_import(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    src = Path(args.source)
    if not src.exists():
        raise FileNotFoundError(f"Voice pack path not found: {src}")

    tmp_extract = Path(cfg["stagingDir"]) / "_voice_import_tmp"
    if tmp_extract.exists():
        shutil.rmtree(tmp_extract)
    tmp_extract.mkdir(parents=True, exist_ok=True)

    try:
        if src.is_file() and src.suffix.lower() == ".zip":
            with zipfile.ZipFile(src, "r") as zf:
                zf.extractall(tmp_extract)
            src_dir = tmp_extract
        elif src.is_dir():
            src_dir = src
        else:
            raise ValueError(f"Expected .zip file or directory, got: {src}")

        timings_candidates = sorted(src_dir.rglob("voice_timings.json"))
        if not timings_candidates:
            raise FileNotFoundError(f"voice_timings.json not found inside {src}")

        imported_count = 0
        for tpath in timings_candidates:
            pack_root = tpath.parent
            data = validate_voice_pack_dir(pack_root)
            item_id = str(data["itemId"])
            dest_dir = Path(cfg["stateDir"]) / "voices" / item_id
            if dest_dir.exists():
                shutil.rmtree(dest_dir)
            shutil.copytree(pack_root, dest_dir)
            imported_count += 1
            print(f"[import] Validated & saved voice pack for {item_id} -> {dest_dir}")
            for sid, info in data["styles"].items():
                sim_part = f", asr={info['asrSimilarity']:.3f}" if info.get("asrSimilarity") is not None else ""
                print(f"  - {sid}: {info['voFilename']} ({info['durationSec']}s, {len(info['words'])} words{sim_part})")

        print(f"[import] Total imported voice packs: {imported_count}")
        return 0
    finally:
        if tmp_extract.exists():
            shutil.rmtree(tmp_extract, ignore_errors=True)


def cmd_status(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    scan_res = scan_downloads(cfg, probe_videos=False, persist_registry=False)
    voices_root = Path(cfg["stateDir"]) / "voices"
    pending = [p for p in scan_res["products"] if p["eligible"]]
    has_scripts = [p for p in pending if p["hasEnhancedScripts"]]
    voiced_valid: list[str] = []
    needs_tts: list[str] = []

    for p in has_scripts:
        iid = str(p["itemId"])
        vdir = voices_root / iid
        if (vdir / "voice_timings.json").is_file():
            try:
                validate_voice_pack_dir(vdir, expected_item_id=iid)
                voiced_valid.append(iid)
                continue
            except Exception:
                pass
        needs_tts.append(iid)

    print(
        f"\nVoice Pack Status: pending={len(pending)}, scripts_ready={len(has_scripts)}, "
        f"voiced_valid={len(voiced_valid)}, needs_tts={len(needs_tts)}, "
        f"needs_scripts={len(pending) - len(has_scripts)}"
    )
    if needs_tts:
        print("Needs TTS:", ", ".join(needs_tts[:20]) + (" ..." if len(needs_tts) > 20 else ""))
    if voiced_valid:
        print("Ready to stage:", ", ".join(voiced_valid[:20]) + (" ..." if len(voiced_valid) > 20 else ""))
    print()
    return 0


def cmd_export_kore(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    from scripts.kore_piper_voice import export_kore_jobs

    export_kore_jobs(
        cfg,
        product_id=args.product,
        all_pending=bool(args.all_pending),
        limit=args.limit,
        force_voices=bool(args.force_voices),
        allow_diversity_warnings=bool(args.allow_diversity_warnings),
        out_dir=args.out_dir,
    )
    return 0


def cmd_import_kore(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    from scripts.kore_piper_voice import import_kore_outputs

    import_kore_outputs(
        cfg,
        Path(args.source),
        trim_silence=bool(args.trim_silence),
    )
    return 0


def cmd_export_omnitts(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    from scripts.omnitts_voice import export_omnitts_jobs

    export_omnitts_jobs(
        cfg,
        product_id=args.product,
        all_pending=bool(args.all_pending),
        limit=args.limit,
        force_voices=bool(args.force_voices),
        allow_diversity_warnings=bool(args.allow_diversity_warnings),
        out_dir=args.out_dir,
        voice=args.voice_name,
        site=args.site,
    )
    return 0


def cmd_import_omnitts(cfg: dict[str, Any], args: argparse.Namespace) -> int:
    from scripts.omnitts_voice import import_omnitts_outputs

    import_omnitts_outputs(
        cfg,
        Path(args.source),
        whisper_model_name=args.whisper_model,
        use_whisper=not bool(args.no_whisper),
        trim_silence=not bool(args.no_trim),
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Manage OmniTTS Engine (Kore) and legacy voice packs.")
    parser.add_argument("--config", type=Path, default=None, help="Path to config.json")
    sub = parser.add_subparsers(dest="command", required=True)

    p_ke = sub.add_parser("export-kore", help="Export Kore-safe 5-sentence .txt scripts + zip for Piper Kore VO")
    p_ke.add_argument("--product", type=str, default=None, help="Target itemId")
    p_ke.add_argument("--all-pending", action="store_true", help="Export all eligible pending products")
    p_ke.add_argument("--limit", type=int, default=None, help="Optional max products per wave")
    p_ke.add_argument("--force-voices", action="store_true", help="Include products with existing valid voice packs")
    p_ke.add_argument("--allow-diversity-warnings", action="store_true", help="Bypass v4 batch diversity gate (debug only)")
    p_ke.add_argument("--out-dir", type=Path, default=None, help="Optional custom output directory")

    p_ki = sub.add_parser("import-kore", help="Master (-11.5 LUFS) and import Piper Kore voice_pack zip or folder")
    p_ki.add_argument("source", type=str, help="Path to voice_pack_piper_kore*.zip or extracted folder")
    p_ki.add_argument("--trim-silence", action="store_true", help="Apply start/end silence trim before mastering")

    p_oe = sub.add_parser("export-omnitts", help="Export per-style .txt scripts for OmniTTS Engine (Kore)")
    p_oe.add_argument("--product", type=str, default=None, help="Target itemId")
    p_oe.add_argument("--all-pending", action="store_true", help="Export all eligible pending products")
    p_oe.add_argument("--limit", type=int, default=None, help="Optional max products per wave (e.g. 10 or 15)")
    p_oe.add_argument("--force-voices", action="store_true", help="Include products that already have validated voice packs")
    p_oe.add_argument("--allow-diversity-warnings", action="store_true", help="Bypass v4 batch diversity gate (debug only)")
    p_oe.add_argument("--out-dir", type=Path, default=None, help="Optional custom output directory for .txt scripts")
    p_oe.add_argument("--voice-name", type=str, default="Kore", help="OmniTTS voice name (default: Kore)")
    p_oe.add_argument("--site", type=str, default="aistudio_live", help="OmniTTS Live site (aistudio_live or gemini_web)")

    p_oi = sub.add_parser("import-omnitts", help="Master (-11.5 LUFS), align with Whisper, and import OmniTTS audio folder")
    p_oi.add_argument("source", type=str, help="Path to OmniTTS output folder containing <itemId>__<styleId>.mp3")
    p_oi.add_argument("--whisper-model", type=str, default="small", help="faster-whisper model size (default: small)")
    p_oi.add_argument("--no-whisper", action="store_true", help="Use proportional alignment instead of Whisper")
    p_oi.add_argument("--no-trim", action="store_true", help="Skip start/end silence trim")

    p_exp = sub.add_parser("export", help="Legacy: export scripts + voice sample zip for Colab")
    p_exp.add_argument("--product", type=str, default=None, help="Target itemId")
    p_exp.add_argument("--all-pending", action="store_true", help="Bundle eligible pending products into one batch zip")
    p_exp.add_argument("--limit", type=int, default=None, help="Optional max products per wave (e.g. 10 or 15)")
    p_exp.add_argument("--force-voices", action="store_true", help="Include products that already have validated voice packs")
    p_exp.add_argument("--allow-diversity-warnings", action="store_true", help="Bypass v4 batch diversity gate (debug only)")
    p_exp.add_argument("--voice", type=Path, default=None, help="Explicit path to reference voice audio")

    p_imp = sub.add_parser("import", help="Import finished voice_pack zip or folder")
    p_imp.add_argument("source", type=str, help="Path to voice_pack_*.zip or extracted folder")

    sub.add_parser("status", help="Show pending scripts vs validated voice packs")

    args = parser.parse_args()
    cfg = load_config(args.config)

    if args.command == "export-kore":
        return cmd_export_kore(cfg, args)
    if args.command == "import-kore":
        return cmd_import_kore(cfg, args)
    if args.command == "export-omnitts":
        return cmd_export_omnitts(cfg, args)
    if args.command == "import-omnitts":
        return cmd_import_omnitts(cfg, args)
    if args.command == "export":
        return cmd_export(cfg, args)
    if args.command == "import":
        return cmd_import(cfg, args)
    if args.command == "status":
        return cmd_status(cfg, args)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
