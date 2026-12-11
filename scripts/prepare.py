"""下処理: npm run prepare

input/ の動画ごとに
  - 長さ・向き・解像度などを調べて work/probe.json にまとめる
  - 0.5秒ごとのコマを時刻付きで並べた一覧画像 work/<動画名>_sheet.jpg（30秒ごとに _sheet_2.jpg …）
  - 顔の位置の目安 work/<動画名>_faces.json（切り取る位置を決める参考）
  - 文字起こし work/<動画名>_transcript.json（faster-whisper、ローカルで実行）
を作る。作ったものは動画が変わらない限り使い回す（--force で作り直す）。
"""

from __future__ import annotations

import argparse
import json
import math
import re
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

# npm install のときに自動で呼ばれる "prepare" では何もしない
if os.environ.get("npm_command") in ("install", "ci"):
    sys.exit(0)

ROOT = Path(__file__).resolve().parent.parent
INPUT = ROOT / "input"
WORK = ROOT / "work"
FONT = ROOT / "assets" / "fonts" / "NotoSansJP-Bold.otf"
FACE_MODEL = ROOT / "models" / "face_detection_yunet_2023mar.onnx"
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm", ".mkv"}

STEP = 0.5  # 一覧画像のコマの間隔（秒）
COLS = 6
ROWS_PER_SHEET = 10  # 1枚あたり 60コマ = 30秒
THUMB_W = 320

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def load_settings() -> dict:
    cfg = json.loads((ROOT / "config.json").read_text(encoding="utf-8-sig"))
    w = cfg.get("whisper", {})
    return {
        "model": w.get("model", "large-v3-turbo"),
        "language": w.get("language"),  # None なら自動判定
    }


def probe(path: Path) -> dict:
    out = subprocess.run(
        [
            "ffprobe", "-v", "error", "-show_entries",
            "stream=codec_type,width,height,r_frame_rate:stream_side_data=rotation:stream_tags=rotate:format=duration",
            "-of", "json", str(path),
        ],
        capture_output=True, text=True, encoding="utf-8", check=True,
    )
    j = json.loads(out.stdout)
    video = next((s for s in j.get("streams", []) if s.get("codec_type") == "video"), None)
    if video is None:
        raise RuntimeError(f"{path.name} に映像がありません")
    has_audio = any(s.get("codec_type") == "audio" for s in j["streams"])
    rot = 0
    for d in video.get("side_data_list", []) or []:
        if "rotation" in d:
            rot = int(float(d["rotation"]))
    rot = rot or int(video.get("tags", {}).get("rotate", 0) or 0)
    w, h = video["width"], video["height"]
    if abs(rot) % 180 == 90:
        w, h = h, w
    num, den = (video.get("r_frame_rate") or "0/1").split("/")
    fps = float(num) / float(den) if float(den) else 0
    ratio = w / h
    orientation = "縦" if ratio < 0.9 else "横" if ratio > 1.1 else "正方形"
    return {
        "file": path.name,
        "duration": round(float(j["format"]["duration"]), 3),
        "width": w,
        "height": h,
        "orientation": orientation,
        "fps": round(fps, 3),
        "hasAudio": has_audio,
    }


def extract_frames(path: Path, tmp: Path) -> list[tuple[float, Path]]:
    """0.5秒ごとの区間の、最初のコマを取り出す。時刻は実際のコマの時刻（showinfo の pts_time）。

    fps フィルタはコマの選び方の都合で、ラベルの時刻と実際の時刻が 0.2〜0.5秒ずれるので使わない。
    """
    per = 1 / STEP
    proc = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-y", "-i", str(path), "-an",
            "-vf", f"select='isnan(prev_t)+gt(floor(t*{per:g}),floor(prev_t*{per:g}))',showinfo,scale={THUMB_W}:-2",
            "-fps_mode", "vfr", "-q:v", "3", str(tmp / "f_%05d.jpg"),
        ],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if proc.returncode != 0:
        raise RuntimeError(f"コマを取り出せませんでした: {proc.stderr[-500:]}")
    times = [float(m) for m in re.findall(r"pts_time:\s*([0-9.]+)", proc.stderr)]
    files = sorted(tmp.glob("f_*.jpg"))
    if len(times) != len(files):
        times = [i * STEP for i in range(len(files))]
    return [(round(t, 2), f) for t, f in zip(times, files)]


def make_sheets(name: str, frames: list[tuple[float, Path]]) -> list[str]:
    from PIL import Image, ImageDraw, ImageFont

    font = ImageFont.truetype(str(FONT), 30) if FONT.exists() else ImageFont.load_default()
    per_sheet = COLS * ROWS_PER_SHEET
    sheets = []
    for n in range(math.ceil(len(frames) / per_sheet)):
        chunk = frames[n * per_sheet:(n + 1) * per_sheet]
        first = Image.open(chunk[0][1])
        tw, th = first.size
        rows = math.ceil(len(chunk) / COLS)
        sheet = Image.new("RGB", (COLS * tw, rows * th), "black")
        draw = ImageDraw.Draw(sheet)
        for i, (t, f) in enumerate(chunk):
            x, y = (i % COLS) * tw, (i // COLS) * th
            sheet.paste(Image.open(f).convert("RGB"), (x, y))
            label = f"{t:.2f}s"
            box = draw.textbbox((0, 0), label, font=font)
            draw.rectangle([x, y, x + box[2] + 12, y + box[3] + 10], fill="black")
            draw.text((x + 6, y + 2), label, font=font, fill="#FFE000")
            draw.rectangle([x, y, x + tw - 1, y + th - 1], outline="#444444")
        suffix = "" if n == 0 else f"_{n + 1}"
        out = WORK / f"{name}_sheet{suffix}.jpg"
        sheet.save(out, quality=85)
        sheets.append(out.name)
    return sheets


def detect_faces(name: str, frames: list[tuple[float, Path]], info: dict) -> dict | None:
    """各コマの顔の中心（元動画に対する 0〜1 の割合）。切り取り位置の参考にする"""
    try:
        import cv2
        import numpy as np
    except ImportError:
        return None
    if not FACE_MODEL.exists():
        return None
    detector = None
    result = []
    for t, f in frames:
        # cv2.imread は日本語を含むパスを読めないので、バイト列から読む
        img = cv2.imdecode(np.fromfile(str(f), dtype=np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            continue
        h, w = img.shape[:2]
        if detector is None:
            model = np.fromfile(str(FACE_MODEL), dtype=np.uint8)
            detector = cv2.FaceDetectorYN.create("onnx", model, np.array([], dtype=np.uint8), (w, h), 0.7)
        detector.setInputSize((w, h))
        _, faces = detector.detect(img)
        boxes = []
        for face in faces if faces is not None else []:
            x, y, bw, bh = face[:4]
            boxes.append({
                "cx": round(float((x + bw / 2) / w), 3),
                "cy": round(float((y + bh / 2) / h), 3),
                "size": round(float(bw / w), 3),
            })
        boxes.sort(key=lambda b: -b["size"])
        result.append({"t": t, "faces": boxes})
    data = {"file": info["file"], "step": STEP, "frames": result}
    (WORK / f"{name}_faces.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return data


_model = None


def transcribe(path: Path, info: dict, settings: dict) -> dict:
    global _model
    if not info["hasAudio"]:
        return {"file": path.name, "language": None, "segments": []}
    from faster_whisper import WhisperModel

    if _model is None:
        print(f"  文字起こしモデル {settings['model']} を読み込み中…（初回は時間がかかります）")
        _model = WhisperModel(settings["model"], device="cpu", compute_type="int8")
    segments, meta = _model.transcribe(
        str(path),
        language=settings["language"],
        word_timestamps=True,
        vad_filter=True,
        condition_on_previous_text=False,
    )
    out = []
    for s in segments:
        text = s.text.strip()
        if not text:
            continue
        out.append({
            "start": round(s.start, 2),
            "end": round(s.end, 2),
            "text": text,
            "words": [
                {"start": round(w.start, 2), "end": round(w.end, 2), "word": w.word.strip()}
                for w in (s.words or [])
            ],
        })
    return {
        "file": path.name,
        "language": meta.language,
        "languageProbability": round(meta.language_probability, 3),
        "segments": out,
    }


def fresh(out: Path, src: Path) -> bool:
    return out.exists() and out.stat().st_mtime >= src.stat().st_mtime


def main() -> int:
    ap = argparse.ArgumentParser(description="ランキングショートの下処理")
    ap.add_argument("--force", action="store_true", help="作ったものを使い回さず作り直す")
    ap.add_argument("--no-transcribe", action="store_true", help="文字起こしをしない")
    args = ap.parse_args()

    for tool in ("ffmpeg", "ffprobe"):
        if shutil.which(tool) is None:
            print(f"{tool} が見つかりません。FFmpeg を入れてください")
            return 1

    WORK.mkdir(exist_ok=True)
    videos = sorted(p for p in INPUT.iterdir() if p.suffix.lower() in VIDEO_EXT)
    if not videos:
        print("input/ に動画がありません")
        return 1
    if len(videos) != 5:
        print(f"input/ の動画が {len(videos)} 本です。5本ちょうどにしてからやり直してください:")
        for v in videos:
            print(f"  - {v.name}")
        return 2
    settings = load_settings()

    clips = []
    for path in videos:
        name = path.stem
        print(f"■ {path.name}")
        info = probe(path)
        print(f"  {info['duration']:.1f}秒 / {info['width']}×{info['height']}（{info['orientation']}）"
              f" / {info['fps']}fps / 音声{'あり' if info['hasAudio'] else 'なし'}")

        sheet = WORK / f"{name}_sheet.jpg"
        faces_path = WORK / f"{name}_faces.json"
        if args.force or not fresh(sheet, path) or not fresh(faces_path, path):
            with tempfile.TemporaryDirectory() as tmp:
                frames = extract_frames(path, Path(tmp))
                info["sheets"] = make_sheets(name, frames)
                detect_faces(name, frames, info)
        else:
            info["sheets"] = sorted(p.name for p in WORK.glob(f"{name}_sheet*.jpg"))
        print(f"  一覧画像: {', '.join(info['sheets'])}")

        tr_path = WORK / f"{name}_transcript.json"
        if args.no_transcribe:
            pass
        elif args.force or not fresh(tr_path, path):
            tr = transcribe(path, info, settings)
            tr_path.write_text(json.dumps(tr, ensure_ascii=False, indent=1), encoding="utf-8")
        if tr_path.exists():
            tr = json.loads(tr_path.read_text(encoding="utf-8"))
            info["language"] = tr.get("language")
            info["segments"] = len(tr["segments"])
            info["speechSeconds"] = round(sum(s["end"] - s["start"] for s in tr["segments"]), 1)
            print(f"  文字起こし: {info['segments']}発言（言語 {info['language']}、話している時間 {info['speechSeconds']}秒）")
        clips.append(info)

    summary = {"count": len(clips), "clips": clips}
    (WORK / "probe.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding="utf-8")

    print()
    print(f"動画 {len(clips)} 本 → work/probe.json")
    notes = []
    for c in clips:
        if c["duration"] > 180:
            notes.append(f"{c['file']} は {c['duration']:.0f}秒あり長めです（見せ場は最長15秒で切り出します）")
        if c.get("segments") == 0:
            notes.append(f"{c['file']} は会話が見つかりませんでした")
    for n in notes:
        print(f"注意: {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
