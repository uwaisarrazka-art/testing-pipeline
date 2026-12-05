---
name: affiliate-batch-pipeline
description: >-
  End-to-end runbook for processing new Shopee affiliate product batches in this
  repository: scanning downloads, ranking top review videos, authoring TTS-safe v4
  Indonesian scripts, generating Audio Kore voiceovers permanently via OmniTTS Engine
  (no Colab/Kaggle TTS), mastering (-11.5 LUFS) + Whisper alignment, staging and pushing
  GitHub Actions parallel renders, and ingesting verified MP4 outputs + UPLOAD_MANUAL.txt.
  Use whenever the user asks to process a new product batch, generate affiliate videos,
  or ingest rendered bundles.
---

# Affiliate Batch Pipeline SOP (v5 — Piper Kore Fine-Tune Permanent Workflow + Unique Video Partition)

## Recommended Wave Strategy (for Large 50–100+ Product Batches)
- Collect raw product folders in `downloads/` freely (skip products with `< 3` usable media), then process in **waves of 15–35 products**.
- **Permanent VO Engine:** All voiceover generation uses the fine-tuned **Piper Kore (`id_ID-kore_affiliate-medium`, Ronde 1)** workflow (`export-kore` → Google Drive `01_Voice_Job_Waves/` → `import-kore`). *(OmniTTS `export-omnitts` / `import-omnitts` remains as optional backup.)*

## Stage 1 — Scan & Inspect Pending Products
1. Run `python scripts/scan_and_prepare.py --all-status` to list `pending` products vs already `rendered` / `skipped_no_media`.
2. Run `python scripts/voice_pack_manager.py status` to see which pending products need scripts vs TTS.
3. Inspect `product_info.json` descriptions and run `select_quality_review_videos` (from `kaggle/ffmpeg_prep.py`) to verify all passing portrait review clips (`>= 540px`, soft fallback if needed).

## Stage 2 — Author Bespoke Anti-Template TTS-Safe Scripts (`v4`)
1. Run `python scripts/script_brief_builder.py --limit 15` to extract clean product names, unique specs, and rotated 8-angle personas from `product_info.json`.
2. Write `state/scripts/<itemId>_scripts_enhanced.json` for each pending product (`generatedBy: "antigravity_bespoke_v4"`), following the assigned angles and avoiding non-acronym ALL-CAPS words, glued store names, and repeated clauses.
3. Keep `layoutMode="framed"` (full title-bar width `860px`, subtitle fixed at `CAPTION_BOTTOM=500`, tall 9:16 frames anchored below the title bar extending into the bottom Keranjang Kuning area) and balanced `backdropVariant` (`0..5`, 3 distinct variants per product).
4. Keep `MAX_PHOTO_SEC = 3.0` (`<= 90 frames` per photo slice via automatic sub-cut), `0%` crop on standard 9:16 & wider media (`<= 9%` max if ultra-tall), and **strict unique-video-per-style partitioning** (`gaya1_pov`, `gaya2_racun`, `gaya3_listicle` never share video clips unless a style has `0` own video clips, in which case it falls back to `overflow`).
5. Spell out all numbers, decimals, prices, units (`ml` → `mililiter`, `gr` → `gram`), and listicle markers (`Pertama/Kedua/Ketiga`) in `spokenText`.
6. Validate every script with `validate_enhanced_scripts(data, strict_tts=True)`, check `python scripts/script_diversity.py --v4-only`, and run `python scripts/test_pipeline.py`.
7. If any Remotion component changed, verify `npm --prefix remotion run typecheck` and render Remotion preview stills, then visually inspect the PNGs via `read_file`.

## Stage 3 — Export Piper Kore Batch Script Job & Upload to Google Drive
1. Run `python scripts/voice_pack_manager.py export-kore --all-pending --limit 15` (auto-skips products with valid voice packs, enforces `v4` batch diversity gate + Kore 5-sentence / 10–21 word / 0-digit / 0-symbol rules).
2. Outputs `.txt` scripts and `kore_scripts_<N>prod_<3N>txt.zip` into `staging/kore_jobs/wave_<timestamp>/`.
3. Upload the `.zip` to Google Drive folder `01_Voice_Job_Waves/` (`gdrive mutate upload "<zip_path>" --parent 184NXR1_v1wTo0DT--nM63CoJn5dAuoC_`) and share the Drive URL (`gdrive readonly url <file_id>`) so the Piper Kore VO agent can synthesize it.

## Stage 4 — Generate Audio via Piper Kore VO Agent
1. The Piper Kore VO agent processes the uploaded `.txt` scripts using `id_ID-kore_affiliate-medium` (Ronde 1, `final/`) and returns `voice_pack_piper_kore_<N>prod.zip` containing `<itemId>__<styleId>.wav` and `<itemId>__<styleId>.wav.timings.json`.

## Stage 5 — Master (`-11.5 LUFS`), Import & Mandatory Audio QA Gate
1. Import & master the Piper Kore outputs:
   `python scripts/voice_pack_manager.py import-kore "<path-to-voice_pack_piper_kore.zip>"`
   - Applies **Audio Kore broadcast mastering (`loudnorm=I=-11.5:TP=-1.0:LRA=7`, `makeup=1.8`)** + `0.45s` clean tail padding (`trim_silence=False` to preserve Piper's `0.0s` start timestamps), interpolates any missing word frames, and validates via `validate_voice_pack_dir` into `state/voices/<itemId>/`.
2. Audit all imported `voice_timings.json` files: confirm `1.9 <= words/sec <= 3.5`, `duration >= 10s`, and zero anomalies.
3. Directly listen to 2–3 generated audio files across products/styles via `read_file` to confirm loud/clear Audio Kore volume, natural pace, clean pronunciation, and intact endings. Do NOT proceed if any issue is heard.

## Stage 6 — Stage & Trigger GitHub Actions Parallel Render
1. Stage `gh_job/`: `python scripts/github_runner.py stage --limit 10` (or `--all --voiced-only --require-video` for full wave; pass `--exclude <itemId>` to skip any problematic product without altering registry).
   *(Note: `pipeline_runner.py` also ensures VO mastering at `-11.5 LUFS, TP=-1.0dB`, BGM `0.12/0.14/0.12`, and strict unique-video-per-style partitioning with overflow fallback.)*
2. Commit and push with large-push flags:
   ```powershell
   git add -A
   git commit -m "Stage batch <N> products (<3N> videos) with OmniTTS Kore voices"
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
