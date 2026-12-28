// core.js — 《星港突围 STARPORT BREAKOUT》确定性规则核心（60 Hz 定步长、纯逻辑、不依赖 Three.js / DOM）
// 所有数值来自 ./config.js（由 tools/sync-config.mjs 从 02_starter/data/level-config.json 生成）。
import { CONFIG } from './config.js';

export const TICK_RATE = CONFIG.meta.tickRate;
export const ARENA = CONFIG.arena;

// ---------------------------------------------------------------------------
// 工具
// ---------------------------------------------------------------------------
export function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
export function hypot2(x, z) { return Math.sqrt(x * x + z * z); }

/** 确定性 PRNG（mulberry32 的 int32 状态版本）：状态存在 state.rngState 里 */
export function nextRandom(st) {
  st.rngState = (st.rngState + 0x6D2B79F5) | 0;
  let t = Math.imul(st.rngState ^ (st.rngState >>> 15), 1 | st.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function makeEnemy(st, type, x, z) {
  const def = CONFIG.enemies[type];
  const e = {
    id: st.nextId++,
    type,
    x, z,
    vx: 0, vz: 0,
    hp: def.hp,
    maxHp: def.hp,
    r: def.radius,
    state: 'chase',
    st: 0,
    nextFire: (def.firstFireTicks !== undefined ? def.firstFireTicks : (def.firstFireTicks === 0 ? 0 : 60)),
    orbit: (st.nextId % 2 === 0) ? 1 : -1,
    dirX: 0, dirZ: -1,
    t1: 0, t2: 0, t3: 0,
    phase: 1,
    age: 0
  };
  if (type === 'spitter') e.nextFire = def.firstFireTicks;
  if (type === 'warden') {
    e.t1 = def.ring.firstTicks;
    e.t2 = def.summon.firstTicks;
    e.t3 = def.phase2Summon.firstTicks;
    e.t4 = def.aimed.firstTicks;
    e.phase = 1;
  }
  st.enemies.push(e);
  return e;
}

// ---------------------------------------------------------------------------
// 创建 / 开始
// ---------------------------------------------------------------------------
export function createGame(seed = CONFIG.meta.defaultSeed) {
  const P = CONFIG.player;
  const st = {
    seed: seed | 0,
    rngState: (seed | 0) || 1,
    tick: 0,
    phase: 'TITLE', // TITLE | PLAYING | INTERMISSION | VICTORY | GAME_OVER | PAUSED
    pausedFrom: null,
    wave: 0,
    waveTick: 0,
    spawnCursor: 0,
    intermissionT: 0,
    player: {
      x: P.startX, z: P.startZ,
      r: P.radius,
      hp: P.maxHp, maxHp: P.maxHp,
      invuln: 0,
      dashT: 0, dashCd: 0, dashDirX: 0, dashDirZ: -1, graceT: 0,
      weapon: 0, cd: 0, switchLock: 0,
      bombs: P.bombs.start, surge: 0,
      aimX: 0, aimZ: -1,
      moveX: 0, moveZ: 0,
      alive: true
    },
    enemies: [],
    pbullets: [],
    ebullets: [],
    pickups: [],
    bossId: null,
    bossAngle: 0,
    spiralAngle: 0,
    score: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    waveBonus: 0,
    timeBonus: 0,
    hpBonus: 0,
    stats: { shots: 0, hits: 0, damageTaken: 0, bombsUsed: 0, dashes: 0, pickups: 0, killsByType: {}, shotsByWeapon: [0, 0, 0], kills: 0 },
    events: [],
    nextId: 1,
    victoryTick: null
  };
  return st;
}

export function startWave(st, n) {
  const w = CONFIG.waves[n - 1];
  if (!w) throw new Error('no such wave ' + n);
  st.wave = n;
  st.waveTick = 0;
  st.spawnCursor = 0;
  st.phase = 'PLAYING';
  st.events.push({ type: 'waveStart', wave: n, name: w.name });
}

/** 从 TITLE 开始一局 */
export function beginRun(st) {
  if (st.phase !== 'TITLE') return st;
  startWave(st, 1);
  return st;
}

export function togglePause(st) {
  if (st.phase === 'PAUSED') { st.phase = st.pausedFrom || 'PLAYING'; st.pausedFrom = null; }
  else if (st.phase === 'PLAYING' || st.phase === 'INTERMISSION') { st.pausedFrom = st.phase; st.phase = 'PAUSED'; }
  return st.phase;
}

// ---------------------------------------------------------------------------
// 伤害 / 击杀 / 掉落
// ---------------------------------------------------------------------------
function spawnEbullet(st, x, z, vx, vz, def) {
  st.ebullets.push({ x, z, vx, vz, dmg: def.damage, r: def.radius, life: def.lifeTicks });
}

function dropPickup(st, x, z, type) {
  st.pickups.push({ id: st.nextId++, x, z, type, life: CONFIG.pickups.lifeTicks });
}

function killEnemy(st, e, idx) {
  const def = CONFIG.enemies[e.type];
  const mult = 1 + st.combo;
  st.score += def.score * mult;
  st.stats.killsByType[e.type] = (st.stats.killsByType[e.type] || 0) + 1;
  st.kills++;
  st.combo = Math.min(st.combo + 1, CONFIG.combo.maxBonus);
  st.comboTimer = CONFIG.combo.windowTicks;
  st.events.push({ type: 'kill', etype: e.type, x: e.x, z: e.z, score: def.score * mult });

  if (e.type === 'warden') {
    // Boss 必掉三件（修理 / EMP / 超载），按固定偏移摆放
    dropPickup(st, clamp(e.x - 1.2, ARENA.minX + 1, ARENA.maxX - 1), clamp(e.z, ARENA.minZ + 1, ARENA.maxZ - 1), 'repair');
    dropPickup(st, clamp(e.x, ARENA.minX + 1, ARENA.maxX - 1), clamp(e.z - 0.8, ARENA.minZ + 1, ARENA.maxZ - 1), 'emp');
    dropPickup(st, clamp(e.x + 1.2, ARENA.minX + 1, ARENA.maxX - 1), clamp(e.z, ARENA.minZ + 1, ARENA.maxZ - 1), 'surge');
  } else if (def.dropChance > 0) {
    const r = nextRandom(st);
    if (r < def.dropChance) {
      const r2 = nextRandom(st);
      const type = r2 < 0.5 ? 'repair' : (r2 < 0.8 ? 'emp' : 'surge');
      dropPickup(st, e.x, e.z, type);
    }
  }
  // 移除敌人
  st.enemies.splice(idx, 1);
  if (e.id === st.bossId) st.bossId = null;
}

function damageEnemy(st, e, dmg) {
  e.hp -= dmg;
  if (e.hp <= 0) {
    const idx = st.enemies.indexOf(e);
    if (idx >= 0) killEnemy(st, e, idx);
    return true;
  }
  return false;
}

function damagePlayer(st, dmg) {
  const p = st.player;
  if (st.phase !== 'PLAYING') return false;
  if (p.invuln > 0 || p.dashT > 0 || p.graceT > 0) return false;
  p.hp -= dmg;
  st.stats.damageTaken += dmg;
  p.invuln = CONFIG.player.hitInvulnTicks;
  st.events.push({ type: 'playerHit', x: p.x, z: p.z, dmg });
  if (p.hp <= 0) {
    p.hp = 0;
    p.alive = false;
    st.phase = 'GAME_OVER';
    st.events.push({ type: 'gameOver', tick: st.tick });
  }
  return true;
}

function spawnEdgePosition(st) {
  const r = nextRandom(st);
  const side = Math.floor(r * 4);
  if (side === 0) return { x: ARENA.minX + 1.2, z: (nextRandom(st) * 2 - 1) * (ARENA.maxZ - 1.5) };
  if (side === 1) return { x: ARENA.maxX - 1.2, z: (nextRandom(st) * 2 - 1) * (ARENA.maxZ - 1.5) };
  if (side === 2) return { x: (nextRandom(st) * 2 - 1) * (ARENA.maxX - 1.5), z: ARENA.minZ + 1.2 };
  return { x: (nextRandom(st) * 2 - 1) * (ARENA.maxX - 1.5), z: ARENA.maxZ - 1.2 };
}

// ---------------------------------------------------------------------------
// 主步进
// ---------------------------------------------------------------------------
/**
 * 推进一个 tick（1/60 s）。
 * input = { moveX, moveZ, aimX, aimZ, fire, dash, bomb, weapon }
 *  - moveX/moveZ: 移动轴（-1..1，可斜向，内部会归一化）
 *  - aimX/aimZ:   瞄准方向向量（无需归一化）
 *  - fire:        是否开火
 *  - dash:        本 tick 是否请求冲刺
 *  - bomb:        本 tick 是否请求 EMP
 *  - weapon:      目标武器编号 0/1/2，-1 或 undefined 表示不切换
 */
export function step(st, input) {
  input = input || {};
  st.events.length = 0;
  if (st.phase === 'TITLE' || st.phase === 'PAUSED' || st.phase === 'VICTORY' || st.phase === 'GAME_OVER') {
    if (st.phase === 'VICTORY' || st.phase === 'GAME_OVER') st.tick++;
    return st;
  }
  st.tick++;
  const P = CONFIG.player;
  const p = st.player;

  // --- 阶段：波间休整 -------------------------------------------------------
  if (st.phase === 'INTERMISSION') {
    updatePickups(st);
    tickPickupTimers(st);
    st.intermissionT--;
    if (st.intermissionT <= 0) startWave(st, st.wave + 1);
    return st;
  }

  // --- 阶段：PLAYING ---------------------------------------------------------
  st.waveTick++;
  updatePlayer(st, input, P, p);
  spawnWaveSpawns(st);
  updateEnemies(st);
  updatePlayerBullets(st);
  updateEnemyBullets(st);
  updatePickups(st);
  collisions(st);
  tickPickupTimers(st);

  // 组合计时
  if (st.comboTimer > 0) {
    st.comboTimer--;
    if (st.comboTimer === 0) st.combo = 0;
  }

  // 清波判定
  if (st.phase === 'PLAYING') {
    const w = CONFIG.waves[st.wave - 1];
    if (st.spawnCursor >= w.spawns.length && st.enemies.length === 0) {
      st.score += w.clearBonus;
      st.waveBonus += w.clearBonus;
      st.events.push({ type: 'waveClear', wave: st.wave, bonus: w.clearBonus });
      if (st.wave >= CONFIG.waves.length) {
        finishVictory(st);
      } else {
        st.phase = 'INTERMISSION';
        st.intermissionT = CONFIG.intermissionTicks;
      }
    }
  }
  return st;
}

function finishVictory(st) {
  const S = CONFIG.scoring;
  st.hpBonus = st.player.hp * S.hpBonusPerPoint;
  st.timeBonus = Math.max(0, S.timeBonusBase - st.tick) * S.timeBonusPerTick;
  st.score += st.hpBonus + st.timeBonus;
  st.phase = 'VICTORY';
  st.victoryTick = st.tick;
  st.events.push({ type: 'victory', tick: st.tick, score: st.score, hpBonus: st.hpBonus, timeBonus: st.timeBonus });
}

function tickPickupTimers(st) {
  for (let i = st.pickups.length - 1; i >= 0; i--) {
    const u = st.pickups[i];
    u.life--;
    if (u.life <= 0) st.pickups.splice(i, 1);
  }
}

function updatePlayer(st, input, P, p) {
  // 计时器
  if (p.invuln > 0) p.invuln--;
  if (p.graceT > 0) p.graceT--;
  if (p.dashCd > 0) p.dashCd--;
  if (p.cd > 0) p.cd--;
  if (p.switchLock > 0) p.switchLock--;
  if (p.surge > 0) p.surge--;

  // 移动输入
  let mx = clamp(+input.moveX || 0, -1, 1);
  let mz = clamp(+input.moveZ || 0, -1, 1);
  const ml = hypot2(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }
  p.moveX = mx; p.moveZ = mz;

  // 瞄准
  let ax = +input.aimX || 0, az = +input.aimZ || 0;
  const al = hypot2(ax, az);
  if (al > 1e-6) { p.aimX = ax / al; p.aimZ = az / al; }

  // 武器切换
  const wsel = (input.weapon === undefined || input.weapon === null) ? -1 : (input.weapon | 0);
  if (wsel >= 0 && wsel < CONFIG.weapons.length && wsel !== p.weapon && p.switchLock <= 0) {
    p.weapon = wsel;
    p.switchLock = CONFIG.switchLockTicks;
    p.cd = Math.max(p.cd, CONFIG.switchLockTicks);
    st.events.push({ type: 'weapon', weapon: wsel });
  }

  // 冲刺
  if (input.dash && p.dashT <= 0 && p.dashCd <= 0) {
    let dx = mx, dz = mz;
    if (hypot2(dx, dz) < 0.1) { dx = p.aimX; dz = p.aimZ; }
    const dl = hypot2(dx, dz) || 1;
    p.dashDirX = dx / dl; p.dashDirZ = dz / dl;
    p.dashT = P.dash.ticks;
    p.dashCd = P.dash.cooldownTicks + P.dash.ticks;
    st.stats.dashes++;
    st.events.push({ type: 'dash', x: p.x, z: p.z });
  }

  // 位移
  if (p.dashT > 0) {
    p.x += p.dashDirX * P.dash.speed / TICK_RATE;
    p.z += p.dashDirZ * P.dash.speed / TICK_RATE;
    p.dashT--;
    if (p.dashT === 0) p.graceT = P.dash.graceTicks;
  } else {
    p.x += mx * P.speed / TICK_RATE;
    p.z += mz * P.speed / TICK_RATE;
  }
  p.x = clamp(p.x, ARENA.minX + p.r, ARENA.maxX - p.r);
  p.z = clamp(p.z, ARENA.minZ + p.r, ARENA.maxZ - p.r);

  // EMP 炸弹
  if (input.bomb && p.bombs > 0) {
    const B = P.bombs;
    p.bombs--;
    st.stats.bombsUsed++;
    p.invuln = Math.max(p.invuln, B.invulnTicks);
    for (let i = st.ebullets.length - 1; i >= 0; i--) {
      const b = st.ebullets[i];
      if (hypot2(b.x - p.x, b.z - p.z) <= B.clearRadius) st.ebullets.splice(i, 1);
    }
    for (let i = st.enemies.length - 1; i >= 0; i--) {
      const e = st.enemies[i];
      if (hypot2(e.x - p.x, e.z - p.z) <= B.radius) damageEnemy(st, e, B.damage);
    }
    st.events.push({ type: 'bomb', x: p.x, z: p.z });
  }

  // 开火
  if (input.fire && p.cd <= 0) {
    const w = CONFIG.weapons[p.weapon];
    const base = Math.atan2(p.aimZ, p.aimX);
    const dmg = p.surge > 0 ? w.damage * P.surge.damageMul : w.damage;
    for (let i = 0; i < w.pellets; i++) {
      let a = base;
      if (w.pellets > 1) a = base + w.spreadRad * ((i / (w.pellets - 1)) * 2 - 1);
      const cs = Math.cos(a), sn = Math.sin(a);
      st.pbullets.push({
        x: p.x + cs * (P.radius + 0.15), z: p.z + sn * (P.radius + 0.15),
        vx: cs * w.speed, vz: sn * w.speed,
        dmg, r: w.radius, life: w.lifeTicks, pierce: w.pierce, hit: null, wid: p.weapon
      });
    }
    p.cd = w.cooldownTicks;
    st.stats.shots++;
    st.stats.shotsByWeapon[p.weapon]++;
    st.events.push({ type: 'shoot', weapon: p.weapon, x: p.x, z: p.z });
  }
}

function spawnWaveSpawns(st) {
  const w = CONFIG.waves[st.wave - 1];
  while (st.spawnCursor < w.spawns.length && w.spawns[st.spawnCursor].t <= st.waveTick) {
    const s = w.spawns[st.spawnCursor++];
    const e = makeEnemy(st, s.type, s.x, s.z);
    if (s.type === 'warden') st.bossId = e.id;
    st.events.push({ type: 'spawn', etype: s.type, x: s.x, z: s.z });
  }
}

function updateEnemies(st) {
  const p = st.player;
  const dt = 1 / TICK_RATE;
  for (let i = 0; i < st.enemies.length; i++) {
    const e = st.enemies[i];
    const def = CONFIG.enemies[e.type];
    e.age++;
    let dx = p.x - e.x, dz = p.z - e.z;
    let d = hypot2(dx, dz);
    const nx = d > 1e-6 ? dx / d : 0, nz = d > 1e-6 ? dz / d : 1;

    if (e.type === 'drone') {
      e.x += nx * def.speed * dt;
      e.z += nz * def.speed * dt;
    } else if (e.type === 'spitter') {
      if (d > def.keepMax) { e.x += nx * def.speed * dt; e.z += nz * def.speed * dt; }
      else if (d < def.keepMin) { e.x -= nx * def.speed * dt; e.z -= nz * def.speed * dt; }
      else {
        // 侧向绕行
        e.x += -nz * e.orbit * def.speed * 0.8 * dt;
        e.z += nx * e.orbit * def.speed * 0.8 * dt;
      }
      e.nextFire--;
      if (e.nextFire <= 0) {
        e.nextFire = def.fireEveryTicks;
        spawnEbullet(st, e.x + nx * e.r, e.z + nz * e.r, nx * def.bulletSpeed, nz * def.bulletSpeed,
          { damage: def.bulletDamage, radius: def.bulletRadius, lifeTicks: def.bulletLifeTicks });
        st.events.push({ type: 'enemyShoot', etype: e.type, x: e.x, z: e.z });
      }
    } else if (e.type === 'charger') {
      if (e.state === 'chase') {
        e.x += nx * def.speed * dt; e.z += nz * def.speed * dt;
        if (d <= def.triggerRange) { e.state = 'tele'; e.st = 0; e.dirX = nx; e.dirZ = nz; st.events.push({ type: 'telegraph', x: e.x, z: e.z }); }
      } else if (e.state === 'tele') {
        e.st++;
        if (e.st >= def.telegraphTicks) { e.state = 'dash'; e.st = 0; }
      } else if (e.state === 'dash') {
        e.x += e.dirX * def.dashSpeed * dt; e.z += e.dirZ * def.dashSpeed * dt;
        e.st++;
        if (e.st >= def.dashTicks) { e.state = 'recover'; e.st = 0; }
      } else { // recover
        e.st++;
        if (e.st >= def.recoverTicks) { e.state = 'chase'; e.st = 0; }
      }
    } else if (e.type === 'warden') {
      // 阶段切换
      if (e.phase === 1 && e.hp <= e.maxHp * def.phase2At) {
        e.phase = 2;
        e.t1 = def.spiral.firstTicks;
        e.t3 = def.phase2Summon.firstTicks;
        e.t4 = def.aimed.firstTicks;
        st.events.push({ type: 'bossPhase', phase: 2, x: e.x, z: e.z });
      }
      const spd = e.phase === 1 ? def.speed : def.phase2Speed;
      if (d > 10) { e.x += nx * spd * dt; e.z += nz * spd * dt; }
      else if (d < 6) { e.x -= nx * spd * dt; e.z -= nz * spd * dt; }
      else { e.x += -nz * e.orbit * spd * 0.6 * dt; e.z += nx * e.orbit * spd * 0.6 * dt; }

      if (e.phase === 1) {
        e.t1--;
        if (e.t1 <= 0) {
          e.t1 = def.ring.everyTicks;
          const R = def.ring;
          for (let k = 0; k < R.count; k++) {
            const a = st.bossAngle + (k * Math.PI * 2) / R.count;
            spawnEbullet(st, e.x + Math.cos(a) * e.r, e.z + Math.sin(a) * e.r, Math.cos(a) * R.speed, Math.sin(a) * R.speed, R);
          }
          st.bossAngle += R.spinRad;
          st.events.push({ type: 'bossRing', x: e.x, z: e.z });
        }
        e.t2--;
        if (e.t2 <= 0) {
          e.t2 = def.summon.everyTicks;
          const alive = st.enemies.filter(q => q.type === 'drone').length;
          const n = Math.min(def.summon.count, Math.max(0, def.summon.maxAlive - alive));
          for (let k = 0; k < n; k++) {
            const pos = spawnEdgePosition(st);
            makeEnemy(st, def.summon.type, pos.x, pos.z);
            st.events.push({ type: 'spawn', etype: def.summon.type, x: pos.x, z: pos.z });
          }
        }
      } else {
        e.t1--;
        if (e.t1 <= 0) {
          e.t1 = def.spiral.everyTicks;
          const S = def.spiral;
          for (let k = 0; k < S.arms; k++) {
            const a = st.spiralAngle + (k * Math.PI * 2) / S.arms;
            spawnEbullet(st, e.x + Math.cos(a) * e.r, e.z + Math.sin(a) * e.r, Math.cos(a) * S.speed, Math.sin(a) * S.speed, S);
          }
          st.spiralAngle += S.stepRad;
          st.events.push({ type: 'bossSpiral', x: e.x, z: e.z });
        }
        e.t4--;
        if (e.t4 <= 0) {
          e.t4 = def.aimed.everyTicks;
          const M = def.aimed;
          const base = Math.atan2(p.z - e.z, p.x - e.x);
          for (let k = 0; k < M.count; k++) {
            const a = base + M.spreadRad * (k - (M.count - 1) / 2);
            spawnEbullet(st, e.x + Math.cos(a) * e.r, e.z + Math.sin(a) * e.r, Math.cos(a) * M.speed, Math.sin(a) * M.speed, M);
          }
          st.events.push({ type: 'bossAimed', x: e.x, z: e.z });
        }
        e.t3--;
        if (e.t3 <= 0) {
          e.t3 = def.phase2Summon.everyTicks;
          const alive = st.enemies.filter(q => q.type === def.phase2Summon.type).length;
          const n = Math.min(def.phase2Summon.count, Math.max(0, def.phase2Summon.maxAlive - alive));
          for (let k = 0; k < n; k++) {
            const pos = spawnEdgePosition(st);
            makeEnemy(st, def.phase2Summon.type, pos.x, pos.z);
            st.events.push({ type: 'spawn', etype: def.phase2Summon.type, x: pos.x, z: pos.z });
          }
        }
      }
      // Boss 半场限制（不在玩家出生区长时间停留）
      e.z = clamp(e.z, ARENA.minZ + e.r, ARENA.maxZ - e.r);
      e.x = clamp(e.x, ARENA.minX + e.r, ARENA.maxX - e.r);
      continue;
    }

    // 普通敌人边界约束
    e.x = clamp(e.x, ARENA.minX + e.r, ARENA.maxX - e.r);
    e.z = clamp(e.z, ARENA.minZ + e.r, ARENA.maxZ - e.r);
  }
}

function updatePlayerBullets(st) {
  const dt = 1 / TICK_RATE;
  for (let i = st.pbullets.length - 1; i >= 0; i--) {
    const b = st.pbullets[i];
    b.x += b.vx * dt; b.z += b.vz * dt;
    b.life--;
    if (b.life <= 0 || b.x < ARENA.minX - 0.5 || b.x > ARENA.maxX + 0.5 || b.z < ARENA.minZ - 0.5 || b.z > ARENA.maxZ + 0.5) {
      st.pbullets.splice(i, 1);
    }
  }
}

function updateEnemyBullets(st) {
  const dt = 1 / TICK_RATE;
  for (let i = st.ebullets.length - 1; i >= 0; i--) {
    const b = st.ebullets[i];
    b.x += b.vx * dt; b.z += b.vz * dt;
    b.life--;
    if (b.life <= 0 || b.x < ARENA.minX - 0.5 || b.x > ARENA.maxX + 0.5 || b.z < ARENA.minZ - 0.5 || b.z > ARENA.maxZ + 0.5) {
      st.ebullets.splice(i, 1);
    }
  }
}

function updatePickups(st) {
  const p = st.player;
  const U = CONFIG.pickups;
  const dt = 1 / TICK_RATE;
  for (let i = st.pickups.length - 1; i >= 0; i--) {
    const u = st.pickups[i];
    const dx = p.x - u.x, dz = p.z - u.z;
    const d = hypot2(dx, dz);
    if (d < U.magnetRadius && d > 1e-6) {
      const sp = U.magnetSpeed * dt;
      u.x += (dx / d) * Math.min(sp, d);
      u.z += (dz / d) * Math.min(sp, d);
    }
    const d2 = hypot2(p.x - u.x, p.z - u.z);
    if (d2 <= p.r + 0.55) {
      if (u.type === 'repair') p.hp = Math.min(p.maxHp, p.hp + U.repairHeal);
      else if (u.type === 'emp') p.bombs = Math.min(CONFIG.player.bombs.max, p.bombs + U.empCharges);
      else if (u.type === 'surge') p.surge = Math.max(p.surge, U.surgeTicks);
      st.stats.pickups++;
      st.events.push({ type: 'pickup', kind: u.type, x: u.x, z: u.z });
      st.pickups.splice(i, 1);
    }
  }
}

function collisions(st) {
  const p = st.player;
  const pR = CONFIG.player.radius;

  // 玩家子弹 × 敌人
  for (let i = st.pbullets.length - 1; i >= 0; i--) {
    const b = st.pbullets[i];
    let removed = false;
    for (let j = st.enemies.length - 1; j >= 0; j--) {
      const e = st.enemies[j];
      if (hypot2(b.x - e.x, b.z - e.z) <= b.r + e.r) {
        if (b.hit && b.hit.indexOf(e.id) >= 0) continue;
        st.stats.hits++;
        if (!b.hit) b.hit = [];
        b.hit.push(e.id);
        damageEnemy(st, e, b.dmg);
        if (b.pierce > 0) { b.pierce--; }
        else { removed = true; break; }
      }
    }
    if (removed) st.pbullets.splice(i, 1);
    if (st.phase !== 'PLAYING') return; // Boss 被击杀 → 进入 VICTORY，停止后续碰撞
  }

  // 敌方子弹 × 玩家
  for (let i = st.ebullets.length - 1; i >= 0; i--) {
    const b = st.ebullets[i];
    if (hypot2(b.x - p.x, b.z - p.z) <= b.r + pR) {
      st.ebullets.splice(i, 1);
      damagePlayer(st, b.dmg);
      if (st.phase !== 'PLAYING') return;
    }
  }

  // 敌人 × 玩家（接触伤害）
  for (let j = st.enemies.length - 1; j >= 0; j--) {
    const e = st.enemies[j];
    const contact = (e.type === 'charger' && e.state === 'dash') || e.type === 'drone' || e.type === 'spitter' || e.type === 'warden' || (e.type === 'charger' && e.state !== 'recover');
    if (!contact) continue;
    if (hypot2(e.x - p.x, e.z - p.z) <= e.r + pR) {
      const dmg = CONFIG.enemies[e.type].contactDamage;
      const applied = damagePlayer(st, dmg);
      if (applied && e.type === 'drone' && st.phase === 'PLAYING') {
        // 无人机撞击得手后自毁（不记分、不掉落）
        st.enemies.splice(j, 1);
        st.events.push({ type: 'kill', etype: 'drone', x: e.x, z: e.z, score: 0, suicide: true });
      }
      if (st.phase !== 'PLAYING') return;
    }
  }
}

// ---------------------------------------------------------------------------
// 快照（测试 / 页面 data-* 用）
// ---------------------------------------------------------------------------
export function snapshot(st) {
  const boss = st.enemies.find(e => e.type === 'warden') || null;
  return {
    phase: st.phase,
    tick: st.tick,
    wave: st.wave,
    waveTick: st.waveTick,
    hp: st.player.hp,
    maxHp: st.player.maxHp,
    score: st.score,
    kills: st.kills,
    combo: st.combo,
    bombs: st.player.bombs,
    weapon: st.player.weapon,
    surge: st.player.surge,
    px: st.player.x, pz: st.player.z,
    enemies: st.enemies.length,
    ebullets: st.ebullets.length,
    pbullets: st.pbullets.length,
    pickups: st.pickups.length,
    bossHp: boss ? boss.hp : null,
    bossMaxHp: boss ? boss.maxHp : null,
    bossPhase: boss ? boss.phase : null,
    stats: st.stats
  };
}
// 供测试与工具直接调用的低层入口（正常玩法不需要）
export { makeEnemy as spawnEnemy, damageEnemy, damagePlayer };
