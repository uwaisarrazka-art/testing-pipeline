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

# Affiliate Batch Pipeline SOP (v4 — Neo-Y2K Acid-Pop Editorial)

## Stage 1 — Scan & Inspect Pending Products
1. Run `python scripts/scan_and_prepare.py --all-status` to list `pending` products vs already `rendered` / `skipped_no_media`.
2. Inspect `product_info.json` descriptions and run `select_best_review_videos` (from `kaggle/ffmpeg_prep.py`) to verify top-5 portrait review clips per product.

## Stage 2 — Author Bespoke TTS-Safe Scripts (`v3+`)
1. Write `state/scripts/<itemId>_scripts_enhanced.json` for each pending product (`generatedBy: "antigravity_bespoke_v3"`).
2. Assign balanced `layoutMode` (`50% fullscreen`, `50% framed`) and shuffled Neo-Y2K `backdropVariant` (`0..9`, 3 distinct per product, all 10 covered in framed mode).
3. Ensure zero/minimal media crop (`0%` on fullscreen 9:16 & wider photos, `<= 4.5%` / max `<= 10%` on framed 9:16 clips) and preserve `Archivo` typography + `slotPushUp` transitions + corner-only rainbow ribbons/blobs.
4. Spell out all numbers, decimals, prices, units (`ml` → `mililiter`, `gr` → `gram`), and listicle markers (`Pertama/Kedua/Ketiga`) in `spokenText`.
5. Validate every script with `validate_enhanced_scripts(data, strict_tts=True)` and run `python scripts/test_pipeline.py`.
6. If any Remotion component changed, verify `cd remotion && npx tsc --noEmit` and render `--local-preview` stills on 1–2 representative products, then visually inspect the PNGs via `read_file`.

## Stage 3 — Export Voice Batch Job
1. Verify `assets/voices/Sample Suara.mp3` (default affiliate voice) and matching `assets/voices/Sample Suara.txt` are intact.
2. Run `python scripts/voice_pack_manager.py export --all-pending`.
3. Output zip is written to `staging/colab_upload/voice_job_batch_<N>products.zip`.

## Stage 4 — Generate HQ F5-TTS-Indo Voiceovers
- **Option A (Google Colab GPU):** User runs `colab/generate_voice_f5tts.ipynb` with `voice_job_batch_<N>products.zip` and downloads `voice_pack_batch_<N>products.zip`.
- **Option B (Kaggle GPU CLI, free 30h/week):** Run `python scripts/kaggle_voice_runner.py` (uses `kaggle/generate_voice_f5tts_kaggle.ipynb` + existing `~/.kaggle/access_token`).

## Stage 5 — Import & Mandatory Audio QA Gate
1. Import zip: `python scripts/voice_pack_manager.py import "<path-to-voice_pack_batch.zip>"`.
2. Audit all imported `voice_timings.json` files: confirm `1.9 <= words/sec <= 3.5` and zero anomalies.
3. Directly listen to 2–3 generated MP3 files across products/styles via `read_file` to confirm clear pronunciation, natural pace, and zero reference-text leakage. Do NOT proceed if any issue is heard.

## Stage 6 — Stage & Trigger GitHub Actions Parallel Render
1. Stage `gh_job/`: `python scripts/github_runner.py stage --all` (automatically copies only top-5 ranked review videos + up to 10 photos + scripts + verified voice packs).
2. Commit and push with large-push flags:
   ```powershell
   git add -A
   git commit -m "Stage batch <N> products (<3N> videos) with verified HQ v3 voices"
   git -c http.postBuffer=524288000 -c http.version=HTTP/1.1 push
   ```
3. Confirm `gh_job/batch_manifest.json` is included in the commit so `.github/workflows/render-videos.yml` triggers.

## Stage 7 — Ingest Bundle, Verify Outputs & Clean Repo
1. Once the user downloads `affiliate-videos-bundle.zip` from GitHub Actions:
   `python scripts/github_runner.py ingest "<path-to-affiliate-videos-bundle.zip>"`
2. Verify all `3N` MP4s (`1080x1920`, `30fps`, `audio=True`) and `UPLOAD_MANUAL.txt` exist inside `output/<category>/<folderName>/` using Python `pathlib` (avoid PowerShell wildcard issues with `[...]` folder names).
3. Run `python scripts/scan_and_prepare.py --no-probe --all-status` to confirm `pending=0`.
4. Commit cleaned `gh_job/` removal + updated `state/processed_registry.json` with `[skip ci]`:
   ```powershell
   git add -A
   git commit -m "Ingest <N> products (<3N> videos), update registry & clean gh_job [skip ci]"
   git push
   ```
