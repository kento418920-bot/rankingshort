// plan.json / config.json の読み込みと検証、素材の情報集め（render と validate で共通）
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const INPUT_DIR = path.join(ROOT, 'input');
export const WORK_DIR = path.join(ROOT, 'work');
export const OUTPUT_DIR = path.join(ROOT, 'output');
export const PUBLIC_DIR = path.join(ROOT, 'public');

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch (e) {
    throw new Error(`${path.relative(ROOT, file)} を読めません: ${e.message}`);
  }
};

const ajv = new Ajv2020({allErrors: true, strict: false, useDefaults: true});
const schemaErrors = (validate) =>
  validate.errors.map((e) => `  ${e.instancePath || '(全体)'} ${e.message}`).join('\n');

// ffprobe で幅・高さ（回転を反映）・長さを調べる
export const probe = (file) => {
  const out = execFileSync(
    'ffprobe',
    [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height:stream_side_data=rotation:stream_tags=rotate:format=duration',
      '-of', 'json',
      file,
    ],
    {encoding: 'utf8'},
  );
  const j = JSON.parse(out);
  const s = j.streams?.[0];
  if (!s) throw new Error(`${path.basename(file)} に映像がありません`);
  const rot = Number(s.side_data_list?.find((d) => 'rotation' in d)?.rotation ?? s.tags?.rotate ?? 0);
  const swap = Math.abs(rot) % 180 === 90;
  return {
    width: swap ? s.height : s.width,
    height: swap ? s.width : s.height,
    duration: Number(j.format.duration),
  };
};

export const loadConfig = (configPath = path.join(ROOT, 'config.json')) => {
  const config = readJson(configPath);
  const validate = ajv.compile(readJson(path.join(ROOT, 'schema', 'config.schema.json')));
  if (!validate(config)) {
    throw new Error(`config.json の形が正しくありません:\n${schemaErrors(validate)}`);
  }
  for (const key of ['sfx', 'bgm']) {
    const c = config[key];
    if (c.enabled) {
      if (!c.file || !fs.existsSync(path.join(PUBLIC_DIR, c.file))) {
        throw new Error(`${key} が有効ですが public/${c.file ?? '(未指定)'} がありません`);
      }
    }
  }
  return config;
};

// 形（JSON Schema）と中身（順位の重複・時刻の範囲など）を両方チェックする
export const loadPlan = (planPath = path.join(WORK_DIR, 'plan.json')) => {
  if (!fs.existsSync(planPath)) {
    throw new Error(`${path.relative(ROOT, planPath)} がありません`);
  }
  const plan = readJson(planPath);
  const validate = ajv.compile(readJson(path.join(ROOT, 'schema', 'plan.schema.json')));
  if (!validate(plan)) {
    throw new Error(`plan.json の形が正しくありません:\n${schemaErrors(validate)}`);
  }

  const problems = [];
  const warnings = [];
  const ranks = plan.items.map((i) => i.rank).sort();
  if (ranks.join(',') !== '1,2,3,4,5') {
    problems.push(`順位は1〜5が1つずつ必要です（今: ${ranks.join(',')}）`);
  }
  const media = {};
  for (const item of plan.items) {
    const label = `${item.rank}位（${item.file}）`;
    const file = path.join(INPUT_DIR, item.file);
    if (!fs.existsSync(file)) {
      problems.push(`${label}: input/${item.file} がありません`);
      continue;
    }
    media[item.file] ??= probe(file);
    const m = media[item.file];
    if (item.end <= item.start) problems.push(`${label}: end が start 以下です`);
    if (item.end > m.duration + 0.05) {
      problems.push(`${label}: end ${item.end}秒 が動画の長さ ${m.duration.toFixed(2)}秒 を超えています`);
    }
    const len = item.end - item.start;
    if (len < 4) warnings.push(`${label}: 区間が ${len.toFixed(1)}秒 と短めです（目安 4〜15秒）`);
    if (len > 15.05) problems.push(`${label}: 区間が ${len.toFixed(1)}秒 あります（最長15秒）`);
    for (const s of item.subtitles) {
      if (s.end <= s.start) problems.push(`${label}: 字幕「${s.text}」の end が start 以下です`);
      if (s.end <= item.start || s.start >= item.end) {
        warnings.push(`${label}: 字幕「${s.text}」が区間の外なので出ません`);
      }
    }
    const subs = [...item.subtitles].sort((a, b) => a.start - b.start);
    for (let i = 1; i < subs.length; i++) {
      if (subs[i].start < subs[i - 1].end - 0.01) {
        problems.push(`${label}: 字幕「${subs[i - 1].text}」と「${subs[i].text}」の時間が重なっています`);
      }
    }
  }
  const files = plan.items.map((i) => i.file);
  const dup = files.filter((f, i) => files.indexOf(f) !== i);
  if (dup.length) problems.push(`同じ動画が2回使われています: ${[...new Set(dup)].join(', ')}`);
  const total = plan.items.reduce((sum, i) => sum + (i.end - i.start), 0);
  if (total < 30 || total > 50) {
    warnings.push(`全体の長さが ${total.toFixed(1)}秒 です（目安 30〜50秒）`);
  }
  if (problems.length) {
    throw new Error(`plan.json の中身に問題があります:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
  return {plan, media, warnings};
};
