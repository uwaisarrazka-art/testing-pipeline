"""Merge parallel GitHub Actions style outputs into unified batch_report.json + descriptions_summary.csv and verify via ffprobe."""

from __future__ import annotations

import argparse
import csv
import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

STYLE_ORDER = {"gaya1_pov": 0, "gaya2_racun": 1, "gaya3_listicle": 2}


def probe_mp4(mp4_path: Path) -> dict[str, Any]:
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(mp4_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0:
        return {"width": 0, "height": 0, "durationSec": 0.0, "hasAudio": False}
    data = json.loads(res.stdout or "{}")
    streams = data.get("streams", [])
    v_st = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_st = next((s for s in streams if s.get("codec_type") == "audio"), None)
    dur = float(data.get("format", {}).get("duration") or (v_st or {}).get("duration") or 0.0)
    return {
        "width": int((v_st or {}).get("width") or 0),
        "height": int((v_st or {}).get("height") or 0),
        "durationSec": round(dur, 2),
        "hasAudio": a_st is not None,
    }


def merge_outputs(in_dir: Path, out_dir: Path) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    report_files = sorted(in_dir.glob("batch_report*.json"))
    if not report_files:
        raise FileNotFoundError(f"No batch_report*.json found in {in_dir}")

    merged_products: dict[str, dict[str, Any]] = {}
    for rf in report_files:
        rep = json.loads(rf.read_text(encoding="utf-8"))
        for prod in rep.get("products", []):
            iid = str(prod["itemId"])
            entry = merged_products.setdefault(
                iid,
                {
                    "itemId": iid,
                    "category": prod.get("category", ""),
                    "folderName": prod.get("folderName", ""),
                    "scriptSource": prod.get("scriptSource", ""),
                    "outputs": [],
                },
            )
            entry["outputs"].extend(prod.get("outputs", []))

    summary_lines = [
        "### Rendered Affiliate Videos",
        "",
        "| Item ID | Style | Video File | Dimensions | Duration | Size |",
        "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ]

    total_videos = 0
    for iid, prod in merged_products.items():
        prod["outputs"].sort(key=lambda o: STYLE_ORDER.get(o.get("styleId", ""), 99))
        for o in prod["outputs"]:
            mp4_src = in_dir / o["mp4File"]
            txt_src = in_dir / o["txtFile"]
            if not mp4_src.is_file():
                raise FileNotFoundError(f"Missing MP4 in merged artifacts: {mp4_src}")

            probe = probe_mp4(mp4_src)
            if (
                probe["width"] != 1080
                or probe["height"] != 1920
                or not probe["hasAudio"]
                or probe["durationSec"] < 10.0
            ):
                raise RuntimeError(f"FFprobe verification failed for {mp4_src.name}: {probe}")

            mp4_dst = out_dir / o["mp4File"]
            mp4_dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(mp4_src, mp4_dst)
            if txt_src.is_file():
                shutil.copy2(txt_src, out_dir / o["txtFile"])

            json_rel = o.get("jsonFile") or str(Path(o["mp4File"]).with_suffix(".json")).replace("\\", "/")
            json_src = in_dir / json_rel
            if json_src.is_file():
                json_dst = out_dir / json_rel
                json_dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(json_src, json_dst)
                o["jsonFile"] = json_rel

            size_mb = mp4_dst.stat().st_size / (1024 * 1024)
            summary_lines.append(
                f"| {iid} | {o['styleId']} | `{mp4_dst.name}` | {probe['width']}x{probe['height']} | {probe['durationSec']}s | {size_mb:.2f} MB |"
            )
            total_videos += 1

    # Merge descriptions_summary_*.csv
    csv_files = sorted(in_dir.glob("descriptions_summary*.csv"))
    csv_rows: list[dict[str, str]] = []
    fieldnames: list[str] = []
    for cf in csv_files:
        with cf.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            if reader.fieldnames and not fieldnames:
                fieldnames = list(reader.fieldnames)
            for row in reader:
                csv_rows.append(row)

    csv_rows.sort(key=lambda r: (r.get("itemId", ""), STYLE_ORDER.get(r.get("styleId", ""), 99)))
    if fieldnames and csv_rows:
        with (out_dir / "descriptions_summary.csv").open("w", newline="", encoding="utf-8-sig") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(csv_rows)

    merged_report = {
        "mode": "github_actions_parallel",
        "totalProducts": len(merged_products),
        "totalVideosPlanned": total_videos,
        "csvSummary": "descriptions_summary.csv",
        "products": list(merged_products.values()),
    }
    (out_dir / "batch_report.json").write_text(
        json.dumps(merged_report, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    summary_text = "\n".join(summary_lines) + "\n"
    print(summary_text)
    gh_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if gh_summary:
        with open(gh_summary, "a", encoding="utf-8") as sf:
            sf.write(summary_text)
    return merged_report


def main() -> int:
    parser = argparse.ArgumentParser(description="Merge parallel style outputs from GitHub Actions.")
    parser.add_argument("--in-dir", type=Path, required=True)
    parser.add_argument("--out-dir", type=Path, required=True)
    args = parser.parse_args()
    merge_outputs(args.in_dir, args.out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
