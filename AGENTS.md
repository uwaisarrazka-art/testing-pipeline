# Affiliate Video Automation — Workspace Guardrails

Strict invariants for all work inside this repository.

## 1. Default Reference Voice & F5-TTS Safety
- Always keep the original Botol Minum affiliate voice (`assets/voices/Sample Suara.mp3`, ~6.27s) as the default reference voice, paired with its exact spelled-out transcript in `assets/voices/Sample Suara.txt` (`empat puluh persen.`, never raw digits like `40%`).
- NEVER apply `silenceremove` with `stop_periods=1` (or aggressive mid-clip silence cuts) to `ref_audio` — it truncates multi-sentence references, causing 2x speech speed and reference-text leaks. Only use `highpass=f=70,loudnorm=I=-18:TP=-2:LRA=9` on `ref_audio`, and use the `areverse` start/end-only trim on generated segments.
- Recommended F5-TTS base speeds for this default voice: `gaya1_pov: 1.02`, `gaya2_racun: 1.08`, `gaya3_listicle: 1.04` (`nfe_step=40`, `cfg_strength=2.2`).

## 2. Mandatory Pre-Render Audio QA Gate
- NEVER run `github_runner.py stage` or push a render batch before completing BOTH checks on newly imported voice packs:
  1. Automated check across 100% of files: `validate_voice_pack_dir` passes and speaking rate stays in natural range (`1.9 <= words/sec <= 3.5`, no anomalies).
  2. Direct listening check: inspect at least 2–3 generated MP3 files across different products/styles via `read_file` to verify natural cadence, zero reference-text leakage, clean pronunciation, and intact sentence endings.

## 3. Indonesian TTS Script Standards (`v3+`)
- Every `spokenText` in `state/scripts/<itemId>_scripts_enhanced.json` (`generatedBy: "antigravity_bespoke_v3"`) must contain ZERO raw digits, ZERO abbreviated units (`ml`, `gr`, `rb`, `Rp`, `%`), and ZERO raw list markers (`01.`, `02.`, `03.` → use `Pertama,`, `Kedua,`, `Ketiga,`).
- Always validate with `validate_enhanced_scripts(payload, strict_tts=True)` and keep `scripts/tts_normalizer.py` synchronized with both `colab/generate_voice_f5tts.ipynb` and `kaggle/generate_voice_f5tts_kaggle.ipynb`.

## 4. Visual Engine v4 Invariants (Neo-Y2K Acid-Pop Editorial)
- Base visual identity (derived from `remotion_video_analysis.json`): warm cream canvas (`#F6F3D9`), crisp ink (`#0E0907`), vibrant neon edge gradients (`#C753E1`, `#B653EC`, `#90FC41`, `#B4FE7C`, `#EF22C7`, `#1FC1F9`, `#EBDE53`), corner-hugging holographic metaball blobs & looping rainbow brush ribbons, minimalist vector icon glyphs (`sunburst`, `flower`, `asterisk`, `hourglass`, `bowtie`, `infinity`, `doubleChevron`, `arrow`), and signature black-tab + vibrant chip (`#EF22C7` / `#90FC41` / `#1FC1F9`) labels.
- Typography: `Archivo` (weights `700`/`800`/`900`, normal — never italic), with deterministic glyph-scramble headline reveal (`ScrambleHeadline`) and mobile-readable sizing (`42–48px` titles, `20–24px` tracked badges/bullets, `50–54px` Neo-Y2K high-contrast karaoke captions).
- Motion: vertical `slotPushUp` transitions between scenes (`cubic-bezier(0.79, 0, 0.49, 0.75)` with `#F6F3D9` cream gap) and gentle micro-float hold on decorative blobs/ribbons.
- Strict Zero / Minimal Crop Rule: distribute `50% fullscreen` and `50% framed` evenly across batches; keep hero product media large and uncropped (`0%` crop on 3:4/1:1/16:9 media and fullscreen 9:16 video; hard-clamped `<= 4.5%` preferred, **never > 10%** total crop on framed 9:16 videos; never use destructive dual-split strips or video zoom).
- Randomize across all 10 bright Neo-Y2K backdrops (`0..9`) with 3 distinct backdrops per product and full `0..9` coverage across framed videos.
- Always rank review videos with `select_best_review_videos(..., max_selected=5)` so blurry low-res or landscape clips are excluded.

## 5. Git & GitHub Actions Push Rules
- Before pushing large `gh_job/` render commits on Windows, always use:
  `git -c http.postBuffer=524288000 -c http.version=HTTP/1.1 push`
- Confirm `gh_job/batch_manifest.json` is included in the commit so `.github/workflows/render-videos.yml` triggers.
- Always include `[skip ci]` in post-ingest cleanup commits that delete `gh_job/` and update `state/processed_registry.json`.
- Never commit `.env`, `state/voices/`, or `assets/voices/`.
