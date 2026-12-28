// autoplay.js — 确定性试玩机器人：只读 state，输出一个 tick 的 input（不碰 DOM / Three.js）
// 用途：① 自动化「整局通关」验证（tests/autoplay.test.mjs）② 网页 ?autoplay=1 演示
import { CONFIG } from './config.js';
import { hypot2, step } from './core.js';

const TAU = Math.PI * 2;

export function botInput(st) {
  const p = st.player;
  const P = CONFIG.player;
  const enemies = st.enemies;

  // ---------- 1. 目标选择：最近的敌人（boss 优先权重更高） ----------
  let target = null, best = Infinity;
  for (const e of enemies) {
    const d = hypot2(e.x - p.x, e.z - p.z);
    const w = e.type === 'warden' ? d * 0.75 : (e.type === 'charger' && e.state === 'tele' ? d * 0.6 : d);
    if (w < best) { best = w; target = e; }
  }
  let aimX = p.aimX, aimZ = p.aimZ;
  if (target) {
    const dx = target.x - p.x, dz = target.z - p.z;
    // 预判：按子弹飞行时间提前量
    const w = CONFIG.weapons[p.weapon];
    const t = hypot2(dx, dz) / w.speed;
    aimX = dx + (target.vx || 0) * t;
    aimZ = dz + (target.vz || 0) * t;
  }

  // ---------- 2. 移动向量场 ----------
  let mx = 0, mz = 0;
  const px = p.x, pz = p.z;

  // 2.1 绕场中心切向巡航（避免贴边被围）
  const cr = hypot2(px, pz) || 1e-6;
  const tx = -pz / cr, tz = px / cr; // 逆时针切向
  mx += tx * 1.0; mz += tz * 1.0;
  const targetR = 6.0;
  mx += (px / cr) * (targetR - cr) * 0.45;
  mz += (pz / cr) * (targetR - cr) * 0.45;

  // 2.2 敌人的斥力
  for (const e of enemies) {
    const dx = px - e.x, dz = pz - e.z;
    const d = hypot2(dx, dz) || 1e-6;
    const safe = e.type === 'warden' ? 7.0 : (e.type === 'charger' ? 5.5 : 3.0);
    if (d < safe) {
      const w = (safe - d) / safe;
      mx += (dx / d) * w * 4.0;
      mz += (dz / d) * w * 4.0;
    }
    // 冲锋者蓄力：垂直于其锁定方向闪避
    if (e.type === 'charger' && e.state === 'tele') {
      const rx = px - e.x, rz = pz - e.z;
      const along = rx * e.dirX + rz * e.dirZ;
      const perpX = rx - e.dirX * along, perpZ = rz - e.dirZ * along;
      const pd = hypot2(perpX, perpZ) || 1e-6;
      const w = 2.4;
      mx += (perpX / pd) * w; mz += (perpZ / pd) * w;
    }
  }

  // 2.3 敌方弹幕规避（预测最近接近距离）
  for (const b of st.ebullets) {
    const rx = b.x - px, rz = b.z - pz;
    const vx = b.vx, vz = b.vz;
    const vv = vx * vx + vz * vz || 1e-6;
    let t = -(rx * vx + rz * vz) / vv;
    if (t < 0) t = 0; else if (t > 0.55) continue;
    const cx = rx + vx * t, cz = rz + vz * t;
    const cd = hypot2(cx, cz);
    const dangerR = 1.6;
    if (cd < dangerR && (cd > 1e-6 || t < 0.3)) {
      // 朝远离弹道最近点的方向闪
      const nx = cd > 1e-6 ? -cx / cd : -vz / Math.sqrt(vv);
      const nz = cd > 1e-6 ? -cz / cd : vx / Math.sqrt(vv);
      const w = (dangerR - cd) / dangerR;
      mx += nx * w * 8.0;
      mz += nz * w * 8.0;
    }
  }

  // 2.4 拾取物吸引（只在安全时）
  for (const u of st.pickups) {
    const dx = u.x - px, dz = u.z - pz;
    const d = hypot2(dx, dz) || 1e-6;
    if (d < 9) {
      const want = (u.type === 'repair' && p.hp < 75) || u.type === 'surge' || u.type === 'emp';
      if (want) { const w = 1.3 * (1 - d / 9); mx += (dx / d) * w * 3; mz += (dz / d) * w * 3; }
    }
  }

  // 2.5 边界斥力
  const A = CONFIG.arena, margin = 2.2;
  if (px < A.minX + margin) mx += (A.minX + margin - px) * 3.5;
  if (px > A.maxX - margin) mx -= (px - (A.maxX - margin)) * 3.5;
  if (pz < A.minZ + margin) mz += (A.minZ + margin - pz) * 3.5;
  if (pz > A.maxZ - margin) mz -= (pz - (A.maxZ - margin)) * 3.5;

  const ml = hypot2(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }

  // ---------- 3. 冲刺 / EMP / 武器 ----------
  let dash = false;
  const near = enemies.reduce((m, e) => Math.min(m, hypot2(e.x - px, e.z - pz) - e.r), Infinity);
  if (p.dashCd <= 0 && p.dashT <= 0 && ml > 0.3) {
    if (near < 1.9) dash = true;
    for (const b of st.ebullets) {
      if (hypot2(b.x - px, b.z - pz) < 1.05) { dash = true; break; }
    }
  }

  let bomb = false;
  if (p.bombs > 0) {
    let close = 0, veryClose = 0;
    for (const b of st.ebullets) {
      const d = hypot2(b.x - px, b.z - pz);
      if (d < 2.3) close++;
      if (d < 1.5) veryClose++;
    }
    if (close >= 3) bomb = true;
    if (veryClose >= 2) bomb = true;
    if (p.hp <= 45 && near < 3.0) bomb = true;
    if (p.hp <= 25) bomb = true;
  }

  let want = p.weapon;
  const boss = enemies.find(e => e.type === 'warden');
  const inRange5 = enemies.filter(e => hypot2(e.x - px, e.z - pz) < 5.5).length;
  const inRange44 = enemies.filter(e => hypot2(e.x - px, e.z - pz) < 4.4).length;
  const closest = target ? hypot2(target.x - px, target.z - pz) : Infinity;
  if (boss && closest < 16) {
    // 打 Boss：贴身脉冲打 DPS，远距离轨道炮削血
    want = (hypot2(boss.x - px, boss.z - pz) > 7.5) ? 2 : (inRange5 >= 3 ? 1 : 0);
  } else if (inRange44 >= 2) {
    want = 1;
  } else if (target && closest > 7.0 && (target.type === 'charger' || target.type === 'spitter')) {
    want = 2;
  } else {
    want = 0;
  }
  // 只在当前武器冷却即将结束（cd<=1，下一 tick 可开火）时才换武器，避免反复切换导致一直开不出火
  const weapon = (want !== p.weapon && p.cd <= 1) ? want : p.weapon;

  return { moveX: mx, moveZ: mz, aimX, aimZ, fire: true, dash, bomb, weapon };
}

/**
 * 在纯逻辑层跑完一局（不渲染）。返回 {snapshot, ticks, trace}。
 * maxTicks 默认 60 分钟游戏时间（216000 tick）上限，防止死循环。
 */
export function runAutoplay(st, maxTicks = 216000) {
  const trace = [];
  while (st.phase !== 'VICTORY' && st.phase !== 'GAME_OVER' && st.tick < maxTicks) {
    if (st.phase === 'TITLE') { st.phase = 'PLAYING'; st.wave = 1; st.waveTick = 0; st.spawnCursor = 0; }
    const inp = (st.phase === 'PLAYING' || st.phase === 'INTERMISSION') ? botInput(st) : {};
    step(st, inp);
    for (const ev of st.events) {
      if (ev.type === 'waveStart' || ev.type === 'waveClear' || ev.type === 'victory' || ev.type === 'gameOver' || ev.type === 'bossPhase') {
        trace.push({ tick: st.tick, ...ev });
      }
    }
  }
  return { trace, ticks: st.tick, phase: st.phase };
}