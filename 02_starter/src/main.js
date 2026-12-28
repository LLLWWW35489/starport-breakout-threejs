// src/main.js —— 【存根】入口：把 core / render / audio 接起来，并暴露验收用接口 window.__SB__
// 参考实现对应文件约 13 KB；本存根只做到「页面能开、零报错、显示占位网格」，其余全是 TODO。
import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';
import { createGame, beginRun, step, snapshot, togglePause } from './core.js';
import { createStage } from './render.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('stage');
const stage = createStage(canvas);
const audio = createAudio();
stage.resize(1280, 720);
audio.unlock();

// ---- 占位画面：把竞技场网格画出来，证明 three.js 本地 vendor 可用 --------------------------
const A = CONFIG.arena;
const grid = new THREE.GridHelper(A.maxX - A.minX, (A.maxX - A.minX) / 2, 0x1b4a63, 0x123247);
grid.scale.z = (A.maxZ - A.minZ) / (A.maxX - A.minX);
stage.scene.add(grid);
stage.renderer.render(stage.scene, stage.camera);

// ---- 状态（未实现） ----------------------------------------------------------------------
let state = createGame(CONFIG.meta.defaultSeed);

// TODO-10 输入：键盘（WASD/方向键、Shift 冲刺、1/2/3 武器、X/E EMP、P/Esc 暂停、Enter 开始、R 重开）
//           鼠标（pointermove 射线投到地面平面得到 aimX/aimZ；左键按住开火；右键 EMP）
// TODO-11 主循环：requestAnimationFrame + 定步长累加器（每 1/60 s 调一次 step(state, input)，单帧最多追 8 tick）
//           每帧：step → stage.handleEvents(state.events) → audio.handleEvents(state.events) → stage.sync(state) → updateHUD() → render
// TODO-12 updateHUD()：
//           1) 同步 <html> 的 dataset：data-phase / data-wave / data-hp / data-score / data-kills / data-combo / data-weapon /
//              data-enemies / data-ebullets / data-pickups / data-boss / data-boss-hp / data-boss-phase / data-tick / data-bombs
//           2) 更新 DOM：HP 条宽度 = hp/maxHp×100%（±0.6% 内）、波次文案、分数、连击、Boss 血条（宽度 = bossHp/bossMaxHp×100%，±1% 内）、
//              武器 chips 的 active 类、EMP 与冲刺胶囊
//           3) 按 phase 切换 4 个覆盖层（.on 类）：#overlay-title / #overlay-pause / #overlay-victory / #overlay-gameover
// TODO-13 胜利面板：#v-kill + #v-wave + #v-hp + #v-time = #v-total = state.score；#v-meta 用时 / 击毁 / 承伤
// TODO-14 测试接口 window.__SB__（见 docs/design_spec.md §4）：
//           config, state(getter), snapshot(), step(n, input?), stepBot(n), jump(name), start(), setAutoplay(b), ready
//           jump 支持：title / wave1…wave6 / intermission / boss / boss2 / victory / gameover
// 完成后把下面这行状态文案替换为真正的 HUD（index.html 里按 design_spec 的 HUD 结构补 DOM）。

const status = document.getElementById('status');
if (status) {
  status.textContent = `起始工程已载入：three.js r${THREE.REVISION} · 数值 ${CONFIG.waves.length} 波 / ${Object.keys(CONFIG.enemies).length} 种敌人 / ${CONFIG.weapons.length} 把武器 · 规则核心尚未实现（phase=${state.phase}）`;
}
window.__SB__ = { config: CONFIG, state, snapshot: () => snapshot(state), ready: true };
// 供调试：在控制台看 CONFIG / 占位状态
console.info('[starport-breakout starter] skeleton loaded · three r' + THREE.REVISION + ' · see RUNBOOK.md');