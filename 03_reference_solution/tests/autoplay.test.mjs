// tests/autoplay.test.mjs — 「整局自动通关」与难度证据（node --test，零依赖）
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createGame, step, snapshot, beginRun } from '../src/core.js';
import { botInput, runAutoplay } from '../src/autoplay.js';

function playBot(seed, { noDash = false, noBomb = false } = {}) {
  const st = createGame(seed);
  beginRun(st);
  let n = 0;
  while (st.phase !== 'VICTORY' && st.phase !== 'GAME_OVER' && n++ < 40000) {
    const inp = botInput(st);
    if (noDash) inp.dash = false;
    if (noBomb) inp.bomb = false;
    step(st, inp);
  }
  return st;
}

function playStandStill(seed) {
  const st = createGame(seed);
  beginRun(st);
  let n = 0;
  while (st.phase !== 'VICTORY' && st.phase !== 'GAME_OVER' && n++ < 40000) {
    const p = st.player;
    let best = null, bd = 1e9;
    for (const e of st.enemies) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd) { bd = d; best = e; } }
    step(st, { fire: true, aimX: best ? best.x - p.x : 0, aimZ: best ? best.z - p.z : -1 });
  }
  return st;
}

test('默认种子 20：试玩机器人整局通关（VICTORY），并给出可复核的定数', () => {
  const st = createGame(CONFIG.meta.defaultSeed);
  beginRun(st);
  const res = runAutoplay(st);
  const s = snapshot(st);
  assert.equal(CONFIG.meta.defaultSeed, 20);
  assert.equal(res.phase, 'VICTORY');
  assert.equal(s.phase, 'VICTORY');
  assert.equal(s.wave, 6);
  assert.equal(s.kills, 61);
  assert.equal(s.tick, 5845);
  assert.equal(s.score, 40725);
  assert.equal(s.hp, 82);
  assert.equal(st.hpBonus, 820);
  assert.equal(st.timeBonus, 7200 - 5845);
  assert.equal(s.stats.bombsUsed, 3);
  assert.equal(s.stats.dashes, 13);
  assert.equal(s.stats.pickups, 10);
  assert.deepEqual(s.stats.killsByType, { drone: 35, spitter: 10, charger: 15, warden: 1 });
  assert.deepEqual(s.stats.shotsByWeapon, [253, 0, 44]);
  // 6 波全部清空 + Boss 二阶段
  const kinds = res.trace.map(e => e.type);
  assert.equal(kinds.filter(k => k === 'waveClear').length, 6);
  assert.equal(res.trace.filter(e => e.type === 'bossPhase' && e.phase === 2).length, 1);
  // 波次奖励累计 = 150+300+450+600+750+1500
  assert.equal(st.waveBonus, 3750);
});

test('确定性：同种子两次完整试玩逐 tick 结果一致（score / tick / 状态 JSON）', () => {
  const a = createGame(20); beginRun(a); runAutoplay(a);
  const b = createGame(20); beginRun(b); runAutoplay(b);
  assert.equal(a.tick, b.tick);
  assert.equal(a.score, b.score);
  assert.equal(JSON.stringify(snapshot(a)), JSON.stringify(snapshot(b)));
});

test('多颗种子：1 / 2 / 3 / 777 均可通关（不是只靠默认种子摆拍）', () => {
  for (const seed of [1, 2, 3, 777]) {
    const st = playBot(seed);
    assert.equal(st.phase, 'VICTORY', 'seed ' + seed + ' 实际 ' + st.phase);
    assert.ok(st.tick < 7200, 'seed ' + seed + ' 通关 tick=' + st.tick);
  }
});

test('难度证据 A：同一机器人禁用冲刺与 EMP → 默认种子下止步 Boss 二阶段（GAME_OVER）', () => {
  const st = playBot(20, { noDash: true, noBomb: true });
  assert.equal(st.phase, 'GAME_OVER');
  assert.equal(st.wave, 6);
  assert.equal(st.tick, 5515);
});

test('难度证据 B：只站桩开火不移动 → 第 5 波阵亡（GAME_OVER）', () => {
  const st = playStandStill(20);
  assert.equal(st.phase, 'GAME_OVER');
  assert.equal(st.wave, 5);
  assert.equal(st.tick, 2374);
});

test('试玩统计：种子 1 下三种武器都被使用；默认种子下 EMP / 冲刺 / 拾取 / 承伤均发生', () => {
  const a = playBot(1);
  assert.ok(a.stats.shotsByWeapon[0] > 0 && a.stats.shotsByWeapon[1] > 0 && a.stats.shotsByWeapon[2] > 0);
  const st = playBot(20);
  assert.ok(st.stats.bombsUsed > 0 && st.stats.dashes > 0 && st.stats.pickups > 0);
  assert.ok(st.stats.damageTaken > 0, '困难难度下应承受过伤害');
});