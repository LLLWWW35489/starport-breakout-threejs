// tools/playtest-sweep.mjs —— 22 个种子 × 3 档机器人的难度扫描（零依赖，Node ≥ 18）
// 用法：node tools/playtest-sweep.mjs
//   main  = 标准机器人（冲刺 + EMP + 切武器 + 拾取吸引，即 src/autoplay.js）
//   weak  = 同一机器人但禁用冲刺与 EMP
//   stand = 站桩开火不移动（只瞄准最近敌人）
// 输出：逐种子结果 + 汇总 + 默认种子 20 的定数；与 05_sources/PLAYTEST_FEEDBACK.md 的表一致。
import { CONFIG } from '../src/config.js';
import { createGame, step, snapshot, beginRun } from '../src/core.js';
import { botInput, runAutoplay } from '../src/autoplay.js';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 777, 6205];

function playWeak(seed) {
  const st = createGame(seed); beginRun(st);
  let n = 0;
  while (st.phase !== 'VICTORY' && st.phase !== 'GAME_OVER' && n++ < 40000) {
    const inp = botInput(st); inp.dash = false; inp.bomb = false; step(st, inp);
  }
  return st;
}
function playStand(seed) {
  const st = createGame(seed); beginRun(st);
  let n = 0;
  while (st.phase !== 'VICTORY' && st.phase !== 'GAME_OVER' && n++ < 40000) {
    const p = st.player; let best = null, bd = 1e9;
    for (const e of st.enemies) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd) { bd = d; best = e; } }
    step(st, { fire: true, aimX: best ? best.x - p.x : 0, aimZ: best ? best.z - p.z : -1 });
  }
  return st;
}

const pad = (s, n) => String(s).padEnd(n);
console.log(pad('seed', 6) + '| ' + pad('main', 34) + '| ' + pad('weak (无冲刺/EMP)', 24) + '| stand (站桩)');
console.log('-'.repeat(100));
const tally = { main: 0, weak: 0, stand: 0 };
for (const seed of SEEDS) {
  const a = createGame(seed); beginRun(a); runAutoplay(a);
  const b = playWeak(seed);
  const c = playStand(seed);
  if (a.phase === 'VICTORY') tally.main++;
  if (b.phase === 'VICTORY') tally.weak++;
  if (c.phase === 'VICTORY') tally.stand++;
  const fmt = (st) => st.phase === 'VICTORY' ? `VICTORY  t=${st.tick} hp=${st.player.hp}` : `GAME_OVER t=${st.tick} wave=${st.wave}`;
  console.log(pad(seed, 6) + '| ' + pad(fmt(a), 34) + '| ' + pad(fmt(b), 24) + '| ' + fmt(c));
}
console.log('-'.repeat(100));
console.log(`胜场：main ${tally.main}/${SEEDS.length} · weak ${tally.weak}/${SEEDS.length} · stand ${tally.stand}/${SEEDS.length}`);
console.log(`默认种子 ${CONFIG.meta.defaultSeed}：`);
const d = createGame(CONFIG.meta.defaultSeed); beginRun(d); runAutoplay(d);
const s = snapshot(d);
console.log(`  ${s.phase} tick=${s.tick} score=${s.score} kills=${s.kills} hp=${s.hp} bombsUsed=${s.stats.bombsUsed} dashes=${s.stats.dashes} pickups=${s.stats.pickups} damageTaken=${s.stats.damageTaken}`);
console.log('  killsByType=' + JSON.stringify(s.stats.killsByType) + ' shotsByWeapon=' + JSON.stringify(s.stats.shotsByWeapon));
process.exit(0);