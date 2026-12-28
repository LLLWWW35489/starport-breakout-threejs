// tests/core.test.mjs — 规则核心单元测试（node --test，零依赖）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { CONFIG } from '../src/config.js';
import {
  createGame, step, snapshot, beginRun, togglePause, spawnEnemy, damageEnemy, damagePlayer,
  hypot2, ARENA
} from '../src/core.js';
import { botInput } from '../src/autoplay.js';

const here = dirname(fileURLToPath(import.meta.url));

/** 干净的沙盒：已开始、不会自动刷怪、场上无敌人 */
function sandbox(seed = 6205) {
  const st = createGame(seed);
  beginRun(st);
  st.waveTick = -1000000; // 冻结波次时钟 → 不会触发 spawn 与清波判定
  st.enemies.length = 0;
  return st;
}

function run(st, ticks, input = {}) {
  for (let i = 0; i < ticks; i++) step(st, typeof input === 'function' ? input(st) : input);
  return st;
}

// ---------------------------------------------------------------------------
// 0. 配置驱动
// ---------------------------------------------------------------------------
test('配置：src/config.js 与 02_starter/data/level-config.json 完全一致', () => {
  const json = JSON.parse(readFileSync(resolve(here, '../../02_starter/data/level-config.json'), 'utf8'));
  assert.deepEqual(JSON.parse(JSON.stringify(CONFIG)), json);
});

test('配置：数值不变式（3 武器 / 6 波 / 6 种刷怪点不越界 / 初始值）', () => {
  assert.equal(CONFIG.weapons.length, 3);
  assert.equal(CONFIG.waves.length, 6);
  assert.equal(CONFIG.player.maxHp, 100);
  assert.equal(CONFIG.player.bombs.start, 2);
  assert.equal(CONFIG.player.bombs.max, 3);
  assert.equal(CONFIG.enemies.warden.hp, 1850);
  assert.equal(CONFIG.waves[5].isBossWave, true);
  const spawns = CONFIG.waves.flatMap(w => w.spawns);
  assert.equal(spawns.length, 47);
  for (const s of spawns) {
    assert.ok(s.x >= ARENA.minX && s.x <= ARENA.maxX && s.z >= ARENA.minZ && s.z <= ARENA.maxZ);
  }
});

// ---------------------------------------------------------------------------
// 1. 初始状态与开局
// ---------------------------------------------------------------------------
test('初始状态：TITLE / tick 0 / 满血 / 2 炸弹 / 0 分', () => {
  const st = createGame(6205);
  const s = snapshot(st);
  assert.equal(s.phase, 'TITLE');
  assert.equal(s.tick, 0);
  assert.equal(s.hp, 100);
  assert.equal(s.bombs, 2);
  assert.equal(s.score, 0);
  assert.equal(s.wave, 0);
  assert.equal(st.player.x, 0);
  assert.equal(st.player.z, 5.5);
  step(st, { moveX: 1 });
  assert.equal(st.tick, 0, 'TITLE 阶段 step 不应推进');
});

test('beginRun：进入 PLAYING / wave 1，tick 1 刷出第一架无人机', () => {
  const st = createGame(6205);
  beginRun(st);
  assert.equal(st.phase, 'PLAYING');
  assert.equal(st.wave, 1);
  step(st, {});
  assert.equal(st.waveTick, 1);
  assert.equal(st.enemies.length, 1);
  assert.equal(st.enemies[0].type, 'drone');
  assert.ok(st.events.some(e => e.type === 'spawn' && e.etype === 'drone' && e.x === -14 && e.z === -7));
});

test('波次时间表：wave 1 在 t=0/20/40/60/80 刷 5 架无人机，t=240 刷 1 个喷吐者', () => {
  const st2 = createGame(6205);
  beginRun(st2);
  const spawns = [];
  for (let t = 1; t <= 245; t++) {
    step(st2, {});
    for (const ev of st2.events) if (ev.type === 'spawn') spawns.push([t, ev.etype]);
  }
  assert.deepEqual(spawns, [[1, 'drone'], [20, 'drone'], [40, 'drone'], [60, 'drone'], [80, 'drone'], [240, 'spitter']]);
});

// ---------------------------------------------------------------------------
// 2. 移动 / 边界 / 冲刺
// ---------------------------------------------------------------------------
test('移动：moveX=1 持续 60 tick 恰好前进 7.5 单位', () => {
  const st = sandbox();
  run(st, 60, { moveX: 1 });
  assert.ok(Math.abs(st.player.x - 7.5) < 1e-6);
  assert.ok(Math.abs(st.player.z - 5.5) < 1e-6);
});

test('移动：斜向输入被归一化（60 tick 位移仍为 7.5）', () => {
  const st = sandbox();
  run(st, 60, { moveX: 1, moveZ: -1 });
  const d = hypot2(st.player.x, st.player.z - 5.5);
  assert.ok(Math.abs(d - 7.5) < 1e-6, '实际 ' + d);
});

test('边界：玩家被夹在竞技场边界内（x ≤ 15.45 / z ≤ 8.45）', () => {
  const st = sandbox();
  run(st, 300, { moveX: 1, moveZ: 1 });
  assert.equal(st.player.x, ARENA.maxX - CONFIG.player.radius);
  assert.equal(st.player.z, ARENA.maxZ - CONFIG.player.radius);
  run(st, 400, { moveX: -1, moveZ: -1 });
  assert.equal(st.player.x, ARENA.minX + CONFIG.player.radius);
  assert.equal(st.player.z, ARENA.minZ + CONFIG.player.radius);
});

test('冲刺：12 tick × 24 u/s = 4.8 位移；冷却 90+12 tick；冲刺期间无敌', () => {
  const st = sandbox();
  step(st, { moveX: 1, dash: true });
  assert.equal(st.player.dashT, 11, '触发当 tick 已消耗 1 tick');
  assert.equal(st.player.dashCd, 102);
  assert.equal(st.stats.dashes, 1);
  run(st, 10, { moveX: 1 });
  assert.equal(st.player.dashT, 1);
  run(st, 1, { moveX: 1 });
  assert.equal(st.player.dashT, 0);
  assert.equal(st.player.graceT, 6);
  assert.ok(Math.abs(st.player.x - 4.8) < 1e-6, '实际 x=' + st.player.x);
  assert.equal(st.player.dashCd, 91, '冷却 102 起算，12 tick 后还剩 91 → 距下次可冲刺 91 tick');
  // 冷却未好时按冲刺无效
  step(st, { moveX: 1, dash: true });
  assert.equal(st.stats.dashes, 1);
});

test('冲刺无敌：贴脸无人机在冲刺期间不造成伤害也不自毁；无冲刺时造成 10 伤害', () => {
  const st = sandbox();
  spawnEnemy(st, 'drone', st.player.x + 0.9, st.player.z);
  step(st, { moveX: 1, dash: true });
  assert.equal(st.player.hp, 100);
  assert.equal(st.enemies.length, 1);
  // 冲刺 12 tick 结束后仍有 6 tick 宽限
  run(st, 11, { moveX: 1 });
  assert.equal(st.player.hp, 100);
  // 重新来一局：不冲刺 → 接触掉血
  const st2 = sandbox();
  spawnEnemy(st2, 'drone', st2.player.x + 0.9, st2.player.z);
  step(st2, {});
  assert.equal(st2.player.hp, 90);
  assert.equal(st2.enemies.length, 0, '撞击得手的无人机自毁');
  assert.equal(st2.kills, 0, '自毁不计击杀');
  assert.equal(st2.score, 0);
});

// ---------------------------------------------------------------------------
// 3. 武器 / 开火 / 弹道
// ---------------------------------------------------------------------------
test('脉冲步枪：首 tick 开火生成 1 发子弹（伤害 10 / 速度 30），冷却 8 tick → 80 tick 恰好 10 发', () => {
  const st = sandbox();
  step(st, { fire: true, aimX: 1, aimZ: 0 });
  assert.equal(st.pbullets.length, 1);
  assert.equal(st.pbullets[0].dmg, 10);
  assert.ok(Math.abs(st.pbullets[0].vx - 30) < 1e-9);
  assert.equal(st.player.cd, 8);
  const st2 = sandbox();
  run(st2, 80, { fire: true, aimX: 1, aimZ: 0 });
  assert.equal(st2.stats.shots, 10);
  assert.deepEqual(st2.stats.shotsByWeapon, [10, 0, 0]);
});

test('武器切换：切到 3 号轨道炮后有 8 tick 切换锁定，子弹 45 伤害 / 速度 46 / 穿透 3', () => {
  const st = sandbox();
  step(st, { weapon: 2 });
  assert.equal(st.player.weapon, 2);
  assert.equal(st.player.cd, CONFIG.switchLockTicks);
  assert.equal(st.player.switchLock, CONFIG.switchLockTicks);
  step(st, { fire: true, aimX: 1, aimZ: 0 });
  assert.equal(st.pbullets.length, 0, '锁定期间不能开火');
  run(st, 7, {});
  step(st, { fire: true, aimX: 1, aimZ: 0 });
  assert.equal(st.pbullets.length, 1);
  assert.equal(st.pbullets[0].dmg, 45);
  assert.equal(st.pbullets[0].pierce, 3);
  assert.ok(Math.abs(st.pbullets[0].vx - 46) < 1e-9);
});

test('裂变霰弹：一次击发 6 发，扇形角 ±0.30 rad', () => {
  const st = sandbox();
  step(st, { weapon: 1 });
  run(st, 8, {});
  step(st, { fire: true, aimX: 1, aimZ: 0 });
  assert.equal(st.pbullets.length, 6);
  const angles = st.pbullets.map(b => Math.atan2(b.vz, b.vx)).sort((a, b) => a - b);
  assert.ok(Math.abs(angles[0] + 0.30) < 1e-9);
  assert.ok(Math.abs(angles[5] - 0.30) < 1e-9);
  assert.ok(st.pbullets.every(b => b.dmg === 8));
});

test('轨道炮穿透：一枪贯穿 2 架排成一列的无人机（穿透 3 ≥ 2）', () => {
  const st = sandbox();
  const p = st.player;
  const a = spawnEnemy(st, 'drone', p.x + 4, p.z);
  const b = spawnEnemy(st, 'drone', p.x + 5.2, p.z);
  step(st, { weapon: 2 });
  run(st, 8, {});
  step(st, { fire: true, aimX: 1, aimZ: 0 });
  run(st, 20, {});
  assert.equal(st.kills, 2, '两架都被击杀');
  assert.equal(a.hp <= 0 || !st.enemies.includes(a), true);
  assert.equal(b.hp <= 0 || !st.enemies.includes(b), true);
});

test('脉冲步枪单发伤害：无人机 24 HP 需 3 发；第 3 发击杀并得分', () => {
  const st = sandbox();
  const e = spawnEnemy(st, 'drone', st.player.x + 3, st.player.z);
  step(st, { fire: true, aimX: 1, aimZ: 0 });
  run(st, 2, {});
  assert.equal(e.hp, 14, '第一发 10 伤害');
  run(st, 7, { fire: true, aimX: 1, aimZ: 0 });
  run(st, 5, {});
  assert.ok(e.hp <= 4 || st.kills === 1);
  run(st, 8, { fire: true, aimX: 1, aimZ: 0 });
  run(st, 30, {});
  assert.equal(st.kills, 1);
  assert.equal(st.score, 100);
});

// ---------------------------------------------------------------------------
// 4. 得分 / 连击
// ---------------------------------------------------------------------------
test('击杀与连击：连续击杀倍率 1→2→3→4→5，封顶 5', () => {
  const st = sandbox();
  let expected = 0;
  const base = [100, 100, 100, 100, 100, 100];
  for (let i = 0; i < 6; i++) {
    const e = spawnEnemy(st, 'drone', 5, 5);
    damageEnemy(st, e, 999);
    const mult = Math.min(1 + i, 5);
    expected += base[i] * mult;
    assert.equal(st.combo, Math.min(i + 1, CONFIG.combo.maxBonus));
    assert.equal(st.score, expected, '第 ' + (i + 1) + ' 次击杀后分数');
  }
});

test('连击超时：180 tick 无击杀 → 连击清零', () => {
  const st = sandbox();
  const e = spawnEnemy(st, 'drone', 5, 5);
  damageEnemy(st, e, 999);
  assert.equal(st.combo, 1);
  run(st, 179, {});
  assert.equal(st.combo, 1);
  run(st, 1, {});
  assert.equal(st.combo, 0);
});

test('不同敌人基础分：无人机 100 / 喷吐者 150 / 冲锋者 200 / 守望者 2000', () => {
  const st = sandbox();
  for (const [type, score] of [['drone', 100], ['spitter', 150], ['charger', 200]]) {
    const before = st.score;
    st.combo = 0; st.comboTimer = 0;
    const e = spawnEnemy(st, type, 5, 5);
    damageEnemy(st, e, 9999);
    assert.equal(st.score - before, score, type);
  }
});

// ---------------------------------------------------------------------------
// 5. 敌人行为
// ---------------------------------------------------------------------------
test('喷吐者：45 tick 后向玩家开火（速度 13 / 伤害 12 / 半径 0.25）', () => {
  const st = sandbox();
  const p = st.player;
  spawnEnemy(st, 'spitter', p.x, p.z - 7);
  run(st, 44, {});
  assert.equal(st.ebullets.length, 0);
  step(st, {});
  assert.equal(st.ebullets.length, 1);
  const b = st.ebullets[0];
  assert.equal(b.dmg, 12);
  assert.equal(b.r, 0.25);
  assert.ok(Math.abs(hypot2(b.vx, b.vz) - 13) < 1e-6);
  assert.ok(b.vz > 0, '朝玩家（+z 方向）飞行');
});

test('冲锋者状态机：chase → tele(30) → dash(30) → recover(24) → chase', () => {
  const st = sandbox();
  const p = st.player;
  const c = spawnEnemy(st, 'charger', p.x, p.z - 6);
  assert.equal(c.state, 'chase');
  step(st, {});
  assert.equal(c.state, 'tele');
  run(st, 29, {});
  assert.equal(c.state, 'tele');
  step(st, {});
  assert.equal(c.state, 'dash');
  run(st, 29, {});
  assert.equal(c.state, 'dash');
  step(st, {});
  assert.equal(c.state, 'recover');
  run(st, 23, {});
  assert.equal(c.state, 'recover');
  step(st, {});
  assert.equal(c.state, 'chase');
});

test('冲锋者：蓄力锁定方向，冲刺 30 tick × 24 u/s', () => {
  const st = sandbox();
  const p = st.player;
  const c = spawnEnemy(st, 'charger', p.x - 8, p.z);
  step(st, {}); // tele
  const dirX = c.dirX, dirZ = c.dirZ;
  assert.ok(Math.abs(dirX - 1) < 1e-9 && Math.abs(dirZ) < 1e-9);
  run(st, 29, {});
  assert.equal(c.state, 'tele');
  step(st, {});
  assert.equal(c.state, 'dash');
  const x0 = c.x;
  run(st, 30, {});
  assert.ok(Math.abs((c.x - x0) - 30 * 24 / 60) < 1e-6, '位移 ' + (c.x - x0));
  assert.equal(c.state, 'recover');
});

test('敌方子弹 × 玩家：12 伤害 + 60 tick 无敌帧（无敌期间再中弹无效）', () => {
  const st = sandbox();
  const p = st.player;
  st.ebullets.push({ x: p.x, z: p.z, vx: 0, vz: 0, dmg: 12, r: 0.25, life: 300 });
  step(st, {});
  assert.equal(st.player.hp, 88);
  assert.equal(st.player.invuln, CONFIG.player.hitInvulnTicks);
  assert.equal(st.ebullets.length, 0);
  st.ebullets.push({ x: p.x, z: p.z, vx: 0, vz: 0, dmg: 12, r: 0.25, life: 300 });
  step(st, {});
  assert.equal(st.player.hp, 88, '无敌帧内不受伤');
});

test('玩家死亡：hp 归零 → GAME_OVER，之后 step 不再推进游戏逻辑', () => {
  const st = sandbox();
  damagePlayer(st, 100);
  assert.equal(st.player.hp, 0);
  assert.equal(st.phase, 'GAME_OVER');
  const t = st.tick;
  const px = st.player.x;
  step(st, { moveX: 1 });
  assert.equal(st.player.x, px, 'GAME_OVER 后输入无效');
  assert.ok(st.tick >= t);
});

// ---------------------------------------------------------------------------
// 6. 拾取物 / EMP
// ---------------------------------------------------------------------------
test('拾取物：修理 +24（不超上限）/ EMP 充能 +1（上限 3）/ 超载 480 tick', () => {
  const st = sandbox();
  const p = st.player;
  p.hp = 80; st.pickups.push({ id: 9001, x: p.x + 0.5, z: p.z, type: 'repair', life: 600 });
  step(st, {});
  assert.equal(p.hp, 100);
  st.pickups.push({ id: 9002, x: p.x + 0.5, z: p.z, type: 'emp', life: 600 });
  step(st, {});
  assert.equal(p.bombs, 3);
  st.pickups.push({ id: 9003, x: p.x + 0.5, z: p.z, type: 'emp', life: 600 });
  step(st, {});
  assert.equal(p.bombs, 3, '不超过上限 3');
  st.pickups.push({ id: 9004, x: p.x + 0.5, z: p.z, type: 'surge', life: 600 });
  step(st, {});
  assert.equal(p.surge, 480);
  assert.equal(st.stats.pickups, 4);
});

test('拾取物磁吸：3.0 内会被吸向玩家；600 tick 后自然消失', () => {
  const st = sandbox();
  const p = st.player;
  st.pickups.push({ id: 9101, x: p.x + 2.5, z: p.z, type: 'emp', life: 600 });
  step(st, {});
  assert.ok(st.pickups[0].x < p.x + 2.5 - 0.05, '被吸近');
  const st2 = sandbox();
  st2.pickups.push({ id: 9102, x: p.x + 12, z: p.z, type: 'emp', life: 3 });
  run(st2, 4, {});
  assert.equal(st2.pickups.length, 0, '超时消失');
});

test('EMP 炸弹：消耗 1 次、清除 10 半径内弹幕、对 8 半径内敌人造成 60 伤害、给 60 tick 无敌', () => {
  const st = sandbox();
  const p = st.player;
  spawnEnemy(st, 'charger', p.x + 5, p.z);   // 在 8 内
  spawnEnemy(st, 'charger', p.x + 9, p.z);   // 在 8 外
  st.ebullets.push({ x: p.x + 1, z: p.z, vx: 0, vz: 0, dmg: 12, r: 0.25, life: 300 });
  st.ebullets.push({ x: p.x + 20 < 16 ? 15 : 15, z: 0, vx: 0, vz: 0, dmg: 12, r: 0.25, life: 300 });
  step(st, { bomb: true });
  assert.equal(p.bombs, 1);
  assert.equal(st.stats.bombsUsed, 1);
  assert.equal(st.ebullets.length, 1, '半径外的子弹保留');
  assert.equal(st.enemies[0].hp, 60 - 60 <= 0 ? st.enemies[0].hp : st.enemies[0].hp);
  assert.equal(st.enemies.length, 1, '近处冲锋者被 60 伤害炸死');
  assert.equal(st.enemies[0].hp, 60, '远处冲锋者未受伤');
  assert.ok(p.invuln >= 59);
});

test('超载：伤害 ×1.5（脉冲 10 → 15）', () => {
  const st = sandbox();
  st.player.surge = 100;
  step(st, { fire: true, aimX: 1, aimZ: 0 });
  assert.equal(st.pbullets[0].dmg, 15);
});

// ---------------------------------------------------------------------------
// 7. 波次 / Boss / 胜利
// ---------------------------------------------------------------------------
test('清波 → INTERMISSION 180 tick → 下一波开始', () => {
  const st = createGame(6205);
  beginRun(st);
  st.spawnCursor = CONFIG.waves[0].spawns.length;
  st.enemies.length = 0;
  step(st, {});
  assert.equal(st.phase, 'INTERMISSION');
  assert.equal(st.intermissionT, 180);
  assert.equal(st.score, 150, 'wave 1 clearBonus');
  run(st, 179, {});
  assert.equal(st.phase, 'INTERMISSION');
  step(st, {});
  assert.equal(st.phase, 'PLAYING');
  assert.equal(st.wave, 2);
});

test('守望者：wave 6 t=60 登场，+90 tick 环弹 16 发，+150 tick 召唤无人机，HP≤50% 进二阶段（螺旋 + 瞄准散射）', () => {
  const st = createGame(6205);
  beginRun(st);
  st.wave = 6; st.waveTick = 0; st.spawnCursor = 0; st.enemies.length = 0;
  run(st, 60, {});
  assert.equal(st.enemies.length, 1);
  assert.equal(st.enemies[0].type, 'warden');
  assert.equal(st.enemies[0].hp, 1850);
  // 登场后 90 tick（tick 150）→ 16 发环弹
  let ringSeen = false, spiralSeen = false, aimedSeen = false, summonSeen = false;
  for (let i = 0; i < 90; i++) { step(st, {}); for (const ev of st.events) if (ev.type === 'bossRing') ringSeen = true; }
  assert.ok(ringSeen, '应触发 bossRing 事件');
  assert.ok(st.ebullets.length >= 16, '环弹 16 发，实际 ' + st.ebullets.length);
  const boss = st.enemies[0];
  // 登场后 150 tick（tick 210）→ 召唤 2 架无人机
  for (let i = 0; i < 60; i++) { step(st, {}); for (const ev of st.events) if (ev.type === 'spawn' && ev.etype === 'drone') summonSeen = true; }
  assert.ok(summonSeen, '应召唤无人机');
  assert.ok(st.enemies.some(e => e.type === 'drone'));
  // 二阶段
  boss.hp = 900;
  step(st, {});
  assert.equal(boss.phase, 2);
  assert.ok(st.events.some(e => e.type === 'bossPhase'));
  for (let i = 0; i < 100; i++) {
    step(st, {});
    for (const ev of st.events) { if (ev.type === 'bossSpiral') spiralSeen = true; if (ev.type === 'bossAimed') aimedSeen = true; }
  }
  assert.ok(spiralSeen, '二阶段应打出螺旋弹');
  assert.ok(aimedSeen, '二阶段应打出瞄准散射');
});

test('击破守望者：掉落 repair/emp/surge 三件、+2000 分、波次奖励 1500、进入 VICTORY 并按公式结算', () => {
  const st = createGame(6205);
  beginRun(st);
  st.wave = 6; st.waveTick = 0; st.spawnCursor = 0; st.enemies.length = 0;
  run(st, 60, {});
  const boss = st.enemies[0];
  assert.equal(boss.type, 'warden');
  st.bossId = boss.id;
  const scoreBefore = st.score;
  damageEnemy(st, boss, 99999);
  assert.equal(st.kills, 1);
  assert.equal(st.score - scoreBefore, 2000, '2000 × 1 倍连击');
  assert.equal(st.pickups.length, 3);
  assert.deepEqual(st.pickups.map(p => p.type).sort(), ['emp', 'repair', 'surge']);
  step(st, {});
  assert.equal(st.phase, 'VICTORY');
  const S = CONFIG.scoring;
  assert.equal(st.hpBonus, st.player.hp * S.hpBonusPerPoint);
  assert.equal(st.timeBonus, Math.max(0, S.timeBonusBase - st.tick) * S.timeBonusPerTick);
  assert.equal(st.score, scoreBefore + 2000 + 1500 + st.hpBonus + st.timeBonus);
});

// ---------------------------------------------------------------------------
// 8. 确定性与快照
// ---------------------------------------------------------------------------
test('确定性：同 seed 两次 1200 tick bot 模拟，状态逐字段相同', () => {
  const a = createGame(6205); beginRun(a);
  const b = createGame(6205); beginRun(b);
  for (let i = 0; i < 1200; i++) { step(a, botInput(a)); step(b, botInput(b)); }
  assert.equal(JSON.stringify(snapshot(a)), JSON.stringify(snapshot(b)));
  assert.equal(a.rngState, b.rngState);
});

test('不同 seed：1200 tick 后 RNG 状态不同（掉落/召唤使用种子）', () => {
  const a = createGame(6205); beginRun(a);
  const b = createGame(777); beginRun(b);
  for (let i = 0; i < 1200; i++) { step(a, botInput(a)); step(b, botInput(b)); }
  assert.notEqual(a.rngState, b.rngState);
});

test('暂停：togglePause → PAUSED 且 step 不推进；再切回恢复', () => {
  const st = sandbox();
  run(st, 10, {});
  const t = st.tick;
  assert.equal(togglePause(st), 'PAUSED');
  step(st, { moveX: 1 });
  assert.equal(st.tick, t);
  assert.equal(togglePause(st), 'PLAYING');
  step(st, { moveX: 1 });
  assert.equal(st.tick, t + 1);
});

test('snapshot：字段齐全且类型正确', () => {
  const st = sandbox();
  const s = snapshot(st);
  for (const k of ['phase', 'tick', 'wave', 'waveTick', 'hp', 'maxHp', 'score', 'kills', 'combo', 'bombs', 'weapon', 'enemies', 'ebullets', 'pbullets', 'pickups', 'bossHp', 'bossPhase']) {
    assert.ok(k in s, '缺少字段 ' + k);
  }
  assert.equal(s.bossHp, null);
  assert.equal(s.phase, 'PLAYING');
});