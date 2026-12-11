# ランキングショート自動作成

短い動画5本（mp4）を `input/` に入れて（または YouTube・TikTok などの URL を5つ貼って）、
Claude Code で `/ranking-short` と打つと、縦型（1080×1920）のランキングショートが `output/` に書き出される。

見せ場・点数・見出し・日本語字幕・タイトルは Claude Code 自身が決める。外部の AI API は使わない。

## はじめての準備

### 1. 必要なものを入れる

| もの | 確かめるコマンド | 入れ方の例（Windows / Mac） |
|---|---|---|
| Claude Code | `claude --version` | https://claude.com/claude-code |
| Git | `git --version` | `winget install Git.Git` / `xcode-select --install` |
| Node.js 20 以上 | `node -v` | `winget install OpenJS.NodeJS.LTS` / `brew install node` |
| FFmpeg | `ffmpeg -version` | `winget install Gyan.FFmpeg` / `brew install ffmpeg` |
| Python 3.11 以上 | `python --version`（Mac は `python3 --version`） | `winget install Python.Python.3.11` / `brew install python@3.11` |

入れたあとは、ターミナル（PowerShell）を開き直す。

### 2. このリポジトリを取ってくる

```powershell
git clone <このリポジトリの URL>
```

```powershell
cd rankingshort
```

### 3. 部品を入れる

```powershell
npm install
```

```powershell
pip install -r requirements.txt
```

Mac で `pip` が見つからないときは `pip3 install -r requirements.txt`。

最初の `npm run prepare`（下処理）のとき、文字起こしのモデル（約1.6GB）が自動でダウンロードされる。
最初の書き出しのときは、Remotion が使うブラウザ（約130MB）が自動でダウンロードされる。

### 4. （見た目を直す人だけ）Remotion 公式の Agent Skills を入れる

画面のデザインを Claude Code に直してもらうときに使う手順書。`/ranking-short` を使うだけなら要らない。

```powershell
git clone --depth 1 https://github.com/remotion-dev/skills "$env:TEMP\remotion-skills"; Copy-Item -Recurse "$env:TEMP\remotion-skills\skills\remotion-best-practices" .claude\skills\
```

Mac は `git clone --depth 1 https://github.com/remotion-dev/skills /tmp/remotion-skills && cp -R /tmp/remotion-skills/skills/remotion-best-practices .claude/skills/`。

### 5. 動くか確かめる

```powershell
npm run lint
```

何も表示されずに終われば OK。

### OneDrive の中に置く人へ

`node_modules`（数百MB・ファイル数が多い）が OneDrive に同期されて重くなる。
OneDrive の外にフォルダを作り、ジャンクション（フォルダの別名）でつなぐと同期されない。`npm install` の前に一度だけ実行する。

```powershell
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\rankingshort\node_modules"; cmd /c mklink /J node_modules "%LOCALAPPDATA%\rankingshort\node_modules"
```

OneDrive の外（例: `C:\work\rankingshort`）に置くなら、この手順は要らない。

## フォルダ

| フォルダ・ファイル | 中身 |
|---|---|
| `input/` | 素材の動画を5本入れる |
| `work/` | 下処理の結果と `plan.json`（台本）、取り込んだ動画の出典 `sources.json` |
| `output/` | 完成した mp4、YouTube 用のタイトル・説明文、確認用の静止画（`check/`） |
| `config.json` | 設定（下の表） |
| `schema/` | `plan.json` と `config.json` の形（JSON Schema） |
| `examples/plan.sample.json` | 手書きの plan の見本 |
| `src/` | Remotion の画面（タイトル帯・順位リスト・メダル・字幕） |
| `scripts/` | 下処理・検証・書き出し |
| `.claude/skills/ranking-short/` | `/ranking-short` の手順書 |
| `requirements.txt` | Python のパッケージ一覧 |
| `docs/reference/` | お手本の画像を置く場所（共有はしていない。下の「見た目の調整」） |

## いつもの使い方

1. `input/` に動画を5本ちょうど入れる（前の動画は消すか別の場所へ）
2. Claude Code でこのフォルダを開いて `/ranking-short` と打つ
3. `output/ranking_<日時>.mp4` と `output/ranking_<日時>_youtube.txt` ができる

動画が5本ちょうどでないときは止まる。

URL から作るときは、`/ranking-short` のあとに YouTube・TikTok などの URL を5つ貼る（下の「URL から取り込む」）。

## URL から取り込む

```powershell
npm run fetch -- <URL1> <URL2> <URL3> <URL4> <URL5>
```

- yt-dlp で動画を `input/01_<サービス>_<ID>.mp4` … に保存する（縦横とも 1920px 以下、mp4）。TikTok に多い HEVC の動画は H.264 に変換する
- URL・タイトル・投稿者を `work/sources.json` に記録する。書き出しのとき、`output/ranking_<日時>_youtube.txt` の説明文に「出典（登場順）」として入る
- URL は5つちょうど。`input/` に前の動画が残っていると止まる。`--replace` を付けると、前の動画を `input/_old/<日時>/` に移してから取り込む（消さない）
- 取り込めないときは yt-dlp を新しくする: `pip install -U yt-dlp`
- 透かし・ロゴは消さない

YouTube・TikTok の規約では、アプリの保存機能以外でのダウンロードは原則として禁止されている。
他人の動画を使ったショートを投稿すると、著作権の申し立てで削除されたり、収益化の対象外（再利用されたコンテンツ）になったりすることがある。
投稿者の許諾がある動画に使うこと。

## 段階1：手書きの plan.json から書き出す（判断なし）

判断を使わずに、見た目だけを確かめる手順。

```powershell
Copy-Item examples\plan.sample.json work\plan.json
```

```powershell
npm run validate
```

```powershell
npm run render
```

- `output/ranking_<日時>.mp4`：完成動画
- `output/check/playing_4.png`・`playing_1.png`：4位・1位を再生中のコマ
- `output/check/compare_4.png`・`compare_1.png`：左がお手本、右が書き出し（`docs/reference/` にお手本の画像があるときだけ）

静止画だけ作り直すときは `npm run stills`（速い）。
Remotion Studio で見ながら調整するときは `npm run studio`（ブラウザで開く）。

`examples/plan.sample.json` は `input/sample_01.mp4`〜`sample_05.mp4` を前提にしている（動画はリポジトリに入っていない）。
手元の動画を5本 `input/` に入れ、`work/plan.json` の `file` をその名前に書き換えて使う。
字幕と見出しは見た目の確認用に手で書いたもので、動画の中身とは関係ない。

### plan.json の形

| 項目 | 意味 |
|---|---|
| `title.line1` / `title.line2` | タイトル1行目（白）／2行目（色付き） |
| `items[].rank` | 順位 1〜5（1つずつ） |
| `items[].file` | `input/` の中のファイル名 |
| `items[].start` / `end` | 見せ場の区間（元動画の秒、4〜15秒） |
| `items[].score` / `reason` | 面白さの点数（1〜10）と理由 |
| `items[].heading` | 見出し（2〜7文字） |
| `items[].crop.focusX` / `focusY` | 映像の枠の中心に置きたい点（元動画に対する 0〜1） |
| `items[].crop.zoom` | さらに拡大する倍率（1〜3、省略時1） |
| `items[].subtitles[]` | 字幕（`start`・`end` は元動画の秒、`text` は14文字以内） |
| `youtube` | YouTube 用のタイトル・説明文・ハッシュタグ |

`npm run validate` は形（JSON Schema）に加えて、順位の重複、区間が動画の長さを超えていないか、
字幕の時間が重なっていないか、区間が15秒以内か、全体が30〜50秒か（目安なので注意だけ）も調べる。

## 段階2：下処理

```powershell
npm run prepare
```

`input/` の動画ごとに `work/` へ次を作る。動画が変わらなければ2回目からは使い回す（作り直すときは `npm run prepare -- --force`）。

| ファイル | 中身 |
|---|---|
| `probe.json` | 長さ・幅・高さ・向き・fps・音声の有無・言語・発言数 |
| `<動画名>_sheet.jpg` | 0.5秒ごとのコマを時刻付きで並べた一覧（30秒ごとに `_sheet_2.jpg` …） |
| `<動画名>_faces.json` | 0.5秒ごとの顔の位置（切り取る位置の参考） |
| `<動画名>_transcript.json` | 発言ごとの開始・終了時刻と文字、単語ごとの時刻 |

文字起こしは faster-whisper を自分の PC の CPU で動かす（API は使わない）。ほかに重い処理が動いていると、20秒の動画でも数分かかることがある。
モデルは `config.json` の `whisper.model`（初期値 `large-v3-turbo`）。話している言語が決まっているなら `whisper.language` に `"en"` などを入れると精度が上がる。

## 段階3：判断と翻訳（/ranking-short）

`/ranking-short` は次を順に行う（詳しくは `.claude/skills/ranking-short/SKILL.md`）。

1. `npm run prepare`
2. Claude Code が一覧画像と文字起こしを見て、動画ごとに見せ場の区間・点数と理由・見出し・切り取る位置を決め、会話を日本語字幕にする
3. 点数で順位を決め、タイトル2行と YouTube 用のタイトル・説明文を作る
4. `work/plan.json` に保存して `npm run validate`
5. `npm run render`。確認用の静止画を見て、顔が切れていれば切り取り位置を直して書き出し直す

外部の AI API は使わない。判断と翻訳は Claude Code 自身が行う。

決めてあるルール:

- 動画が5本ちょうどでないときは止める
- 見せ場は1本あたり4〜15秒（元の動画が長くても）
- 会話がない動画は字幕なしで使う
- 全体の長さは30〜50秒が目安

## 設定（config.json）

| 項目 | 値 | 初期値 | 意味 |
|---|---|---|---|
| `topHeading` | `normal` / `titleWanted` | `normal` | 1位の見出しを普通の見出しにするか「タイトル募集中」（コメントを促す）にするか |
| `titleLine2Color` | `yellow` / `cyan` / `pink` | `yellow` | タイトル2行目の色 |
| `sfx.enabled` | `true` / `false` | `false` | 順位が切り替わるときの効果音（`public/sfx/switch.wav`。差し替え可） |
| `sfx.volume` | 0〜1 | 0.6 | 効果音の音量 |
| `bgm.enabled` | `true` / `false` | `false` | BGM。`public/bgm/bgm.mp3` を自分で置いてから `true` にする |
| `bgm.volume` | 0〜1 | 0.1 | BGM の音量 |
| `originalVolume` | 0〜2 | 1 | 元の音声の音量 |
| `whisper.model` | 文字列 | `large-v3-turbo` | 文字起こしのモデル |
| `whisper.language` | `"en"` など / `null` | `null` | 話している言語（`null` は自動判定） |

試しに別の設定で書き出すときは、設定ファイルを別に作って `npm run render -- --config 別の設定.json`。

## 見た目の調整

位置・大きさ・色はすべて `src/layout.ts` にまとめてある（お手本を 1080×1920 に換算した値）。
メダルの絵は `src/components/Medal.tsx`（SVG）。

お手本の画像（伸びているランキングショートのスクリーンショット）は、他人の動画なのでリポジトリに入れていない。
比べながら調整するときは、`docs/reference/` に `reference_playing_4.png`（4位を再生中）と `reference_playing_1.png`（1位を再生中）を置くと、
`npm run stills` で `output/check/compare_*.png` に並べた画像ができる。

## 作らないもの

- 素材の透かし・ロゴ・焼き込み字幕を消したりぼかしたりする機能

## フォント

`assets/fonts/NotoSansJP-Bold.otf`（一覧画像の時刻）と `public/fonts/NotoSansJP-Black.otf`（画面の文字）を使っている。
どちらも SIL Open Font License 1.1（`OFL.txt`）で、再配布できる。

## Remotion のライセンス

Remotion は、個人と社員3人以下の会社は無料、それより大きい会社は有料ライセンスが必要。
https://www.remotion.dev/license で自分がどちらに当たるか確かめること。
