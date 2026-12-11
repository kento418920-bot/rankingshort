"""URL から動画を取り込む: npm run fetch -- <URL> <URL> <URL> <URL> <URL>

- yt-dlp で YouTube・TikTok などの動画を input/ に mp4 で保存する
- どの動画をどこから取ったか（URL・タイトル・投稿者）を work/sources.json に記録する。
  書き出し（npm run render）のとき、YouTube 用の説明文に出典として入る
- input/ に前の動画が残っていたら止める（--replace を付けると input/_old/<日時>/ に移してから取り込む）
- ロゴの透かしなどは消さない

投稿者の許諾がある動画に使うこと。
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INPUT = ROOT / "input"
WORK = ROOT / "work"
SOURCES = WORK / "sources.json"
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm", ".mkv"}

# 縦横とも 1920px 以下（横長なら 1080p、縦長なら 1080×1920 まで）。H.264 を優先（Remotion で読みやすい）
_S = "[height<=1920][width<=1920]"
FORMAT = f"bv*{_S}[vcodec^=avc1]+ba[ext=m4a]/bv*{_S}+ba/b{_S}/b"
LONG_SECONDS = 180

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def safe(text: str, limit: int = 30) -> str:
    text = re.sub(r'[\\/:*?"<>|\s#%&{}$!\'@+`=]+', "_", text or "").strip("._")
    return text[:limit].rstrip("._")


def load_sources() -> dict:
    if SOURCES.exists():
        return json.loads(SOURCES.read_text(encoding="utf-8"))
    return {}


def existing_videos() -> list[Path]:
    INPUT.mkdir(exist_ok=True)
    return sorted(p for p in INPUT.iterdir() if p.is_file() and p.suffix.lower() in VIDEO_EXT)


def move_old(videos: list[Path]) -> Path:
    dest = INPUT / "_old" / datetime.now().strftime("%Y%m%d_%H%M%S")
    dest.mkdir(parents=True, exist_ok=True)
    for v in videos:
        shutil.move(str(v), dest / v.name)
    return dest


def video_codec(path: Path) -> str:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name",
         "-of", "csv=p=0", str(path)],
        capture_output=True, text=True,
    )
    return out.stdout.strip()


def fetch_one(url: str, index: int) -> dict:
    import yt_dlp

    ffmpeg = shutil.which("ffmpeg")
    base = {"quiet": True, "no_warnings": True, "noplaylist": True, "noprogress": True}
    if ffmpeg:
        base["ffmpeg_location"] = str(Path(ffmpeg).parent)
    with yt_dlp.YoutubeDL(base) as ydl:
        info = ydl.extract_info(url, download=False)
    if info.get("_type") == "playlist":
        raise RuntimeError("再生リストの URL です。動画1本の URL を指定してください")

    platform = safe((info.get("extractor_key") or "web").lower(), 12)
    vid = safe(info.get("id") or "video", 24)
    name = f"{index:02d}_{platform}_{vid}"
    out = INPUT / f"{name}.mp4"
    duration = info.get("duration")
    print(f"  {info.get('title') or '(タイトルなし)'}")
    print(f"  投稿者: {info.get('uploader') or info.get('channel') or '?'} / 長さ: {info.get('duration_string') or '?'}")

    opts = dict(base, format=FORMAT, merge_output_format="mp4", outtmpl=str(INPUT / f"{name}.%(ext)s"))
    with yt_dlp.YoutubeDL(opts) as ydl:
        ydl.download([info.get("webpage_url") or url])
    got = out if out.exists() else next(
        (p for p in INPUT.glob(f"{name}.*") if p.suffix.lower() in VIDEO_EXT), None
    )
    if got is None:
        raise RuntimeError("ダウンロードしたファイルが見つかりません")
    # H.264 の mp4 でなければ変換する（TikTok は HEVC が多く、Remotion や Chrome で読めないことがある）
    codec = video_codec(got)
    if got != out or codec != "h264":
        print(f"  {codec or '?'} → H.264 に変換中…")
        tmp = INPUT / f"{name}.converting.mp4"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(got), "-c:v", "libx264", "-crf", "18",
             "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
             "-movflags", "+faststart", str(tmp)],
            check=True,
        )
        got.unlink()
        tmp.replace(out)

    return {
        "file": out.name,
        "url": url,
        "webpageUrl": info.get("webpage_url") or url,
        "platform": info.get("extractor_key"),
        "id": info.get("id"),
        "title": info.get("title"),
        "uploader": info.get("uploader") or info.get("channel"),
        "uploaderId": info.get("uploader_id"),
        "uploaderUrl": info.get("uploader_url") or info.get("channel_url"),
        "duration": duration,
        "fetchedAt": datetime.now().isoformat(timespec="seconds"),
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="URL から動画を input/ に取り込む")
    ap.add_argument("urls", nargs="+", help="動画の URL（5つ）")
    ap.add_argument("--replace", action="store_true", help="input/ の前の動画を input/_old/ に移してから取り込む")
    args = ap.parse_args()

    urls = [u.strip() for u in args.urls if u.strip()]
    bad = [u for u in urls if not re.match(r"^https?://", u)]
    if bad:
        print("URL ではないものがあります:")
        for u in bad:
            print(f"  - {u}")
        return 1
    if len(set(urls)) != len(urls):
        print("同じ URL が2回以上あります")
        return 1
    if len(urls) != 5:
        print(f"URL が {len(urls)} 個です。5つちょうど指定してください")
        return 2

    try:
        import yt_dlp  # noqa: F401
    except ImportError:
        print("yt-dlp が入っていません。次を実行してください: pip install -U yt-dlp")
        return 1

    old = existing_videos()
    if old:
        if not args.replace:
            print(f"input/ に前の動画が {len(old)} 本あります。")
            print("消さずに input/_old/ へ移して取り込むときは --replace を付けてください:")
            print("  npm run fetch -- --replace <URL> …")
            return 3
        dest = move_old(old)
        print(f"前の動画 {len(old)} 本を {dest.relative_to(ROOT)} に移しました")

    WORK.mkdir(exist_ok=True)
    sources = {}
    failed = []
    for i, url in enumerate(urls, start=1):
        print(f"■ {i}/5 {url}")
        try:
            rec = fetch_one(url, i)
        except Exception as e:  # yt-dlp の例外は種類が多いので、まとめて伝える
            msg = str(e).splitlines()[0] if str(e) else type(e).__name__
            print(f"  失敗: {msg}")
            failed.append(url)
            continue
        sources[rec["file"]] = rec
        size = (INPUT / rec["file"]).stat().st_size / 1e6
        print(f"  → input/{rec['file']}（{size:.1f} MB）")
        if rec["duration"] and rec["duration"] > LONG_SECONDS:
            print(f"  注意: {rec['duration']:.0f}秒あり長めです（文字起こしに時間がかかります）")

    SOURCES.write_text(json.dumps(sources, ensure_ascii=False, indent=2), encoding="utf-8")
    print()
    print(f"取り込み {len(sources)}/5 本 → input/、出典 → work/sources.json")
    if failed:
        print("取り込めなかった URL:")
        for u in failed:
            print(f"  - {u}")
        print("yt-dlp が古いと失敗することがあります: pip install -U yt-dlp")
        return 4
    return 0


if __name__ == "__main__":
    sys.exit(main())
