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
        tmp_dir = Path(tmp)
        dl_dir = tmp_dir / "downloads"
        # Product A: has photo media -> pending
        p_ok = dl_dir / "CatTest" / "1000001_Produk_Bagus"
        (p_ok / "produk").mkdir(parents=True)
        (p_ok / "produk" / "p1.jpg").write_bytes(b"jpgdata")
        (p_ok / "product_info.json").write_text(
            json.dumps({"itemId": "1000001", "shopId": "5001", "title": "Produk Bagus Banget"}),
            encoding="utf-8",
        )
        # Product B: no media -> skipped_no_media
        p_empty = dl_dir / "CatTest" / "1860906290_No_Media"
        p_empty.mkdir(parents=True)
        (p_empty / "product_info.json").write_text(
            json.dumps({"itemId": "1860906290", "shopId": "5002", "title": "Produk Tanpa Media"}),
            encoding="utf-8",
        )

        cfg_isolated = dict(cfg)
        cfg_isolated["sourceDownloadsDir"] = str(dl_dir)
        cfg_isolated["outputDir"] = str(tmp_dir / "empty_out")
        cfg_isolated["stateDir"] = str(tmp_dir / "state")
        reg_path = tmp_dir / "registry.json"
        res = scan_downloads(
            cfg_isolated, registry_path=reg_path, probe_videos=False, persist_registry=True
        )
        assert res["totalFolders"] == 2, f"Expected 2 folders, got {res['totalFolders']}"
        assert res["countsByStatus"]["pending"] == 1, f"Expected 1 pending, got {res['countsByStatus']}"
        assert res["countsByStatus"]["skipped_no_media"] == 1, f"Expected 1 skipped_no_media, got {res['countsByStatus']}"

        no_media = [p for p in res["products"] if p["itemId"] == "1860906290"]
        assert len(no_media) == 1 and no_media[0]["status"] == "skipped_no_media"

    # Also verify real sourceDownloadsDir scans cleanly
    real_res = scan_downloads(cfg, probe_videos=False, persist_registry=False)
    assert real_res["totalFolders"] >= 1, "Expected at least 1 product in sourceDownloadsDir"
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
        dl_dir = tmp_dir / "downloads"
        for iid, title in [("18266314619", "Botol Minum Lion Star Sport"), ("18266314620", "Botol Minum Kedua")]:
            pdir = dl_dir / "Botol_Minum" / f"{iid}_Folder"
            (pdir / "produk").mkdir(parents=True)
            (pdir / "produk" / "p1.jpg").write_bytes(b"jpgdata")
            (pdir / "product_info.json").write_text(
                json.dumps({"itemId": iid, "shopId": "30532109", "title": title}),
                encoding="utf-8",
            )

        reg_path = tmp_dir / "registry.json"

        # Case 1: Registry marks 18266314619 as rendered -> scan must skip it
        cfg_case1 = dict(cfg)
        cfg_case1["sourceDownloadsDir"] = str(dl_dir)
        cfg_case1["outputDir"] = str(tmp_dir / "out_case1")
        cfg_case1["stateDir"] = str(tmp_dir / "state")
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
        cfg_copy = dict(cfg_case1)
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
            (merged_in / "18266314619" / f"{bn}.json").write_text(
                json.dumps(
                    {
                        "item_id": "18266314619",
                        "shop_id": "297682305",
                        "product_title": script_data["title"],
                        "product_url": "https://shopee.co.id/product/297682305/18266314619",
                        "affiliate_url": "",
                        "caption": "Botol minum praktis buat harian. Cek keranjang kiri bawah!",
                        "hashtags": "#ShopeeVideo #RacunShopee",
                        "style_id": sid,
                        "category": "Botol_Minum",
                        "video_file": f"{bn}.mp4",
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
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
                            "jsonFile": f"18266314619/{bn}.json",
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
        for out_entry in merged["products"][0]["outputs"]:
            assert out_entry.get("jsonFile", "").endswith(".json")
            assert (merged_out / out_entry["jsonFile"]).is_file(), f"Missing merged sidecar: {out_entry['jsonFile']}"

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

    # Ensure 3 styles of same product get 3 distinct backdrops in 0..5 and default to framed
    bgs = set()
    layouts = set()
    for idx, sid in enumerate(["gaya1_pov", "gaya2_racun", "gaya3_listicle"]):
        lm, bg = _resolve_layout_and_backdrop("12302321666", sid, idx, {})
        assert lm == "framed", f"Expected framed default layout, got {lm}"
        assert 0 <= bg <= 5
        bgs.add(bg)
        layouts.add(lm)
    assert len(bgs) == 3, f"Expected 3 distinct backdrops per product, got {bgs}"
    assert layouts == {"framed"}, f"Expected framed layout set, got {layouts}"
    print("PASS: test_tts_normalizer_and_layout_assignment")


def test_shopee_sidecar_and_cumulative_manifests() -> None:
    import csv
    import shutil
    import subprocess
    from scripts.kaggle_runner import _ingest_output_dir
    from scripts.shopee_manifest import (
        MANIFEST_COLUMNS,
        MANIFEST_FILENAME,
        SIDECAR_KEYS,
        build_canonical_product_url,
        build_clean_shopee_caption,
        build_video_sidecar,
        extract_shop_and_item_id,
        write_video_sidecar,
    )

    # 1. Shop & item ID extraction + canonical URL
    assert extract_shop_and_item_id(
        "https://shopee.co.id/Produk-Test-i.121802576.2873448387?extraParams=abc",
        explicit_shop_id="",
        explicit_item_id="2873448387",
    ) == ("121802576", "2873448387")
    assert extract_shop_and_item_id(
        "https://shopee.co.id/product/998877/112233?sp_atk=xyz",
    ) == ("998877", "112233")
    assert (
        build_canonical_product_url("121802576", "2873448387", "https://shopee.co.id/foo")
        == "https://shopee.co.id/product/121802576/2873448387"
    )
    assert (
        build_canonical_product_url("", "", "https://shopee.co.id/Custom-Slug?extraParams=123#frag")
        == "https://shopee.co.id/Custom-Slug"
    )

    # 2. Clean caption: no raw URLs, no hashtags, CTA preserved, <= 220 chars
    cap = build_clean_shopee_caption(
        caption=(
            "Spill jujur BIOAQUA Lip Serum dengan nama produk super panjang banget "
            "yang kalau ditulis semua di deskripsi bakal kepanjangan https://shopee.co.id/foo-i.1.2?x=1 #bioaqua #lipserum "
            "melembapkan bibir kering seharian penuh tanpa lengket dan bikin warna pink natural merona"
        ),
        cta_line="Cek keranjang kiri bawah sekarang! #racunshopee",
    )
    assert "http" not in cap.lower() and "shopee.co.id" not in cap.lower()
    assert "#" not in cap
    assert "Cek keranjang kiri bawah sekarang!" in cap
    assert len(cap) <= 220, f"Caption exceeded 220 chars: {len(cap)}"

    # 3. Build sidecar JSON using real 12302321666_scripts_enhanced.json + mock product_info.json
    real_script = json.loads(
        (PROJECT_ROOT / "state" / "scripts" / "12302321666_scripts_enhanced.json").read_text(encoding="utf-8")
    )
    mock_product_info = {
        "itemId": "12302321666",
        "shopId": "297682305",
        "title": "BIOAQUA Moist & Protective Lip Serum Original Asli",
        "productUrl": "https://shopee.co.id/BIOAQUA-i.297682305.12302321666?extraParams=xyz",
        "affiliateUrl": "https://s.shopee.co.id/affil123",
    }
    sidecar = build_video_sidecar(
        {
            "itemId": "12302321666",
            "category": "lip_serum_pelembab_bibir_gelap_berubah_p",
            "title": "Clickbait Fallback Should Not Override",
        },
        real_script["styles"][0],
        product_info=mock_product_info,
    )
    assert tuple(sidecar.keys()) == SIDECAR_KEYS
    assert sidecar["item_id"] == "12302321666"
    assert sidecar["shop_id"] == "297682305"
    assert sidecar["product_title"] == "BIOAQUA Moist & Protective Lip Serum Original Asli"
    assert sidecar["product_url"] == "https://shopee.co.id/product/297682305/12302321666"
    assert sidecar["affiliate_url"] == "https://s.shopee.co.id/affil123"
    assert sidecar["style_id"] == "gaya1_pov"
    assert sidecar["category"] == "lip_serum_pelembab_bibir_gelap_berubah_p"
    assert sidecar["video_file"].endswith(".mp4")
    assert len(sidecar["caption"]) <= 220 and "#" not in sidecar["caption"] and "http" not in sidecar["caption"]
    assert sidecar["hashtags"].startswith("#")

    # 4. End-to-end _ingest_output_dir cumulative manifest & deduplication test
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        dl_dir = tmp_dir / "downloads"
        out_dir = tmp_dir / "output"
        state_dir = tmp_dir / "state"
        (state_dir / "scripts").mkdir(parents=True, exist_ok=True)

        # Create reusable valid 1080x1920 MP4 >= 150KB
        base_mp4 = tmp_dir / "base_1080x1920.mp4"
        subprocess.run(
            [
                "ffmpeg", "-y",
                "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30:duration=6.0",
                "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
                "-t", "6.0", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-b:v", "500k", "-c:a", "aac",
                str(base_mp4),
            ],
            capture_output=True,
            check=True,
        )
        assert base_mp4.stat().st_size >= 150 * 1024

        def make_bundle(bundle_root: Path, item_id: str, shop_id: str, category: str, folder: str, prod_title: str, affil: str) -> None:
            (dl_dir / category / folder).mkdir(parents=True, exist_ok=True)
            (dl_dir / category / folder / "product_info.json").write_text(
                json.dumps(
                    {
                        "itemId": item_id,
                        "shopId": shop_id,
                        "title": prod_title,
                        "productUrl": f"https://shopee.co.id/Produk-i.{shop_id}.{item_id}?extraParams=test",
                        "affiliateUrl": affil,
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            script_styles = []
            outputs = []
            (bundle_root / item_id).mkdir(parents=True, exist_ok=True)
            for spec in STYLE_SPECS:
                sid = spec["styleId"]
                bn = build_output_basename(item_id, prod_title, spec["fileSuffix"])
                shutil.copy2(base_mp4, bundle_root / item_id / f"{bn}.mp4")
                st_obj = {
                    "styleId": sid,
                    "compositionId": spec["compositionId"],
                    "styleLabel": spec["styleLabel"],
                    "fileSuffix": spec["fileSuffix"],
                    "outputBasename": bn,
                    "hookBadge": f"Hook {sid}",
                    "priceLabel": "Rp25.000",
                    "socialProofLabel": "1.000+ Terjual",
                    "ctaButtonLabel": "Cek Keranjang",
                    "ttsSpeed": 1.05,
                    "narrationSegments": [
                        {
                            "id": f"{sid}_s1",
                            "role": "hook",
                            "spokenText": "Produk ini enak banget dipakai setiap hari.",
                            "onScreenTitle": "Hook",
                            "bulletPoints": ["A", "B"],
                            "preferredMedia": "photo",
                        }
                    ] * 3,
                    "description": {
                        "title": f"Judul Clickbait {sid}",
                        "caption": f"Review {prod_title} yang super nyaman dipakai.",
                        "ctaLine": "Langsung cek keranjang kiri bawah!",
                        "hashtags": "#ShopeeVideo #RacunShopee",
                        "fullText": f"Judul Clickbait {sid}\nhttps://shopee.co.id/Produk-i.{shop_id}.{item_id}\n#ShopeeVideo",
                    },
                }
                script_styles.append(st_obj)
                (bundle_root / item_id / f"{bn}.txt").write_text(
                    format_description_txt(
                        {"itemId": item_id, "title": prod_title, "productUrl": f"https://shopee.co.id/Produk-i.{shop_id}.{item_id}", "affiliateUrl": affil},
                        st_obj,
                    ),
                    encoding="utf-8",
                )
                sc = build_video_sidecar(
                    {"itemId": item_id, "shopId": shop_id, "category": category, "title": prod_title, "productUrl": f"https://shopee.co.id/Produk-i.{shop_id}.{item_id}?extraParams=test", "affiliateUrl": affil},
                    st_obj,
                    video_file=f"{bn}.mp4",
                    product_info={},
                )
                write_video_sidecar(bundle_root / item_id / f"{bn}.json", sc)
                outputs.append(
                    {
                        "styleId": sid,
                        "basename": bn,
                        "mp4File": f"{item_id}/{bn}.mp4",
                        "txtFile": f"{item_id}/{bn}.txt",
                        "jsonFile": f"{item_id}/{bn}.json",
                        "durationSec": 6.0,
                        "ttsBackend": "f5_tts_indo_v2",
                    }
                )
            (state_dir / "scripts" / f"{item_id}_scripts_enhanced.json").write_text(
                json.dumps(
                    {
                        "itemId": item_id,
                        "category": category,
                        "folderName": folder,
                        "title": prod_title,
                        "productUrl": f"https://shopee.co.id/Produk-i.{shop_id}.{item_id}",
                        "affiliateUrl": affil,
                        "generatedBy": "antigravity_bespoke_v3",
                        "styles": script_styles,
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            (bundle_root / "batch_report.json").write_text(
                json.dumps(
                    {
                        "mode": "github_actions_parallel",
                        "products": [
                            {
                                "itemId": item_id,
                                "category": category,
                                "folderName": folder,
                                "scriptSource": "antigravity_bespoke_v3",
                                "outputs": outputs,
                            }
                        ],
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )

        cfg_test = {
            "sourceDownloadsDir": str(dl_dir),
            "outputDir": str(out_dir),
            "stateDir": str(state_dir),
        }

        # Batch 1 -> CatA (3 videos)
        bundle1 = tmp_dir / "bundle1"
        make_bundle(bundle1, "111000111", "555111", "CatA", "111000111_Botol_A", "Botol Minum Asli CatA", "https://s.shopee.co.id/a1")
        assert _ingest_output_dir(cfg_test, bundle1) == 0

        dest1 = out_dir / "CatA" / "111000111_Botol_A"
        assert (dest1 / "UPLOAD_MANUAL.txt").is_file()
        assert len(list(dest1.glob("*.json"))) == 3
        master_csv = out_dir / MANIFEST_FILENAME
        assert master_csv.is_file()
        assert master_csv.read_bytes().startswith(b"\xef\xbb\xbf"), "Master CSV must be utf-8-sig with BOM"

        with master_csv.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            assert list(reader.fieldnames or []) == MANIFEST_COLUMNS
            rows1 = list(reader)
        assert len(rows1) == 3
        assert all(Path(r["video_path"]).is_absolute() for r in rows1)
        assert all(r["upload_mode"] == "draft" and r["tag_strategy"] == "impor_tautan" and r["scheduled_at"] == "" for r in rows1)
        assert all(r["product_title"] == "Botol Minum Asli CatA" for r in rows1)

        # Preserve custom upload_mode and add legacy MP4+TXT without .json in CatA
        rows1[0]["upload_mode"] = "schedule"
        with master_csv.open("w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=MANIFEST_COLUMNS)
            w.writeheader()
            w.writerows(rows1)

        legacy_dir = out_dir / "CatA" / "999000999_Legacy_Prod"
        legacy_dir.mkdir(parents=True, exist_ok=True)
        legacy_bn = "999000999_Legacy_Prod__Gaya1_POV_Storytelling"
        shutil.copy2(base_mp4, legacy_dir / f"{legacy_bn}.mp4")
        (legacy_dir / f"{legacy_bn}.txt").write_text(
            "============================================================\n"
            f"FILE VIDEO   : {legacy_bn}.mp4\n"
            "PRODUK       : Produk Legacy Asli\n"
            "ITEM ID      : 999000999\n"
            "LINK PRODUK  : https://shopee.co.id/Produk-Legacy-i.777888.999000999?extraParams=old\n"
            "LINK AFFIL   : -\n"
            "============================================================\n\n"
            "[CAPTION TERPISAH]\nCaption legacy mantap\n\n"
            "[CTA]\nCek keranjang sekarang\n\n"
            "[HASHTAGS]\n#ShopeeVideo #LegacyTag\n",
            encoding="utf-8",
        )

        # Batch 2 -> CatB (3 videos)
        bundle2 = tmp_dir / "bundle2"
        make_bundle(bundle2, "222000222", "666222", "CatB", "222000222_Serum_B", "Lip Serum Asli CatB", "")
        assert _ingest_output_dir(cfg_test, bundle2) == 0

        with master_csv.open("r", encoding="utf-8-sig", newline="") as f:
            rows_all = list(csv.DictReader(f))
        assert len(rows_all) == 7, f"Expected 7 cumulative rows, got {len(rows_all)}"
        assert len({r["video_path"] for r in rows_all}) == 7
        assert rows_all[0]["upload_mode"] == "schedule", "Existing upload_mode must be preserved on cumulative update"
        legacy_row = [r for r in rows_all if r["item_id"] == "999000999"][0]
        assert legacy_row["shop_id"] == "777888"
        assert legacy_row["product_url"] == "https://shopee.co.id/product/777888/999000999"
        assert legacy_row["affiliate_url"] == ""
        assert legacy_row["product_title"] == "Produk Legacy Asli"

        # Per-category CSV manifests
        with (out_dir / "CatA" / MANIFEST_FILENAME).open("r", encoding="utf-8-sig", newline="") as f:
            cat_a_rows = list(csv.DictReader(f))
        with (out_dir / "CatB" / MANIFEST_FILENAME).open("r", encoding="utf-8-sig", newline="") as f:
            cat_b_rows = list(csv.DictReader(f))
        assert len(cat_a_rows) == 4
        assert len(cat_b_rows) == 3

        # Re-ingesting Batch 2 must deduplicate by video_path (still 7 rows)
        assert _ingest_output_dir(cfg_test, bundle2) == 0
        with master_csv.open("r", encoding="utf-8-sig", newline="") as f:
            rows_dedup = list(csv.DictReader(f))
        assert len(rows_dedup) == 7

    print("PASS: test_shopee_sidecar_and_cumulative_manifests")


def test_media_resolution_filter_and_soft_fallback() -> None:
    import subprocess
    from PIL import Image
    from kaggle.ffmpeg_prep import select_quality_photos, select_quality_review_videos

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "review_videos").mkdir(parents=True)
        (root / "produk").mkdir(parents=True)

        def make_vid(rel: str, w: int, h: int, dur: float = 6.0) -> dict:
            p = root / rel
            subprocess.run(
                [
                    "ffmpeg", "-y",
                    "-f", "lavfi", "-i", f"testsrc=size={w}x{h}:rate=24:duration={dur}",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-b:v", "450k",
                    str(p),
                ],
                capture_output=True,
                check=True,
            )
            return {
                "relPath": rel,
                "filename": p.name,
                "width": w,
                "height": h,
                "durationSec": dur,
                "sizeBytes": p.stat().st_size,
            }

        good_portraits = [make_vid(f"review_videos/good_{i}.mp4", 640, 1138) for i in range(7)]
        blurry_clips = [make_vid(f"review_videos/blur_{i}.mp4", 360, 640) for i in range(2)]
        landscape_clips = [make_vid(f"review_videos/land_{i}.mp4", 1280, 720) for i in range(2)]

        selected = select_quality_review_videos(
            good_portraits + blurry_clips + landscape_clips,
            root,
            max_selected=None,
        )
        selected_names = {x["filename"] for x in selected}
        assert len(selected) == 7, f"Expected all 7 good portrait clips (no cap of 5), got {len(selected)}"
        assert all(f"good_{i}.mp4" in selected_names for i in range(7))
        assert not any(x["filename"].startswith("blur_") for x in selected)
        assert not any(x["filename"].startswith("land_") for x in selected)

        # Soft fallback when ONLY blurry < 540px videos exist
        fallback_only = select_quality_review_videos(blurry_clips, root, max_selected=None)
        assert len(fallback_only) == 2, f"Expected soft fallback to return 2 clips, got {len(fallback_only)}"

        # Photos: >= 600px pass, < 600px dropped
        photos = []
        for i in range(4):
            p = root / "produk" / f"hd_{i}.jpg"
            Image.new("RGB", (800, 800), (220, 140, 120)).save(p)
            photos.append({"relPath": f"produk/hd_{i}.jpg", "filename": p.name})
        for i in range(2):
            p = root / "produk" / f"sm_{i}.jpg"
            Image.new("RGB", (400, 400), (220, 140, 120)).save(p)
            photos.append({"relPath": f"produk/sm_{i}.jpg", "filename": p.name})

        good_photos = select_quality_photos(photos, root)
        assert len(good_photos) == 4
        assert all(p["filename"].startswith("hd_") for p in good_photos)

    print("PASS: test_media_resolution_filter_and_soft_fallback")


def test_multi_window_slicing_and_disjoint_style_partition() -> None:
    from kaggle.ffmpeg_prep import _compute_clip_windows
    from kaggle.pipeline_runner import _build_style_media_pools

    w_long = _compute_clip_windows(32.0)
    assert len(w_long) == 3 and w_long[0] < w_long[1] < w_long[2]
    w_med = _compute_clip_windows(20.0)
    assert len(w_med) == 2 and w_med[0] < w_med[1]

    prepared = {
        "reviewVideos": [
            {"relPath": f"rv_{i:02d}.mp4", "mediaType": "video", "width": 640, "height": 1138}
            for i in range(1, 10)
        ],
        "productVideos": [
            {"relPath": f"pv_{i:02d}.mp4", "mediaType": "video", "width": 720, "height": 1280}
            for i in range(1, 4)
        ],
        "photos": [
            {"relPath": f"ph_{i:02d}.jpg", "mediaType": "image", "width": 1000, "height": 1000}
            for i in range(1, 7)
        ],
    }

    p0 = {c["relPath"] for c in _build_style_media_pools(prepared, 0)["review_primary"]}
    p1 = {c["relPath"] for c in _build_style_media_pools(prepared, 1)["review_primary"]}
    p2 = {c["relPath"] for c in _build_style_media_pools(prepared, 2)["review_primary"]}
    assert len(p0) == 3 and len(p1) == 3 and len(p2) == 3
    assert p0.isdisjoint(p1) and p1.isdisjoint(p2) and p0.isdisjoint(p2)
    print("PASS: test_multi_window_slicing_and_disjoint_style_partition")


def test_photo_max_3s_subcut_timeline() -> None:
    from kaggle.pipeline_runner import _build_segment_media_timeline, _build_style_media_pools

    prepared_mixed = {
        "reviewVideos": [
            {"relPath": f"rv_{i:02d}.mp4", "mediaType": "video", "width": 640, "height": 1138}
            for i in range(1, 7)
        ],
        "productVideos": [],
        "photos": [
            {"relPath": f"ph_{i:02d}.jpg", "mediaType": "image", "width": 1000, "height": 1000}
            for i in range(1, 7)
        ],
    }
    pools_mixed = _build_style_media_pools(prepared_mixed, 0)
    used: set[str] = set()
    tl = _build_segment_media_timeline(
        pools_mixed, preferred="photo", seg_dur_frames=195, fps=30, item_id="test", used_rel_paths=used
    )
    assert len(tl) == 2
    assert tl[0]["mediaType"] == "image" and tl[0]["durationFrames"] <= 90
    assert tl[1]["mediaType"] == "video"
    assert sum(s["durationFrames"] for s in tl) == 195

    # Photo-only product: split into <= 90 frame chunks using distinct photos
    prepared_photos_only = {
        "reviewVideos": [],
        "productVideos": [],
        "photos": [
            {"relPath": f"ph_{i:02d}.jpg", "mediaType": "image", "width": 1000, "height": 1000}
            for i in range(1, 7)
        ],
    }
    pools_ph = _build_style_media_pools(prepared_photos_only, 0)
    tl_ph = _build_segment_media_timeline(
        pools_ph, preferred="photo", seg_dur_frames=225, fps=30, item_id="test", used_rel_paths=set()
    )
    assert len(tl_ph) == 3
    assert all(s["mediaType"] == "image" and s["durationFrames"] <= 90 for s in tl_ph)
    assert sum(s["durationFrames"] for s in tl_ph) == 225
    assert tl_ph[0]["mediaSrc"] != tl_ph[1]["mediaSrc"]
    print("PASS: test_photo_max_3s_subcut_timeline")


def test_voice_pack_wave_export_and_skip_existing() -> None:
    import shutil
    import subprocess
    import zipfile
    from types import SimpleNamespace
    from scripts.voice_pack_manager import cmd_export

    cfg = load_config()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        dl_dir = tmp_dir / "downloads"
        state_dir = tmp_dir / "state"
        staging_dir = tmp_dir / "staging"
        out_dir = tmp_dir / "output"
        (state_dir / "scripts").mkdir(parents=True, exist_ok=True)

        # Pick 2 real scripts from repo state/scripts to build a controlled 2-product environment
        real_scripts = sorted((PROJECT_ROOT / "state" / "scripts").glob("*_scripts_enhanced.json"))[:2]
        assert len(real_scripts) == 2
        ids = []
        for idx, sp in enumerate(real_scripts):
            sdata = json.loads(sp.read_text(encoding="utf-8"))
            iid = str(sdata["itemId"])
            ids.append(iid)
            pdir = dl_dir / "Cat" / f"{iid}_Prod_{idx}"
            (pdir / "produk").mkdir(parents=True, exist_ok=True)
            (pdir / "produk" / "p1.jpg").write_bytes(b"jpg")
            (pdir / "product_info.json").write_text(
                json.dumps({"itemId": iid, "title": sdata["title"], "shopId": "12345", "productUrl": sdata.get("productUrl", "")}),
                encoding="utf-8",
            )
            shutil.copy2(sp, state_dir / "scripts" / sp.name)

        # Give product 0 a valid existing voice pack -> export should auto-skip it
        vdir0 = state_dir / "voices" / ids[0]
        vdir0.mkdir(parents=True, exist_ok=True)
        timings0 = {"version": 2, "itemId": ids[0], "fps": 30, "styles": {}}
        s0 = json.loads(real_scripts[0].read_text(encoding="utf-8"))
        for st in s0["styles"]:
            sid = st["styleId"]
            mp3 = vdir0 / f"vo_{sid}.mp3"
            subprocess.run(
                ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", "11.0", "-c:a", "libmp3lame", str(mp3)],
                capture_output=True,
                check=True,
            )
            timings0["styles"][sid] = {
                "voFilename": mp3.name,
                "durationSec": 11.0,
                "durationInFrames": 330,
                "segments": [{"id": f"{sid}_1", "role": "hook", "startFrame": 0, "durationFrames": 330, "onScreenTitle": "A", "bulletPoints": [], "preferredMedia": "photo"}],
                "words": [{"text": "tes", "startFrame": 0, "endFrame": 10}],
            }
        (vdir0 / "voice_timings.json").write_text(json.dumps(timings0), encoding="utf-8")

        cfg_wave = dict(cfg)
        cfg_wave["sourceDownloadsDir"] = str(dl_dir)
        cfg_wave["stateDir"] = str(state_dir)
        cfg_wave["stagingDir"] = str(staging_dir)
        cfg_wave["outputDir"] = str(out_dir)
        cfg_wave["accountsDir"] = str(tmp_dir / "output_accounts")

        rc = cmd_export(
            cfg_wave,
            SimpleNamespace(all_pending=True, limit=1, force_voices=False, product=None, voice=None),
        )
        assert rc == 0
        wave_zip = staging_dir / "colab_upload" / "voice_job_batch_1products.zip"
        assert wave_zip.is_file()
        with zipfile.ZipFile(wave_zip, "r") as zf:
            names = set(zf.namelist())
            assert f"scripts/{ids[1]}_scripts_enhanced.json" in names
            assert f"scripts/{ids[0]}_scripts_enhanced.json" not in names

    print("PASS: test_voice_pack_wave_export_and_skip_existing")


def test_tts_normalizer_all_caps_and_strict_v4_audit() -> None:
    from scripts.script_schema import validate_enhanced_scripts
    from scripts.tts_normalizer import audit_spoken_text, normalize_indonesian_tts_text

    # 1. ALL-CAPS sanitizer preserves phonetic acronyms (BPOM, BPA, DIY) & lowercases shouting words
    raw = "Mainan FLASHCARD KOSONG bahan BPA free dengan DIY kit resmi BPOM dari LAKOEOFFICIALMALL."
    norm = normalize_indonesian_tts_text(raw)
    assert "flashcard kosong" in norm
    assert "be pe a" in norm
    assert "de i ye" in norm
    assert "be pom" in norm
    assert "OFFICIALMALL" not in norm.upper()

    # 2. strict_v4 audit rejects non-acronym ALL-CAPS, glued tokens >16 chars, & repeated 5-grams
    assert any("ALL-CAPS" in e for e in audit_spoken_text("Lihat FLASHCARD anak ini bagus.", strict_v4=True))
    assert any("glued token" in e for e in audit_spoken_text("Produk dari lakoeofficialmallindonesia ini bagus.", strict_v4=True))
    assert any(
        "self-repeated" in e
        for e in audit_spoken_text(
            "Membantu melatih motorik halus anak setiap hari sehingga efektif membantu melatih motorik halus anak.",
            strict_v4=True,
        )
    )
    # Valid v4 sentence with whitelisted acronyms passes
    assert audit_spoken_text("Mainan edukasi DIY bebas BPA ini praktis banget buat balita.", strict_v4=True) == []

    # 3. Backward compatibility: v3 schema ignores strict_v4 ALL-CAPS / repeated-clause errors
    base = json.loads((PROJECT_ROOT / "state" / "scripts" / "18266314619_scripts_enhanced.json").read_text(encoding="utf-8"))
    base_v3 = json.loads(json.dumps(base))
    base_v3["generatedBy"] = "antigravity_bespoke_v3"
    base_v3["styles"][0]["narrationSegments"][1]["spokenText"] = "Cek FLASHCARD KOSONG anak ini sekarang."
    ok_v3, errs_v3 = validate_enhanced_scripts(base_v3)
    assert ok_v3, f"v3 backward compat failed: {errs_v3}"

    base_v4 = json.loads(json.dumps(base_v3))
    base_v4["generatedBy"] = "antigravity_bespoke_v4"
    ok_v4, errs_v4 = validate_enhanced_scripts(base_v4)
    assert not ok_v4 and any("ALL-CAPS" in e for e in errs_v4)
    print("PASS: test_tts_normalizer_all_caps_and_strict_v4_audit")


def test_script_brief_builder_and_diversity_gate() -> None:
    from scripts.script_brief_builder import build_wave_briefs, clean_product_name_for_speech
    from scripts.script_diversity import audit_batch_diversity

    assert clean_product_name_for_speech("[PROMO] FLASHCARD KOSONG LAKOEOFFICIALMALL 100 PCS") == "Flashcard Kosong 100 Pcs"

    cfg = load_config()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        dl_dir = tmp_dir / "downloads"
        for idx, iid in enumerate(["9001", "9002", "9003"]):
            pdir = dl_dir / "Mainan_Test" / f"{iid}_Prod"
            (pdir / "produk").mkdir(parents=True)
            (pdir / "produk" / "p1.jpg").write_bytes(b"jpg")
            (pdir / "product_info.json").write_text(
                json.dumps(
                    {
                        "itemId": iid,
                        "shopId": "111",
                        "title": f"MAINAN EDUKASI KARTU PINTAR SERI {idx+1}",
                        "priceDisplay": "Rp25.000",
                        "rating": 4.9,
                        "soldCount": 500,
                        "reviewCount": 120,
                        "description": "Selamat datang di toko kami.\nIsi 100 kartu tebal bahan food grade anti air.\nUkuran pas di tangan anak untuk latihan bicara.",
                    }
                ),
                encoding="utf-8",
            )
        cfg_b = dict(cfg)
        cfg_b["sourceDownloadsDir"] = str(dl_dir)
        cfg_b["outputDir"] = str(tmp_dir / "out")
        cfg_b["stateDir"] = str(tmp_dir / "state")
        briefs = build_wave_briefs(cfg_b, limit=5)
        assert briefs["productCount"] == 3
        a_ids = [p["assignedAngles"]["gaya1_pov"]["id"] for p in briefs["products"]]
        assert len(set(a_ids)) == 3, f"Expected rotated angles, got {a_ids}"
        assert briefs["products"][0]["facts"]["pieceCounts"]

    # Diversity gate: duplicate hook/cliche fails; distinct scripts pass
    def _mk_payload(iid: str, hook: str, body: str, cta: str) -> dict:
        return {
            "itemId": iid,
            "category": "CatA",
            "generatedBy": "antigravity_bespoke_v4",
            "styles": [
                {
                    "styleId": "gaya1_pov",
                    "narrationSegments": [
                        {"id": "s1", "role": "hook", "spokenText": hook},
                        {"id": "s2", "role": "feature", "spokenText": body},
                        {"id": "s3", "role": "cta", "spokenText": cta},
                    ],
                }
            ],
        }

    bad_batch = [
        _mk_payload("1", "Hook sama persis banget ini.", "Fitur kayu halus seratus buah.", "Cek keranjang kiri sekarang ya."),
        _mk_payload("2", "Hook sama persis banget ini.", "Fitur kartu tebal dua bahasa.", "Yuk mampir ke keranjang kiri."),
    ]
    res_bad = audit_batch_diversity(bad_batch)
    assert not res_bad["passed"] and any("Duplicate hook" in e for e in res_bad["errors"])

    good_batch = [
        _mk_payload(
            "1",
            "Bunda sering kewalahan beresin balok magnet berserakan tiap sore?",
            "Set seratus keping dengan magnet tanam kuat gampang dirapikan dalam kotak khusus.",
            "Langsung intip pilihan warnanya lewat keranjang kiri sekarang.",
        ),
        _mk_payload(
            "2",
            "Kartu belajar dwibahasa ini langsung bunyi jernih begitu kartu diselipkan.",
            "Bahannya tebal tahan gigitan bayi tanpa ujung tajam dan baterai bisa diisi ulang.",
            "Ambil harga spesial hari ini lewat tautan keranjang kiri bawah.",
        ),
    ]
    res_good = audit_batch_diversity(good_batch)
    assert res_good["passed"], f"Expected diverse batch to pass: {res_good}"
    print("PASS: test_script_brief_builder_and_diversity_gate")


def test_voice_pack_asr_similarity_gate() -> None:
    import subprocess
    from scripts.voice_pack_manager import validate_voice_pack_dir

    with tempfile.TemporaryDirectory() as tmp:
        vdir = Path(tmp) / "vp_test"
        vdir.mkdir()
        styles = {}
        for spec in STYLE_SPECS:
            sid = spec["styleId"]
            mp3 = vdir / f"vo_{sid}.mp3"
            subprocess.run(
                ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", "11.0", "-c:a", "libmp3lame", str(mp3)],
                capture_output=True,
                check=True,
            )
            styles[sid] = {
                "voFilename": mp3.name,
                "durationSec": 11.0,
                "durationInFrames": 330,
                "asrSimilarity": 0.85,
                "segments": [{"id": "s1", "role": "hook", "startFrame": 0, "durationFrames": 330}],
                "words": [{"text": "tes", "startFrame": 0, "endFrame": 10}],
            }
        tpath = vdir / "voice_timings.json"
        payload = {"version": 3, "itemId": "55555", "fps": 30, "styles": styles}
        tpath.write_text(json.dumps(payload), encoding="utf-8")
        assert validate_voice_pack_dir(vdir, expected_item_id="55555")["itemId"] == "55555"

        # Below 0.72 must raise
        payload["styles"]["gaya2_racun"]["asrSimilarity"] = 0.58
        tpath.write_text(json.dumps(payload), encoding="utf-8")
        raised = False
        try:
            validate_voice_pack_dir(vdir, expected_item_id="55555")
        except ValueError:
            raised = True
        assert raised, "Expected validate_voice_pack_dir to reject asrSimilarity < 0.72"

        # Omitted asrSimilarity (legacy pack) remains valid
        for st in payload["styles"].values():
            st.pop("asrSimilarity", None)
        tpath.write_text(json.dumps(payload), encoding="utf-8")
        validate_voice_pack_dir(vdir, expected_item_id="55555")
    print("PASS: test_voice_pack_asr_similarity_gate")


def test_github_runner_exclude_filter() -> None:
    import subprocess
    from types import SimpleNamespace
    from scripts.github_runner import cmd_stage

    cfg = load_config()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        dl_dir = tmp_dir / "downloads"
        state_dir = tmp_dir / "state"
        gh_dir = tmp_dir / "gh_job"
        (state_dir / "scripts").mkdir(parents=True, exist_ok=True)
        real_scripts = sorted((PROJECT_ROOT / "state" / "scripts").glob("*_scripts_enhanced.json"))[:2]
        ids = []
        for idx, sp in enumerate(real_scripts):
            sdata = json.loads(sp.read_text(encoding="utf-8"))
            iid = str(sdata["itemId"])
            ids.append(iid)
            pdir = dl_dir / "Cat" / f"{iid}_Prod_{idx}"
            (pdir / "produk").mkdir(parents=True)
            (pdir / "produk" / "p1.jpg").write_bytes(b"jpg")
            (pdir / "product_info.json").write_text(
                json.dumps({"itemId": iid, "title": sdata["title"], "shopId": "123", "productUrl": sdata.get("productUrl", "")}),
                encoding="utf-8",
            )
            (state_dir / "scripts" / sp.name).write_text(sp.read_text(encoding="utf-8"), encoding="utf-8")
            vdir = state_dir / "voices" / iid
            vdir.mkdir(parents=True, exist_ok=True)
            timings = {"version": 2, "itemId": iid, "fps": 30, "styles": {}}
            for st in sdata["styles"]:
                sid = st["styleId"]
                mp3 = vdir / f"vo_{sid}.mp3"
                subprocess.run(
                    ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", "11.0", "-c:a", "libmp3lame", str(mp3)],
                    capture_output=True,
                    check=True,
                )
                timings["styles"][sid] = {
                    "voFilename": mp3.name,
                    "durationSec": 11.0,
                    "durationInFrames": 330,
                    "segments": [{"id": "s1", "role": "hook", "startFrame": 0, "durationFrames": 330}],
                    "words": [{"text": "tes", "startFrame": 0, "endFrame": 10}],
                }
            (vdir / "voice_timings.json").write_text(json.dumps(timings), encoding="utf-8")

        cfg_s = dict(cfg)
        cfg_s["sourceDownloadsDir"] = str(dl_dir)
        cfg_s["stateDir"] = str(state_dir)
        cfg_s["outputDir"] = str(tmp_dir / "out")
        cfg_s["accountsDir"] = str(tmp_dir / "output_accounts")
        cfg_s["stagingDir"] = str(tmp_dir / "staging")

        rc = cmd_stage(
            cfg_s,
            SimpleNamespace(
                force=[],
                product=None,
                all=True,
                limit=999,
                voiced_only=True,
                require_video=False,
                exclude=[ids[0]],
                gh_job_dir=gh_dir,
            ),
        )
        assert rc == 0
        manifest = json.loads((gh_dir / "batch_manifest.json").read_text(encoding="utf-8"))
        staged_ids = [str(p["itemId"]) for p in manifest["products"]]
        assert staged_ids == [ids[1]], f"Expected only [{ids[1]}], got {staged_ids}"
    print("PASS: test_github_runner_exclude_filter")


def test_distribute_accounts_balanced_move_and_manifests() -> None:
    import csv
    from scripts.distribute_accounts import distribute_output_to_accounts

    cfg = load_config()
    accounts = ["Gallery Aika", "Byme22", "Farid"]

    def _create_rendered_product(out_root: Path, cat: str, iid: str) -> None:
        pdir = out_root / cat / f"{iid}_Produk_{iid}"
        pdir.mkdir(parents=True, exist_ok=True)
        for spec in STYLE_SPECS:
            bn = build_output_basename(iid, f"Produk {iid}", spec["fileSuffix"])
            (pdir / f"{bn}.mp4").write_bytes(b"0" * (140 * 1024))
            (pdir / f"{bn}.txt").write_text("Link: https://shopee.co.id/product/100/" + iid, encoding="utf-8")
            (pdir / f"{bn}.json").write_text(
                json.dumps(
                    {
                        "item_id": iid,
                        "shop_id": "100",
                        "product_title": f"Produk {iid}",
                        "product_url": f"https://shopee.co.id/product/100/{iid}",
                        "affiliate_url": "",
                        "caption": f"Review jujur produk {iid}",
                        "hashtags": "#ShopeeVideo",
                        "style_id": spec["styleId"],
                        "category": cat,
                        "video_file": f"{bn}.mp4",
                    }
                ),
                encoding="utf-8",
            )
        (pdir / "UPLOAD_MANUAL.txt").write_text("manual", encoding="utf-8")

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        out_dir = tmp_dir / "output"
        acc_dir = tmp_dir / "output_accounts"
        state_dir = tmp_dir / "state"
        dl_dir = tmp_dir / "downloads"
        dl_dir.mkdir(parents=True)

        # 6 initial products (18 videos)
        for i in range(1, 7):
            _create_rendered_product(out_dir, "CatA" if i <= 3 else "CatB", f"7000{i}")

        cfg_d = dict(cfg)
        cfg_d["sourceDownloadsDir"] = str(dl_dir)
        cfg_d["outputDir"] = str(out_dir)
        cfg_d["accountsDir"] = str(acc_dir)
        cfg_d["accounts"] = accounts
        cfg_d["stateDir"] = str(state_dir)

        res1 = distribute_output_to_accounts(cfg_d, mode="move", seed=42)
        assert res1["newlyDistributedCount"] == 6
        assert list(out_dir.rglob("*.mp4")) == [], "Expected all MP4s moved out of output/"

        for acc in accounts:
            st = res1["styleBalance"][acc]
            assert sum(st.values()) == 6
            assert all(v == 2 for v in st.values()), f"Unbalanced styles for {acc}: {st}"
            csv_path = acc_dir / acc / "shopee_batch_manifest.csv"
            assert csv_path.is_file()
            with csv_path.open("r", encoding="utf-8-sig", newline="") as fh:
                rows = list(csv.DictReader(fh))
            assert len(rows) == 6
            assert len({r["item_id"] for r in rows}) == 6, "Duplicate item_id in same account!"
            assert all(Path(r["video_path"]).is_file() for r in rows), "Broken CSV video_path!"
            assert (acc_dir / acc / "UPLOAD_MANUAL.txt").is_file()

        # Idempotency + incremental batch: add 3 more products -> existing 6 stay put, final 9/account (3/style)
        prior_reg = json.loads((state_dir / "distribution_registry.json").read_text(encoding="utf-8"))
        for i in range(7, 10):
            _create_rendered_product(out_dir, "CatA", f"7000{i}")
        res2 = distribute_output_to_accounts(cfg_d, mode="move", seed=99)
        assert res2["newlyDistributedCount"] == 3
        after_reg = json.loads((state_dir / "distribution_registry.json").read_text(encoding="utf-8"))
        for i in range(1, 7):
            assert after_reg["products"][f"7000{i}"]["assignments"] == prior_reg["products"][f"7000{i}"]["assignments"]
        for acc in accounts:
            st = res2["styleBalance"][acc]
            assert sum(st.values()) == 9 and all(v == 3 for v in st.values()), f"Expected 3/style, got {st}"

    print("PASS: test_distribute_accounts_balanced_move_and_manifests")


def test_anti_duplicate_physical_in_accounts_dir() -> None:
    from scripts.distribute_accounts import distribute_output_to_accounts

    cfg = load_config()
    accounts = ["Gallery Aika", "Byme22", "Farid"]
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        dl_dir = tmp_dir / "downloads"
        out_dir = tmp_dir / "output"
        acc_dir = tmp_dir / "output_accounts"
        state_dir = tmp_dir / "state"

        iid = "88881111"
        pdir = dl_dir / "CatTest" / f"{iid}_Item"
        (pdir / "produk").mkdir(parents=True)
        (pdir / "produk" / "p1.jpg").write_bytes(b"jpg")
        (pdir / "product_info.json").write_text(
            json.dumps({"itemId": iid, "shopId": "99", "title": "Mainan Tes Anti Duplikat"}),
            encoding="utf-8",
        )

        # Put 3 rendered MP4s in output/, move them to output_accounts/, then scan with FRESH empty registry
        prod_out = out_dir / "CatTest" / f"{iid}_Item"
        prod_out.mkdir(parents=True)
        for spec in STYLE_SPECS:
            bn = build_output_basename(iid, "Mainan Tes Anti Duplikat", spec["fileSuffix"])
            (prod_out / f"{bn}.mp4").write_bytes(b"0" * (140 * 1024))

        cfg_a = dict(cfg)
        cfg_a["sourceDownloadsDir"] = str(dl_dir)
        cfg_a["outputDir"] = str(out_dir)
        cfg_a["accountsDir"] = str(acc_dir)
        cfg_a["accounts"] = accounts
        cfg_a["stateDir"] = str(state_dir)

        distribute_output_to_accounts(cfg_a, mode="move", seed=7)
        assert list(out_dir.rglob("*.mp4")) == []

        fresh_reg = tmp_dir / "fresh_processed_registry.json"
        res = scan_downloads(cfg_a, registry_path=fresh_reg, probe_videos=False, persist_registry=True)
        prod = [p for p in res["products"] if p["itemId"] == iid][0]
        assert prod["status"] == "rendered" and not prod["eligible"], f"Expected rendered via accountsDir check, got {prod}"

    print("PASS: test_anti_duplicate_physical_in_accounts_dir")


def test_unique_video_per_style_and_fallback() -> None:
    from kaggle.pipeline_runner import _build_segment_media_timeline, _build_style_media_pools

    def _collect_videos_for_all_styles(prepared: dict) -> list[set[str]]:
        prefs = ["review", "review", "photo", "review", "review"]
        out: list[set[str]] = []
        for s_idx in range(3):
            pools = _build_style_media_pools(prepared, s_idx)
            used: set[str] = set()
            last_rel: str | None = None
            vids: set[str] = set()
            for seg_idx, pref in enumerate(prefs):
                tl = _build_segment_media_timeline(
                    style_pools=pools,
                    preferred=pref,
                    seg_dur_frames=180,
                    fps=30,
                    item_id="t1",
                    used_rel_paths=used,
                    seg_idx=seg_idx,
                    style_idx=s_idx,
                    last_rel_path=last_rel,
                )
                for sl in tl:
                    if sl["mediaType"] == "video":
                        vids.add(sl["mediaSrc"])
                if tl and "/media/" in tl[-1]["mediaSrc"]:
                    last_rel = tl[-1]["mediaSrc"].split("/media/", 1)[1]
            out.append(vids)
        return out

    # Case 1: 3 review videos + 3 photos -> each style MUST use only its own unique video across all 5 segments
    prep_3 = {
        "reviewVideos": [
            {"relPath": f"rv_{i:02d}.mp4", "mediaType": "video", "width": 720, "height": 1280}
            for i in range(1, 4)
        ],
        "productVideos": [],
        "photos": [
            {"relPath": f"ph_{i:02d}.jpg", "mediaType": "image", "width": 1000, "height": 1000}
            for i in range(1, 4)
        ],
    }
    v3 = _collect_videos_for_all_styles(prep_3)
    assert all(len(s) == 1 for s in v3), f"Expected 1 exclusive video per style, got {v3}"
    assert v3[0].isdisjoint(v3[1]) and v3[1].isdisjoint(v3[2]) and v3[0].isdisjoint(v3[2]), f"Overlap in 3-video case: {v3}"

    # Case 2: 2 review videos + 1 product video -> all 3 styles still get disjoint videos (offset rotation)
    prep_2r_1p = {
        "reviewVideos": [
            {"relPath": "rv_01.mp4", "mediaType": "video", "width": 720, "height": 1280},
            {"relPath": "rv_02.mp4", "mediaType": "video", "width": 720, "height": 1280},
        ],
        "productVideos": [
            {"relPath": "pv_01.mp4", "mediaType": "video", "width": 720, "height": 1280},
        ],
        "photos": [],
    }
    v_mix = _collect_videos_for_all_styles(prep_2r_1p)
    assert all(len(s) == 1 for s in v_mix), f"Expected 1 exclusive video per style, got {v_mix}"
    assert v_mix[0].isdisjoint(v_mix[1]) and v_mix[1].isdisjoint(v_mix[2]) and v_mix[0].isdisjoint(v_mix[2]), f"Overlap in 2r+1p case: {v_mix}"

    # Case 3: Only 2 videos total -> Style 0 & 1 stay unique; Style 2 falls back to overflow quota
    prep_2 = {
        "reviewVideos": [
            {"relPath": "rv_01.mp4", "mediaType": "video", "width": 720, "height": 1280},
            {"relPath": "rv_02.mp4", "mediaType": "video", "width": 720, "height": 1280},
        ],
        "productVideos": [],
        "photos": [],
    }
    v2 = _collect_videos_for_all_styles(prep_2)
    assert v2[0] == {"jobs/t1/media/rv_01.mp4"}
    assert v2[1] == {"jobs/t1/media/rv_02.mp4"}
    assert len(v2[2]) >= 1 and v2[2].issubset({"jobs/t1/media/rv_01.mp4", "jobs/t1/media/rv_02.mp4"})
    print("PASS: test_unique_video_per_style_and_fallback")


def test_vo_loudness_boost() -> None:
    import re
    import subprocess
    from kaggle.pipeline_runner import _prepare_boosted_vo

    sample_vo = PROJECT_ROOT / "state" / "voices" / "10368774456" / "vo_gaya1_pov.mp3"
    if not sample_vo.is_file():
        print("SKIP: test_vo_loudness_boost (sample_vo not present)")
        return

    def _mean_db(path: Path) -> float:
        res = subprocess.run(
            ["ffmpeg", "-hide_banner", "-i", str(path), "-af", "volumedetect", "-f", "null", "NUL" if sys.platform == "win32" else "/dev/null"],
            capture_output=True,
            text=True,
            check=False,
        )
        m = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", res.stderr)
        assert m, f"volumedetect failed: {res.stderr[-200:]}"
        return float(m.group(1))

    with tempfile.TemporaryDirectory() as tmp:
        dst = Path(tmp) / "vo_boosted.mp3"
        _prepare_boosted_vo(sample_vo, dst)
        assert dst.is_file() and dst.stat().st_size > 1000
        orig_db = _mean_db(sample_vo)
        boosted_db = _mean_db(dst)
        assert boosted_db >= orig_db + 2.5, f"Expected >= +2.5 dB boost, got orig={orig_db} boosted={boosted_db}"
    print("PASS: test_vo_loudness_boost")


def test_omnitts_export_and_import_workflow() -> None:
    import shutil
    import subprocess
    from scripts.omnitts_voice import export_omnitts_jobs, import_omnitts_outputs
    from scripts.voice_pack_manager import validate_voice_pack_dir

    cfg = load_config()
    real_scripts = sorted((PROJECT_ROOT / "state" / "scripts").glob("*_scripts_enhanced.json"))
    assert real_scripts, "Need at least 1 enhanced script for OmniTTS workflow test"
    src_script = real_scripts[0]
    sdata = json.loads(src_script.read_text(encoding="utf-8"))
    iid = str(sdata["itemId"])

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        state_dir = tmp_dir / "state"
        staging_dir = tmp_dir / "staging"
        (state_dir / "scripts").mkdir(parents=True)
        shutil.copy2(src_script, state_dir / "scripts" / src_script.name)

        cfg_o = dict(cfg)
        cfg_o["stateDir"] = str(state_dir)
        cfg_o["stagingDir"] = str(staging_dir)

        exp = export_omnitts_jobs(cfg_o, product_id=iid, voice="Kore", site="aistudio_live")
        assert exp["exportedCount"] == 1 and exp["jobCount"] == 3
        job_dir = Path(exp["jobDir"])
        out_dir = Path(exp["audioOutDir"])
        for spec in STYLE_SPECS:
            txt_p = job_dir / f"{iid}__{spec['styleId']}.txt"
            assert txt_p.is_file() and len(txt_p.read_text(encoding="utf-8").strip()) > 20
            # Synthesize valid 30s spoken-duration tone MP3 so trim + loudnorm + validate pass cleanly
            mp3_p = out_dir / f"{iid}__{spec['styleId']}.mp3"
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-v",
                    "quiet",
                    "-f",
                    "lavfi",
                    "-i",
                    "sine=frequency=220:sample_rate=44100:duration=28",
                    "-af",
                    "volume=-22dB",
                    "-c:a",
                    "libmp3lame",
                    str(mp3_p),
                ],
                check=True,
            )

        imp = import_omnitts_outputs(
            cfg_o,
            out_dir,
            use_whisper=False,  # fast deterministic alignment check in unit test
        )
        assert imp["imported"] == [iid]
        vdir = state_dir / "voices" / iid
        vt = validate_voice_pack_dir(vdir, expected_item_id=iid)
        assert vt["backend"] == "omnitts_gemini_live_kore"
        assert vt["voice"] == "Kore"
        for spec in STYLE_SPECS:
            sid = spec["styleId"]
            st = vt["styles"][sid]
            assert (vdir / st["voFilename"]).is_file()
            assert sum(s["durationFrames"] for s in st["segments"]) == st["durationInFrames"]
            assert len(st["words"]) > 10
    print("PASS: test_omnitts_export_and_import_workflow")


def test_extract_best_cover_frame() -> None:
    import subprocess
    from PIL import Image
    from kaggle.ffmpeg_prep import extract_best_cover_frame

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        vid = tmp_dir / "sample.mp4"
        out_jpg = tmp_dir / "cover.jpg"
        # First 0.8s is solid black, followed by bright patterned testsrc2 for 2.2s
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-v",
                "quiet",
                "-f",
                "lavfi",
                "-i",
                "color=c=black:s=540x960:d=0.8",
                "-f",
                "lavfi",
                "-i",
                "testsrc2=s=540x960:d=2.2",
                "-filter_complex",
                "[0:v][1:v]concat=n=2:v=1:a=0,format=yuv420p[v]",
                "-map",
                "[v]",
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                str(vid),
            ],
            check=True,
        )
        dims = extract_best_cover_frame(vid, out_jpg, duration_sec=3.0)
        assert dims is not None and dims[0] == 540 and dims[1] == 960
        assert out_jpg.is_file()
        with Image.open(out_jpg) as im:
            g = im.convert("L")
            px = list(g.get_flattened_data()) if hasattr(g, "get_flattened_data") else list(g.getdata())
            mean_luma = sum(px) / len(px)
            assert mean_luma > 40.0, f"Expected bright non-black cover frame, got luma={mean_luma}"
    print("PASS: test_extract_best_cover_frame")


def main() -> int:
    test_scanner_and_skip_no_media()
    test_product_1_enhanced_scripts_and_descriptions()
    test_anti_duplicate_registry_and_physical_files()
    test_voice_pack_and_gh_merge()
    test_tts_normalizer_and_layout_assignment()
    test_shopee_sidecar_and_cumulative_manifests()
    test_media_resolution_filter_and_soft_fallback()
    test_multi_window_slicing_and_disjoint_style_partition()
    test_photo_max_3s_subcut_timeline()
    test_voice_pack_wave_export_and_skip_existing()
    test_tts_normalizer_all_caps_and_strict_v4_audit()
    test_script_brief_builder_and_diversity_gate()
    test_voice_pack_asr_similarity_gate()
    test_github_runner_exclude_filter()
    test_distribute_accounts_balanced_move_and_manifests()
    test_anti_duplicate_physical_in_accounts_dir()
    test_unique_video_per_style_and_fallback()
    test_vo_loudness_boost()
    test_omnitts_export_and_import_workflow()
    test_extract_best_cover_frame()
    print("\nALL AUTOMATED TESTS PASSED!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
