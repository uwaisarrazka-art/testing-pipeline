"""Headless Kaggle GPU runner for F5-TTS-Indo HQ batch voice generation."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.scan_and_prepare import load_config
from scripts.voice_pack_manager import cmd_import

DATASET_SLUG = "affiliate-voice-job"
KERNEL_SLUG = "affiliate-voice-f5-tts-hq"


def _run_kaggle(args: list[str]) -> subprocess.CompletedProcess[str]:
    cmd = ["kaggle", *args]
    print("[kaggle]", " ".join(cmd))
    return subprocess.run(cmd, capture_output=True, text=True, check=False)


def push_voice_job(cfg: dict[str, Any], job_zip: Path) -> str:
    username = cfg["kaggle"]["username"]
    ds_ref = f"{username}/{DATASET_SLUG}"
    kernel_ref = f"{username}/{KERNEL_SLUG}"
    staging = Path(cfg["stagingDir"])
    ds_dir = staging / "kaggle_voice_dataset"
    kn_dir = staging / "kaggle_voice_kernel"

    for d in (ds_dir, kn_dir):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True, exist_ok=True)

    # 1. Stage dataset
    shutil.copy2(job_zip, ds_dir / job_zip.name)
    ds_meta = {
        "title": "Affiliate Voice Job",
        "id": ds_ref,
        "licenses": [{"name": "CC0-1.0"}],
    }
    (ds_dir / "dataset-metadata.json").write_text(json.dumps(ds_meta, indent=2), encoding="utf-8")

    # Try version update first; create if new
    res_v = _run_kaggle(["datasets", "version", "-p", str(ds_dir), "-m", f"Update {job_zip.name}", "--dir-mode", "zip"])
    if res_v.returncode != 0:
        print(f"[kaggle] Dataset version failed ({res_v.stdout.strip()} {res_v.stderr.strip()}); creating new private dataset...")
        res_c = _run_kaggle(["datasets", "create", "-p", str(ds_dir), "--dir-mode", "zip"])
        if res_c.returncode != 0:
            raise RuntimeError(f"Kaggle dataset create failed:\n{res_c.stdout}\n{res_c.stderr}")
        print(res_c.stdout.strip())
    else:
        print(res_v.stdout.strip())

    # Wait briefly for dataset version to become active on Kaggle backend
    print("[kaggle] Waiting 12s for dataset propagation...")
    time.sleep(12)

    # 2. Stage & push GPU kernel
    nb_src = PROJECT_ROOT / "kaggle" / "generate_voice_f5tts_kaggle.ipynb"
    shutil.copy2(nb_src, kn_dir / nb_src.name)
    kn_meta = {
        "id": kernel_ref,
        "title": "Affiliate Voice F5-TTS HQ",
        "code_file": nb_src.name,
        "language": "python",
        "kernel_type": "notebook",
        "is_private": True,
        "enable_gpu": True,
        "enable_tpu": False,
        "enable_internet": True,
        "dataset_sources": [ds_ref],
        "competition_sources": [],
        "kernel_sources": [],
    }
    (kn_dir / "kernel-metadata.json").write_text(json.dumps(kn_meta, indent=2), encoding="utf-8")

    res_k = _run_kaggle(["kernels", "push", "-p", str(kn_dir)])
    if res_k.returncode != 0:
        raise RuntimeError(f"Kaggle kernel push failed:\n{res_k.stdout}\n{res_k.stderr}")
    print(res_k.stdout.strip())
    return kernel_ref


def poll_and_download(cfg: dict[str, Any], kernel_ref: str, poll_sec: int = 20, max_wait_min: int = 35) -> Path:
    out_dir = Path(cfg["stagingDir"]) / "kaggle_voice_output"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    deadline = time.time() + max_wait_min * 60
    last_status = ""
    while time.time() < deadline:
        res = _run_kaggle(["kernels", "status", kernel_ref])
        txt = (res.stdout + " " + res.stderr).strip()
        if txt != last_status:
            print(f"[status] {txt}")
            last_status = txt
        low = txt.lower()
        if "complete" in low:
            break
        if "error" in low or "cancel" in low:
            # Pull log/output for diagnostics
            _run_kaggle(["kernels", "output", kernel_ref, "-p", str(out_dir)])
            raise RuntimeError(f"Kaggle kernel failed: {txt}\nCheck logs in {out_dir}")
        time.sleep(poll_sec)
    else:
        raise TimeoutError(f"Kaggle kernel timed out after {max_wait_min} min.")

    res_out = _run_kaggle(["kernels", "output", kernel_ref, "-p", str(out_dir)])
    if res_out.returncode != 0:
        raise RuntimeError(f"Failed downloading kernel output:\n{res_out.stdout}\n{res_out.stderr}")
    print(res_out.stdout.strip())

    zips = sorted(out_dir.glob("voice_pack*.zip"))
    if not zips:
        raise FileNotFoundError(f"No voice_pack*.zip found in {out_dir}. Files: {list(out_dir.iterdir())}")
    return zips[0]


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(line_buffering=True)
    parser = argparse.ArgumentParser(description="Run F5-TTS-Indo HQ voice batch on Kaggle GPU via CLI.")
    parser.add_argument("--zip", type=Path, default=None, help="Path to voice_job_batch_*.zip")
    parser.add_argument("--push-only", action="store_true", help="Only push dataset & kernel without waiting")
    parser.add_argument("--poll-only", action="store_true", help="Only poll existing kernel & import output")
    args = parser.parse_args()

    cfg = load_config()
    username = cfg["kaggle"]["username"]
    kernel_ref = f"{username}/{KERNEL_SLUG}"

    if not args.poll_only:
        job_zip = args.zip
        if job_zip is None:
            cands = sorted((Path(cfg["stagingDir"]) / "colab_upload").glob("voice_job_batch_*.zip"), key=lambda p: p.stat().st_mtime, reverse=True)
            if not cands:
                raise FileNotFoundError("No voice_job_batch_*.zip found in staging/colab_upload/")
            job_zip = cands[0]
        kernel_ref = push_voice_job(cfg, job_zip)
        if args.push_only:
            return 0

    voice_pack_zip = poll_and_download(cfg, kernel_ref)
    print(f"[done] Downloaded voice pack: {voice_pack_zip}")
    rc = cmd_import(cfg, argparse.Namespace(source=str(voice_pack_zip)))
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
