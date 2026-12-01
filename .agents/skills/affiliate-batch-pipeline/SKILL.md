---
name: affiliate-batch-pipeline
description: >-
  End-to-end runbook for processing new Shopee affiliate product batches in this
  repository: scanning downloads, ranking top review videos, authoring TTS-safe v3
  Indonesian scripts, running F5-TTS-Indo voice generation (Colab or Kaggle GPU CLI),
  auditing voice audio, staging and pushing GitHub Actions parallel renders, and
  ingesting verified MP4 outputs + UPLOAD_MANUAL.txt. Use whenever the user asks to
  process a new product batch, generate affiliate videos, or ingest rendered bundles.
---

# Affiliate Batch Pipeline SOP (v5 — 3 Distinct Visual Themes + Wave Batch Workflow)

## Recommended Wave Strategy (for Large 50–100+ Product Batches)
- Collect raw product folders in `downloads/` freely, then process in **waves of 10–15 products** (`30–45` videos per wave).
- Why waves: keeps Colab/Kaggle GPU TTS fast (~6–10 min/wave with per-product checkpointing) and keeps `gh_job/` Git pushes clean while overlapping Wave 1 GitHub Actions rendering with Wave 2 script/TTS preparation.

## Stage 1 — Scan & Inspect Pending Products
1. Run `python scripts/scan_and_prepare.py --all-status` to list `pending` products vs already `rendered` / `skipped_no_media`.
2. Run `python scripts/voice_pack_manager.py status` to see which pending products need scripts vs TTS.
3. Inspect `product_info.json` descriptions and run `select_quality_review_videos` (from `kaggle/ffmpeg_prep.py`) to verify all passing portrait review clips (`>= 540px`, soft fallback if needed).

## Stage 2 — Author Bespoke Anti-Template TTS-Safe Scripts (`v4`)
1. Run `python scripts/script_brief_builder.py --limit 15` to extract clean product names, unique specs, and rotated 8-angle personas from `product_info.json`.
2. Write `state/scripts/<itemId>_scripts_enhanced.json` for each pending product (`generatedBy: "antigravity_bespoke_v4"`), following the assigned angles and avoiding non-acronym ALL-CAPS words, glued store names, and repeated clauses.
3. Assign balanced `layoutMode` (`50% fullscreen`, `50% framed`) and `backdropVariant` (`0..9`, mapped across each style's 4 sub-palettes in `StyleThemes.ts`).
4. Keep `MAX_PHOTO_SEC = 3.0` (`<= 90 frames` per photo slice via automatic sub-cut), zero/minimal media crop (`0%` on fullscreen 9:16 & wider photos, `<= 4.5%` / max `<= 9%` on framed 9:16 clips), and all-good-video modulo-3 disjoint partitioning across styles.
5. Spell out all numbers, decimals, prices, units (`ml` → `mililiter`, `gr` → `gram`), and listicle markers (`Pertama/Kedua/Ketiga`) in `spokenText`.
6. Validate every script with `validate_enhanced_scripts(data, strict_tts=True)`, check `python scripts/script_diversity.py --v4-only`, and run `python scripts/test_pipeline.py`.
7. If any Remotion component changed, verify `cd remotion && npx tsc --noEmit` and render `--local-preview` stills on 1–2 representative products, then visually inspect the PNGs via `read_file`.

## Stage 3 — Export Wave Voice Batch Job
1. **Active Preferred Voice (`KoreTrimmed`):** Per user instruction (2026-12-01), all new/redo TTS batches must use the **`KoreTrimmed`** reference sample (`refText`: `"Anak rewel minta jajan terus? Kesel deh! Beli mainan sekarang dan dapatkan diskon eksklusif empat puluh persen!"`), replacing the older `Sample Suara.mp3` voice. Verify `assets/voices/Sample Suara.mp3` & `.txt` match before running local/Colab exports.
2. Run `python scripts/voice_pack_manager.py export --all-pending --limit 10` (auto-skips products that already have validated voice packs).
3. Output zip is written to `staging/colab_upload/voice_job_batch_<N>products.zip`.

## Stage 4 — Generate HQ F5-TTS-Indo Voiceovers (with Checkpoints)
- **Official Google Drive TTS Handoff Root (`Affiliate_TTS_Handoff_73Produk_2026-11-29`):**
  - Root Folder: `https://drive.google.com/drive/folders/1dE1jms-FeB1a_uT7J0J6N2su3ulH8YgU` (`1dE1jms-FeB1a_uT7J0J6N2su3ulH8YgU`)
  - `01_Voice_Job_Waves/`: `184NXR1_v1wTo0DT--nM63CoJn5dAuoC_`
  - `02_Notebooks/`: `1WvsU6MKEX24ReQn66FZctBJ4srwFlR9C`
  - `03_Output_Voice_Packs/`: `1Bs7mT66ICFNUwOzoA_tO3rAeA8x3Heds`
  - Tracker Sheet: `1Kke-0VUDpukl6O-v12kzcrxbLwvxK09efmeVm38mIag`
- **Option A (Google Colab GPU / Colab Pro):** User runs `colab/generate_voice_f5tts.ipynb` (set `USE_GOOGLE_DRIVE = True` for automatic per-product checkpoint/resume) and downloads `voice_pack_batch_<N>products.zip`.
- **Option B (Kaggle GPU CLI, free 30h/week):** Run `python scripts/kaggle_voice_runner.py` (uses `kaggle/generate_voice_f5tts_kaggle.ipynb` + existing `~/.kaggle/access_token`).

## Stage 5 — Import & Mandatory Audio QA Gate
1. Import zip: `python scripts/voice_pack_manager.py import "<path-to-voice_pack_batch.zip>"`.
2. Audit all imported `voice_timings.json` files: confirm `1.9 <= words/sec <= 3.5`, `asrSimilarity >= 0.72` (when present), and zero anomalies.
3. Directly listen to 2–3 generated MP3 files across products/styles via `read_file` to confirm clear pronunciation, natural pace, and zero reference-text leakage. Do NOT proceed if any issue is heard.

## Stage 6 — Stage & Trigger GitHub Actions Parallel Render
1. Stage `gh_job/`: `python scripts/github_runner.py stage --limit 10` (or `--all --voiced-only --require-video` for full wave; pass `--exclude <itemId>` to skip any problematic product without altering registry).
2. Commit and push with large-push flags:
   ```powershell
   git add -A
   git commit -m "Stage batch <N> products (<3N> videos) with verified HQ v3 voices"
   git -c http.postBuffer=524288000 -c http.version=HTTP/1.1 push
   ```
3. Confirm `gh_job/batch_manifest.json` is included in the commit so `.github/workflows/render-videos.yml` triggers.

## Stage 7 — Ingest Bundle, Auto-Distribute to 3 Accounts & Clean Repo
1. Once the user downloads `affiliate-videos-bundle.zip` from GitHub Actions:
   `python scripts/github_runner.py ingest "<path-to-affiliate-videos-bundle.zip>"`
   *(Automatically verifies MP4s, updates `state/processed_registry.json`, cleans `gh_job/`, and moves each product's 3 styles randomly & evenly into `output_accounts/Gallery Aika/`, `output_accounts/Byme22/`, and `output_accounts/Farid/` with per-account `shopee_batch_manifest.csv` & `UPLOAD_MANUAL.txt`; pass `--no-distribute` to hold files in `output/`.)*
2. Verify distribution balance and per-account files via `python scripts/distribute_accounts.py status` (confirm each of the 3 accounts received 1 unique style per product with balanced `gaya1_pov` / `gaya2_racun` / `gaya3_listicle` counts, `1080x1920`, `30fps`, `audio=True`).
3. Run `python scripts/scan_and_prepare.py --no-probe --all-status` to confirm rendered products stay marked `rendered` via two-layer anti-duplicate tracking (`processed_registry.json` + `output_accounts/`).
4. Commit cleaned `gh_job/` removal + updated `state/processed_registry.json` & `state/distribution_registry.json` with `[skip ci]`:
   ```powershell
   git add -A
   git commit -m "Ingest <N> products (<3N> videos), update registry & clean gh_job [skip ci]"
   git push
   ```
