// src/core.js —— 【存根】确定性 60 Hz 规则核心（零 DOM / 零 THREE 依赖，可在 Node 里直接跑）
// 这是本题最核心、代码量最大的模块：所有玩法规则都在这里，渲染层只读 state，不做任何判定。
// 参考成品里的对应文件约 23 KB；本存根只给你「接口签名 + 必须遵守的约束 + TODO」。
import { CONFIG } from './config.js';

export const TICK_RATE = CONFIG.meta.tickRate; // 60 Hz，固定不许改

/**
 * TODO-01 确定性伪随机：自研 32 位整数 RNG（不要用 Math.random，否则无法同种子复现）
 * 约束：同一 seed 的序列在任何机器 / 运行时都完全一致；只做无符号整数运算。
 * @param {object} st 状态（读写 st.rngState）
 * @returns {number} ∈ [0, 1) 的浮点数
 */
export function nextRandom(st) {
  // TODO: 实现（例如 xorshift32：x ^= x<<13; x ^= x>>>17; x ^= x<<5; 再 / 2^32）
  throw new Error('TODO: nextRandom');
}

export function hypot2(x, z) { return Math.sqrt(x * x + z * z); }
export function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

/**
 * TODO-02 建局：返回一个全新的状态对象（不开始游戏，phase = 'TITLE'）
 * 至少包含（字段名建议与参考实现一致，验收脚本会读）：
 *   seed, rngState, tick, phase:'TITLE', wave:0, waveTick:0, spawnCursor:0, intermissionT:0,
 *   player:{ x,z,r,hp,maxHp,invuln,dashT,dashCd,graceT,weapon,cd,switchLock,bombs,surge,aimX,aimZ,alive },
 *   enemies:[], pbullets:[], ebullets:[], pickups:[], bossId, score, kills, combo, comboTimer,
 *   waveBonus, timeBonus, hpBonus, stats:{ shots,hits,damageTaken,bombsUsed,dashes,pickups,killsByType:{},shotsByWeapon:[0,0,0],kills:0 },
 *   events:[]   // 每 tick 开头清空，写本 tick 发生的事件（shoot/hit/kill/playerHit/bomb/pickup/dash/waveStart/waveClear/bossPhase/victory/gameOver…）
 */
export function createGame(seed) {
  // TODO: 按 CONFIG.player / CONFIG.arena 初始化
  const st = {
    seed: seed | 0, rngState: (seed | 0) || 1, tick: 0, phase: 'TITLE', wave: 0,
    player: { x: CONFIG.player.startX, z: CONFIG.player.startZ, r: CONFIG.player.radius, hp: CONFIG.player.maxHp, maxHp: CONFIG.player.maxHp, weapon: 0, bombs: CONFIG.player.bombs.start, aimX: 0, aimZ: -1 },
    enemies: [], pbullets: [], ebullets: [], pickups: [], events: [],
    score: 0, kills: 0, stats: { shots: 0, hits: 0, damageTaken: 0, bombsUsed: 0, dashes: 0, pickups: 0, killsByType: {}, shotsByWeapon: [0, 0, 0], kills: 0 }
  };
  return st;
}

/**
 * TODO-03 开始一局：phase = 'PLAYING'，wave = 1，waveTick = 0，spawnCursor = 0，并按 CONFIG.waves[0].spawns 在第 1 tick 起刷怪
 */
export function beginRun(st) {
  // TODO
  return st;
}

/**
 * TODO-04 暂停切换：PLAYING/INTERMISSION ↔ PAUSED（记住 pausedFrom 以便恢复）
 */
export function togglePause(st) {
  // TODO
  return st.phase;
}

/**
 * TODO-05 推进一个 tick（1/60 s）—— 本题的心脏
 * input = { moveX, moveZ, aimX, aimZ, fire, dash, bomb, weapon }
 * 顺序建议（与参考实现一致）：
 *   1) st.events.length = 0；TITLE/PAUSED/VICTORY/GAME_OVER 直接 return（VICTORY/GAME_OVER 时 st.tick++）
 *   2) st.tick++；INTERMISSION 分支：只倒计时 intermissionT--，到 0 → startWave(st, st.wave + 1) → return
 *   3) PLAYING：waveTick++ → updatePlayer（计时器、移动、瞄准、切武器、冲刺、EMP、开火）→ 刷怪 → 敌人 AI →
 *      玩家子弹 → 敌方子弹 → 拾取 → 碰撞 → 拾取计时 → 连击窗口 → 清波判定
 *   4) 清波判定：spawnCursor ≥ 该波 spawns.length 且 enemies 为空 → 加 clearBonus / push waveClear 事件 →
 *      最后一波 → finishVictory；否则 phase='INTERMISSION'、intermissionT = CONFIG.intermissionTicks
 * 所有伤害数值、冷却、速度必须从 CONFIG 读取，不许写死数字。
 */
export function step(st, input) {
  // TODO: 见上方 5 步
  return st;
}

/**
 * TODO-06 可序列化摘要（验收脚本 verify.mjs 的 Q01/Q05 依赖以下字段名）
 * 必须返回：{ phase, tick, wave, waveTick, hp, maxHp, score, kills, combo, bombs, weapon, surge, px, pz,
 *            enemies, ebullets, pbullets, pickups, bossHp, bossMaxHp, bossPhase, stats }
 */
export function snapshot(st) {
  return {
    phase: st.phase, tick: st.tick, wave: st.wave, hp: st.player.hp, maxHp: st.player.maxHp,
    score: st.score, kills: st.kills, enemies: st.enemies.length, ebullets: st.ebullets.length,
    bossHp: null, bossMaxHp: null, bossPhase: null, stats: st.stats
  };
}

// 其余内部函数请自行拆分（建议：updatePlayer / spawnWaveSpawns / updateEnemies / updatePlayerBullets /
// updateEnemyBullets / updatePickups / collisions / finishVictory / makeEnemy / damageEnemy / damagePlayer）。
// 规则细节逐条写在 01_requirement/requirement.md §4（FR-01…FR-18）与 02_starter/docs/design_spec.md。