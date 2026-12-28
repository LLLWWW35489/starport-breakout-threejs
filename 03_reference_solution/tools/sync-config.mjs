#!/usr/bin/env node
// tools/sync-config.mjs — 把 02_starter/data/level-config.json 编译成 src/config.js（唯一数值真相）
// 用法: node tools/sync-config.mjs [--check]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const jsonPath = resolve(here, '../../02_starter/data/level-config.json');
const outPath = resolve(here, '../src/config.js');

const raw = JSON.parse(readFileSync(jsonPath, 'utf8'));

const REQUIRED = ['meta', 'arena', 'player', 'weapons', 'enemies', 'waves', 'intermissionTicks', 'pickups', 'combo', 'scoring'];
for (const k of REQUIRED) {
  if (!(k in raw)) throw new Error('level-config.json 缺少字段: ' + k);
}
if (raw.weapons.length !== 3) throw new Error('weapons 必须恰好 3 种');
if (raw.waves.length !== 6) throw new Error('waves 必须恰好 6 波');
const seen = new Set();
for (const w of raw.waves) {
  for (const s of w.spawns) {
    if (!(s.type in raw.enemies)) throw new Error('未知敌人类型 ' + s.type);
    if (s.x < raw.arena.minX || s.x > raw.arena.maxX || s.z < raw.arena.minZ || s.z > raw.arena.maxZ) {
      throw new Error('刷怪点越界: ' + JSON.stringify(s));
    }
  }
  if (seen.has(w.id)) throw new Error('wave id 重复: ' + w.id);
  seen.add(w.id);
}

const banner = `// 本文件由 tools/sync-config.mjs 从 02_starter/data/level-config.json 自动生成，请勿手改。\n// 重新生成: node tools/sync-config.mjs\n`;
const body = `export const CONFIG = ${JSON.stringify(raw, null, 2)};\nexport default CONFIG;\n`;
const next = banner + body;

if (process.argv.includes('--check')) {
  const cur = existsSync(outPath) ? readFileSync(outPath, 'utf8') : '';
  if (cur !== next) {
    console.error('config.js 与 level-config.json 不一致，请运行 node tools/sync-config.mjs');
    process.exit(1);
  }
  console.log('config.js 与 level-config.json 一致 ✓');
  process.exit(0);
}

writeFileSync(outPath, next, 'utf8');
console.log('已生成', outPath, '（' + next.length + ' 字符）');