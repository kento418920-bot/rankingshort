// plan.json と config.json から縦型ランキングショートを書き出す
//   npm run render                 … output/ に mp4・確認用の静止画・YouTube用テキストを出す
//   npm run render -- --plan x.json … 別の plan を使う（--config y.json で別の設定）
//   npm run stills                 … 確認用の静止画だけ（4位・1位再生中）
//   npm run studio                 … Remotion Studio でプレビュー
import {execFileSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {loadConfig, loadPlan, INPUT_DIR, OUTPUT_DIR, PUBLIC_DIR, ROOT, WORK_DIR} from './lib/plan.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const FPS = 30;
const COMPOSITION = 'RankingShort';

const stamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};

// input/ の素材を public/input/ から見えるようにする（同じドライブならハードリンクでコピーしない）
const linkInputs = (files) => {
  const dir = path.join(PUBLIC_DIR, 'input');
  fs.rmSync(dir, {recursive: true, force: true});
  fs.mkdirSync(dir, {recursive: true});
  for (const f of files) {
    const src = path.join(INPUT_DIR, f);
    const dst = path.join(dir, f);
    try {
      fs.linkSync(src, dst);
    } catch {
      fs.copyFileSync(src, dst);
    }
  }
};

// 再生順（5位→1位）の各区間の開始フレーム
const timeline = (items) => {
  let cursor = 0;
  return [...items]
    .sort((a, b) => b.rank - a.rank)
    .map((item) => {
      const dur = Math.max(1, Math.round((item.end - item.start) * FPS));
      const t = {item, start: cursor, dur};
      cursor += dur;
      return t;
    });
};

// 「◯位を再生中」の確認用フレーム：最初の字幕の真ん中、字幕がなければ区間の真ん中
const checkFrame = (t) => {
  const sub = t.item.subtitles.find((s) => s.end > t.item.start && s.start < t.item.end);
  const sec = sub
    ? (Math.max(sub.start, t.item.start) + Math.min(sub.end, t.item.end)) / 2 - t.item.start
    : (t.item.end - t.item.start) / 2;
  return t.start + Math.min(t.dur - 1, Math.round(sec * FPS));
};

// URL から取り込んだ動画の出典（work/sources.json）を、登場順（5位→1位）に並べる
const creditLines = (plan) => {
  const file = path.join(WORK_DIR, 'sources.json');
  if (!fs.existsSync(file)) return [];
  const sources = JSON.parse(fs.readFileSync(file, 'utf8'));
  return [...plan.items]
    .sort((a, b) => b.rank - a.rank)
    .filter((i) => sources[i.file])
    .map((i) => {
      const s = sources[i.file];
      // TikTok の uploader_id は数字なので出さない
      const rawId = String(s.uploaderId ?? '').replace(/^@/, '');
      const id = /^\d+$/.test(rawId) ? '' : rawId;
      const name = s.uploader ?? '';
      const who = name
        ? `${name}${id && id !== name.replace(/^@/, '') ? `（@${id}）` : ''}`
        : id ? `@${id}` : '投稿者不明';
      // タイトルに「(claudioropain /IG)」のように元の撮影者が書かれていれば添える
      const original = [...String(s.title ?? '').matchAll(/[(（]([^()（）]*(?:@|\/\s*(?:IG|TT|YT|TikTok|X))[^()（）]*)[)）]/gi)]
        .map((m) => m[1].trim());
      const orig = original.length ? `（元の動画: ${original.join('、')}）` : '';
      return `${i.rank}位: ${who}${orig} ${s.webpageUrl}`;
    });
};

const writeYoutubeText = (plan, outBase) => {
  const y = plan.youtube;
  const credits = creditLines(plan);
  const description = [
    y?.description ?? '',
    ...(credits.length ? ['', '出典（登場順）', ...credits] : []),
    '',
    (y?.hashtags ?? []).join(' '),
  ].join('\n');
  const lines = [
    '■ タイトル案',
    y?.title ?? `${plan.title.line1}${plan.title.line2}`,
    '',
    '■ 説明文案（このまま貼れる）',
    description,
    '',
    '■ ランキング',
    ...[...plan.items].sort((a, b) => a.rank - b.rank).map((i) => `${i.rank}位 ${i.heading}`),
    '',
  ];
  const file = `${outBase}_youtube.txt`;
  fs.writeFileSync(file, lines.join('\n'), 'utf8');
  return file;
};

// お手本と並べた比較画像（左：お手本、右：書き出し）
const compareWithReference = (stillPath, refName, outPath) => {
  const ref = path.join(ROOT, 'docs', 'reference', refName);
  if (!fs.existsSync(ref)) return;
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-i', ref, '-i', stillPath,
    '-filter_complex',
    '[0:v]scale=-2:1920,pad=1080:1920:(ow-iw)/2:0:color=white[a];[1:v]scale=1080:1920[b];[a][b]hstack=inputs=2',
    outPath,
  ]);
};

const main = async () => {
  const config = loadConfig(option('--config') ? path.resolve(option('--config')) : undefined);
  const planPath = option('--plan') ? path.resolve(option('--plan')) : path.join(WORK_DIR, 'plan.json');
  const {plan, media, warnings} = loadPlan(planPath);
  for (const w of warnings) console.log(`注意: ${w}`);

  linkInputs(Object.keys(media));
  const inputProps = {plan, config, media};
  fs.mkdirSync(WORK_DIR, {recursive: true});
  const propsPath = path.join(WORK_DIR, 'props.json');
  fs.writeFileSync(propsPath, JSON.stringify(inputProps, null, 2), 'utf8');

  if (flag('--studio')) {
    const child = spawn('npx', ['remotion', 'studio', `--props=${propsPath}`], {
      cwd: ROOT,
      stdio: 'inherit',
      shell: true,
    });
    child.on('exit', (code) => process.exit(code ?? 0));
    return;
  }

  console.log('Remotion の準備中…');
  const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src', 'index.ts'), publicDir: PUBLIC_DIR});
  const composition = await selectComposition({serveUrl, id: COMPOSITION, inputProps});

  fs.mkdirSync(OUTPUT_DIR, {recursive: true});
  const outBase = path.join(OUTPUT_DIR, `ranking_${stamp()}`);

  // 確認用の静止画（4位再生中・1位再生中）とお手本との比較
  const checkDir = path.join(OUTPUT_DIR, 'check');
  fs.mkdirSync(checkDir, {recursive: true});
  const tl = timeline(plan.items);
  for (const [rank, ref] of [
    [4, 'reference_playing_4.png'],
    [1, 'reference_playing_1.png'],
  ]) {
    const t = tl.find((x) => x.item.rank === rank);
    const still = path.join(checkDir, `playing_${rank}.png`);
    await renderStill({serveUrl, composition, inputProps, frame: checkFrame(t), output: still, overwrite: true});
    compareWithReference(still, ref, path.join(checkDir, `compare_${rank}.png`));
    console.log(`静止画: ${path.relative(ROOT, still)}`);
  }
  if (flag('--stills-only')) return;

  const outFile = `${outBase}.mp4`;
  let last = -1;
  await renderMedia({
    serveUrl,
    composition,
    inputProps,
    codec: 'h264',
    crf: 18,
    audioCodec: 'aac',
    audioBitrate: '192k',
    outputLocation: outFile,
    onProgress: ({progress}) => {
      const pct = Math.floor(progress * 100);
      if (pct % 10 === 0 && pct !== last) {
        last = pct;
        console.log(`書き出し中… ${pct}%`);
      }
    },
  });
  const yt = writeYoutubeText(plan, outBase);
  const sec = composition.durationInFrames / composition.fps;
  console.log(`完了: ${path.relative(ROOT, outFile)}（${sec.toFixed(1)}秒）`);
  console.log(`YouTube用: ${path.relative(ROOT, yt)}`);
};

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
