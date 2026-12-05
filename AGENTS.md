# Affiliate Video Automation — Workspace Guardrails

Strict invariants for all work inside this repository.

## 1. Permanent Piper Kore VO Workflow (`id_ID-kore_affiliate-medium`) & Loudness Standard
- **Permanent TTS Workflow (Piper Kore Fine-Tune Ronde 1):** All new voiceover generation uses the **Piper Kore (`id_ID-kore_affiliate-medium`)** VO pipeline (`scripts/kore_piper_voice.py` + `scripts/voice_pack_manager.py`). *(OmniTTS `export-omnitts` / `import-omnitts` remains available as backup.)*
- Batch export/import commands:
  1. Export Kore-safe 5-sentence `.txt` scripts & zip: `python scripts/voice_pack_manager.py export-kore --all-pending --limit 15` (upload zip to Google Drive `01_Voice_Job_Waves/` and share link for the Piper Kore VO agent).
  2. Receive `voice_pack_piper_kore_*.zip` (`.wav` + `.wav.timings.json`) from the VO agent.
  3. Master (`-11.5 LUFS`), align timestamps, and validate: `python scripts/voice_pack_manager.py import-kore "<path-to-voice_pack.zip>"`
- **Audio Kore Loudness & Trim Invariant:** Always master Audio Kore voiceovers to **`loudnorm=I=-11.5:TP=-1.0:LRA=7`** (`compressor makeup=1.8`, `BGM_BY_STYLE = 0.12 / 0.14 / 0.12`) in `scripts/omnitts_voice.py`, `scripts/kore_piper_voice.py`, and `kaggle/pipeline_runner.py` (`_prepare_boosted_vo`). For Piper Kore WAVs, preserve `start=0.0` (`trim_silence=False`) + `0.45s` tail padding (`apad`); NEVER apply `silenceremove` with `stop_periods=1`.

## 2. Mandatory Pre-Render Audio QA Gate
- NEVER run `github_runner.py stage` or push a render batch before completing BOTH checks on newly imported voice packs:
  1. Automated check across 100% of files: `validate_voice_pack_dir` passes, speaking rate stays in natural range (`1.9 <= words/sec <= 3.5`, no anomalies), and `asrSimilarity >= 0.72` (when present in `voice_timings.json`).
  2. Direct listening check: inspect at least 2–3 generated MP3/WAV files across different products/styles via `read_file` to verify natural cadence, zero reference-text leakage, clean pronunciation, and intact sentence endings.

## 3. Indonesian TTS Script Standards (`v4` + Piper Kore Briefing)
- Every `spokenText` in `state/scripts/<itemId>_scripts_enhanced.json` (`antigravity_bespoke_v4`) and exported `.txt` must follow `.agents/skills/affiliate-batch-pipeline/references/BRIEF_AGEN_NASKAH_KORE.md` & `DATABASE_EJAAN_KORE.md`:
  - **5 sentences per script**, **10–21 words per sentence**, **ZERO raw digits** (`0-9`), **ZERO forbidden symbols** (`% Rp + & / @ # * _ " ' ( ) [ ] : ; — – - ...`), **ZERO dotted abbreviations** (`Dr.` → `Dokter`, `ml` → `mililiter`, `gr` → `gram`), and **max 1 `?` (hook S1 only) & max 1 `!` (CTA S5 only)**, max 2 commas/sentence.
  - Use `Pertama,`, `Kedua,`, `Ketiga,` in `gaya3_listicle` (never `01.`, `02.`, `03.`), and phonetic/Indonesian spelling for English words and brand names per `DATABASE_EJAAN_KORE.md`.
- For all new **`antigravity_bespoke_v4`** batches:
  - Generate Fact Briefs & rotated 8-angle assignments first with `python scripts/script_brief_builder.py --limit 15`.
  - Enforce ZERO non-acronym ALL-CAPS tokens (`>= 3` letters not in `TTS_ALLOWED_ACRONYMS`), ZERO glued tokens `> 16` letters, and ZERO self-repeated 5-gram clauses inside any segment.
  - Enforce Batch Diversity Gate (`scripts/script_diversity.py`, auto-run during `voice_pack_manager.py export-kore`): `0` duplicate hooks, `0` duplicate style CTAs, `0` banned legacy clichés, and pairwise 3-gram Jaccard similarity `< 25%` within the same category.
- Always validate with `validate_enhanced_scripts(payload, strict_tts=True)` and `validate_kore_script_text`.

## 4. Visual Engine v5 Invariants (3 Distinct Style Identities & Media Quality)
- **3 Distinct Visual Identities & Accents:**
  - `gaya1_pov` (`Style1PovUgc`): **Warm Aesthetic / Soft UGC** — `Plus Jakarta Sans` (`700`/`800`), warm cream canvas (`#FFF9F2`), coral rose (`#FF5C77`) & apricot (`#FF8A5B`), espresso ink (`#2A1E1B`), soft rounded pill chrome (`radius 28`), diffused shadows & organic bokeh backdrops.
  - `gaya2_racun` (`Style2FlashPromo`): **Bold Flash-Promo / High-Energy Street** — `Archivo` (`700`/`800`/`900`), dark charcoal canvas (`#0E0E12`), electric yellow (`#FFE600`), signal red (`#FF3B30`) & acid lime (`#B8FF2C`), brutalist `4px` hard borders, `8–9px` offset shadows & speed-stripe backdrops.
  - `gaya3_listicle` (`Style3EditorialListicle`): **Modern Editorial Magazine** — `Space Grotesk` (`500`/`700`), crisp off-white canvas (`#F7F8FA`), deep navy (`#0F1D3A`), emerald (`#00A878`) & teal (`#0EA5A4`), architectural hairline borders (`2px`), `01/03` progress header & subtle grid backdrops.
- **Max 3.0s Photo Rule (`MAX_PHOTO_SEC = 3.0`):** No static photo slice may exceed `3.0s` (`90 frames` at 30fps). Longer segments starting with a photo automatically sub-cut via `mediaTimeline` into a video clip (priority) or distinct subsequent photos (`<= 90 frames` each).
- **Minimum Resolution Filter (Soft Fallback):** Reject corrupted/dark media and enforce `min_short_side >= 540px` for videos and `>= 600px` for photos; if `0` videos/photos pass on a product, fall back to the highest-resolution clips/photos available with a logged warning.
- **All-Good-Video Utilization & Unique Video per Style (Overflow Fallback Only If Empty):** Keep **all** passing portrait review videos (no `max_selected=5` cap; landscape held in reserve when portrait `< 3`), slice long clips (`>= 18s` / `>= 28s`) into non-overlapping windows, interleave by window, and partition modulo-3 across `gaya1_pov`, `gaya2_racun`, and `gaya3_listicle` (with `productVideos` offset by `len(reviewVideos) % 3`). Each style MUST stay strictly within its own `primary` video quota (`review_primary` / `prod_primary`) across all segments & photo `>3s` sub-cuts so all 3 rendered videos remain unique; fall back to `overflow` ("jatah video lain") ONLY when a style's own `primary` video pool is empty (`< 3` videos total on the product).
- **Full Title-Bar-Width Framed Hero & Fixed Subtitle Position:** Default `100% framed` (`layoutMode="framed"`) with `outerW = SAFE_ZONE.SAFE_WIDTH` (`860px`, exact width of the top title bar) and 6 distinct color palettes per style (`backdropVariant` 0..5); tall portrait `9:16` frames (`outerH > HERO_HEIGHT`) anchor cleanly below the title bar (`tallFrameTop = HERO_TOP + 8 = 388px`) with **0% crop** on standard `9:16` (max `<= 9%` if ultra-tall) and extend downward into the bottom Keranjang Kuning / Shopee title area (`y <= 1905px`), while subtitles remain fixed at `SAFE_ZONE.CAPTION_BOTTOM = 500` (`zIndex: 45`) on top of the video. Keep top headers, horizontal width (`LEFT=110`, `RIGHT=110`), callouts, and CTAs strictly inside `SAFE_ZONE`.

## 5. Git & GitHub Actions Push Rules
- Before pushing large `gh_job/` render commits on Windows, always use:
  `git -c http.postBuffer=524288000 -c http.version=HTTP/1.1 push`
- Confirm `gh_job/batch_manifest.json` is included in the commit so `.github/workflows/render-videos.yml` triggers.
- Always include `[skip ci]` in post-ingest cleanup commits that delete `gh_job/` and update `state/processed_registry.json`.
- Never commit `.env`, `state/voices/`, `assets/voices/`, `output/`, or `output_accounts/`.

## 6. Multi-Account / Multi-Phone Distribution (`Gallery Aika`, `Byme22`, `Farid`)
- Every rendered product produces 3 styles (`gaya1_pov`, `gaya2_racun`, `gaya3_listicle`) distributed via `scripts/distribute_accounts.py` (mode `move`) into `output_accounts/<Account>/<category>/` (`Gallery Aika`, `Byme22`, `Farid`), assigning **exactly 1 unique style per product per account** via balanced random permutation so all 3 styles remain evenly split on every phone.
- Auto-runs at the end of `github_runner.py ingest` (unless `--no-distribute` is passed), building per-account `shopee_batch_manifest.csv` and `UPLOAD_MANUAL.txt` and persisting assignments in `state/distribution_registry.json`.
- Two-layer anti-duplicate tracking in `scripts/scan_and_prepare.py` checks **both** `state/processed_registry.json` and physical MP4s in `output/` + `output_accounts/` so moved videos are never re-rendered.
