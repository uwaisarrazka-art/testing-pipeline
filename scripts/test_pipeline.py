"""Automated unit and integration tests for scanner, schema validation, and anti-duplicate tracking."""

from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.scan_and_prepare import build_batch_manifest, load_config, save_registry, scan_downloads
from scripts.script_schema import (
    STYLE_SPECS,
    build_output_basename,
    format_description_txt,
    load_and_validate_script_file,
)


def test_scanner_and_skip_no_media() -> None:
    cfg = load_config()
    with tempfile.TemporaryDirectory() as tmp:
        cfg_isolated = dict(cfg)
        cfg_isolated["outputDir"] = str(Path(tmp) / "empty_out")
        reg_path = Path(tmp) / "registry.json"
        res = scan_downloads(
            cfg_isolated, registry_path=reg_path, probe_videos=False, persist_registry=True
        )
        assert res["totalFolders"] >= 10, f"Expected >= 10 folders, got {res['totalFolders']}"
        assert res["countsByStatus"]["pending"] >= 9, f"Expected >= 9 pending, got {res['countsByStatus']}"
        assert res["countsByStatus"]["skipped_no_media"] == 1, f"Expected 1 skipped_no_media, got {res['countsByStatus']}"

        no_media = [p for p in res["products"] if p["itemId"] == "1860906290"]
        assert len(no_media) == 1 and no_media[0]["status"] == "skipped_no_media"

    # Also verify real output/registry state marks Product 1 (18266314619) as rendered
    real_res = scan_downloads(cfg, probe_videos=False, persist_registry=False)
    prod1 = [p for p in real_res["products"] if p["itemId"] == "18266314619"][0]
    assert prod1["status"] == "rendered" and not prod1["eligible"], f"Expected 18266314619 rendered, got {prod1['status']}"
    print("PASS: test_scanner_and_skip_no_media")


def test_product_1_enhanced_scripts_and_descriptions() -> None:
    script_path = PROJECT_ROOT / "state" / "scripts" / "18266314619_scripts_enhanced.json"
    data, errs = load_and_validate_script_file(script_path)
    assert not errs, f"Validation failed: {errs}"
    for style in data["styles"]:
        txt = format_description_txt(data, style)
        assert "undefined" not in txt.lower()
        assert "[DESKRIPSI SIAP UPLOAD" in txt
        assert style["outputBasename"].startswith("18266314619_")
    print("PASS: test_product_1_enhanced_scripts_and_descriptions")


def test_anti_duplicate_registry_and_physical_files() -> None:
    cfg = load_config()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        reg_path = tmp_dir / "registry.json"

        # Case 1: Registry marks 18266314619 as rendered -> scan must skip it
        cfg_case1 = dict(cfg)
        cfg_case1["outputDir"] = str(tmp_dir / "out_case1")
        save_registry(
            reg_path,
            {
                "version": 1,
                "products": {
                    "18266314619": {
                        "category": "Botol_Minum",
                        "status": "rendered",
                        "outputs": ["a.mp4", "b.mp4", "c.mp4"],
                    }
                },
            },
        )
        res = scan_downloads(cfg_case1, registry_path=reg_path, probe_videos=False, persist_registry=False)
        target = [p for p in res["products"] if p["itemId"] == "18266314619"][0]
        assert target["status"] == "rendered" and not target["eligible"]

        manifest = build_batch_manifest(res, limit=1)
        assert manifest["selectedCount"] == 1
        assert manifest["products"][0]["itemId"] != "18266314619", "Rendered product leaked into batch!"

        # Case 2: Fresh registry, but 3 physical MP4 files exist in output -> auto-syncs to rendered and skips!
        reg_path2 = tmp_dir / "registry2.json"
        cfg_copy = dict(cfg)
        cfg_copy["outputDir"] = str(tmp_dir / "out")
        prod_out = Path(cfg_copy["outputDir"]) / target["category"] / target["folderName"]
        prod_out.mkdir(parents=True, exist_ok=True)
        for spec in STYLE_SPECS:
            bn = build_output_basename("18266314619", target["title"], spec["fileSuffix"])
            (prod_out / f"{bn}.mp4").write_bytes(b"0" * (120 * 1024))

        res2 = scan_downloads(cfg_copy, registry_path=reg_path2, probe_videos=False, persist_registry=True)
        target2 = [p for p in res2["products"] if p["itemId"] == "18266314619"][0]
        assert target2["status"] == "rendered" and not target2["eligible"]
        reg_loaded = json.loads(reg_path2.read_text(encoding="utf-8"))
        assert reg_loaded["products"]["18266314619"]["status"] == "rendered"

    print("PASS: test_anti_duplicate_registry_and_physical_files")


def test_voice_pack_and_gh_merge() -> None:
    import subprocess
    import zipfile
    from types import SimpleNamespace
    from scripts.merge_gh_outputs import merge_outputs
    from scripts.voice_pack_manager import cmd_export, cmd_import

    cfg = load_config()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        # 1. Test export using real Sample Suara.mp3 + 18266314619 scripts
        cfg_exp = dict(cfg)
        cfg_exp["stagingDir"] = str(tmp_dir / "staging")
        rc = cmd_export(cfg_exp, SimpleNamespace(product="18266314619", voice=None))
        assert rc == 0
        job_zip = tmp_dir / "staging" / "colab_upload" / "voice_job_18266314619.zip"
        assert job_zip.is_file()
        with zipfile.ZipFile(job_zip, "r") as zf:
            names = set(zf.namelist())
            assert "scripts_enhanced.json" in names
            assert any(n.startswith("ref_audio.") for n in names)

        # 2. Test import using mock 12s MP3 voice pack
        mock_pack_dir = tmp_dir / "mock_pack"
        mock_pack_dir.mkdir()
        script_data = json.loads(
            (PROJECT_ROOT / "state" / "scripts" / "18266314619_scripts_enhanced.json").read_text(encoding="utf-8")
        )
        timings = {
            "version": 1,
            "itemId": "18266314619",
            "backend": "f5_tts_indo_v2 (F5TTS_v1_Base)",
            "fps": 30,
            "styles": {},
        }
        for st in script_data["styles"]:
            sid = st["styleId"]
            mp3_path = mock_pack_dir / f"vo_{sid}.mp3"
            subprocess.run(
                ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", "12.0", "-c:a", "libmp3lame", str(mp3_path)],
                capture_output=True,
                check=True,
            )
            timings["styles"][sid] = {
                "voFilename": mp3_path.name,
                "durationSec": 12.0,
                "durationInFrames": 360,
                "segments": [
                    {
                        "id": f"{sid}_s1",
                        "role": "hook",
                        "startFrame": 0,
                        "durationFrames": 360,
                        "onScreenTitle": "Test",
                        "bulletPoints": ["A", "B"],
                        "preferredMedia": "photo",
                    }
                ],
                "words": [{"text": "Tes", "startFrame": 0, "endFrame": 30}],
            }
        (mock_pack_dir / "voice_timings.json").write_text(json.dumps(timings), encoding="utf-8")
        vp_zip = tmp_dir / "voice_pack_18266314619.zip"
        with zipfile.ZipFile(vp_zip, "w") as zf:
            for f in mock_pack_dir.iterdir():
                zf.write(f, f.name)

        cfg_imp = dict(cfg)
        cfg_imp["stateDir"] = str(tmp_dir / "state")
        cfg_imp["stagingDir"] = str(tmp_dir / "staging2")
        rc2 = cmd_import(cfg_imp, SimpleNamespace(source=str(vp_zip)))
        assert rc2 == 0
        assert (Path(cfg_imp["stateDir"]) / "voices" / "18266314619" / "voice_timings.json").is_file()

        # 3. Test merge_gh_outputs merging 3 per-style reports & verifying 1080x1920 MP4s
        merged_in = tmp_dir / "merged_in"
        (merged_in / "18266314619").mkdir(parents=True)
        for st in script_data["styles"]:
            sid = st["styleId"]
            bn = st["outputBasename"]
            mp4_out = merged_in / "18266314619" / f"{bn}.mp4"
            subprocess.run(
                [
                    "ffmpeg", "-y",
                    "-f", "lavfi", "-i", "color=c=black:s=1080x1920:r=30:d=11.0",
                    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
                    "-t", "11.0", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
                    str(mp4_out),
                ],
                capture_output=True,
                check=True,
            )
            (merged_in / "18266314619" / f"{bn}.txt").write_text("desc", encoding="utf-8")
            (merged_in / f"batch_report_{sid}.json").write_text(
                json.dumps({
                    "mode": "production_render",
                    "styleFilter": sid,
                    "products": [{
                        "itemId": "18266314619",
                        "category": "Botol_Minum",
                        "folderName": script_data["folderName"],
                        "scriptSource": "antigravity_bespoke",
                        "outputs": [{
                            "styleId": sid,
                            "basename": bn,
                            "mp4File": f"18266314619/{bn}.mp4",
                            "txtFile": f"18266314619/{bn}.txt",
                            "durationSec": 11.0,
                            "ttsBackend": "f5_tts_indo_v2",
                        }],
                    }],
                }),
                encoding="utf-8",
            )
            (merged_in / f"descriptions_summary_{sid}.csv").write_text(
                f"itemId,styleId,videoFile\n18266314619,{sid},{bn}.mp4\n",
                encoding="utf-8",
            )

        merged_out = tmp_dir / "final_bundle"
        merged = merge_outputs(merged_in, merged_out)
        assert merged["totalVideosPlanned"] == 3
        assert len(merged["products"][0]["outputs"]) == 3
        assert (merged_out / "descriptions_summary.csv").is_file()

    print("PASS: test_voice_pack_and_gh_merge")


def test_tts_normalizer_and_layout_assignment() -> None:
    from kaggle.pipeline_runner import _resolve_layout_and_backdrop
    from scripts.tts_normalizer import audit_spoken_text, normalize_indonesian_tts_text

    assert "Kedua," in normalize_indonesian_tts_text("02. Ukuran 4 ML dan 2.85gr")
    assert "empat mililiter" in normalize_indonesian_tts_text("Ukuran 4 ML pas banget")
    assert "dua koma delapan lima gram" in normalize_indonesian_tts_text("Netto 2.85gr")
    assert "empat koma sembilan" in normalize_indonesian_tts_text("Rating 4.9")
    assert "be pom" in normalize_indonesian_tts_text("Sudah BPOM dan SPF")
    assert "es pe ef" in normalize_indonesian_tts_text("Sudah BPOM dan SPF")
    assert "tiga in satu" in normalize_indonesian_tts_text("3-in-1 lip serum")
    assert audit_spoken_text("Pertama, ukuran empat mililiter ini ringan banget.") == []
    assert len(audit_spoken_text("02. Ukuran 4ml rating 4.9")) >= 2

    # Ensure 3 styles of same product get 3 distinct backdrops in 0..9 and both layouts
    bgs = set()
    layouts = set()
    for idx, sid in enumerate(["gaya1_pov", "gaya2_racun", "gaya3_listicle"]):
        lm, bg = _resolve_layout_and_backdrop("12302321666", sid, idx, {})
        assert lm in ("fullscreen", "framed")
        assert 0 <= bg <= 9
        bgs.add(bg)
        layouts.add(lm)
    assert len(bgs) == 3, f"Expected 3 distinct backdrops per product, got {bgs}"
    assert len(layouts) == 2, f"Expected both fullscreen and framed per product, got {layouts}"
    print("PASS: test_tts_normalizer_and_layout_assignment")


def main() -> int:
    test_scanner_and_skip_no_media()
    test_product_1_enhanced_scripts_and_descriptions()
    test_anti_duplicate_registry_and_physical_files()
    test_voice_pack_and_gh_merge()
    test_tts_normalizer_and_layout_assignment()
    print("\nALL AUTOMATED TESTS PASSED!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
