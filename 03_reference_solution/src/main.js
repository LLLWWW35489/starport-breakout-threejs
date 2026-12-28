// main.js — 入口：输入 / 定步长主循环 / HUD 同步 / 场景跳转 / window.__SB__ 测试接口
import * as THREE from '../vendor/three.module.min.js';
import { createGame, step, snapshot, beginRun, togglePause } from './core.js';
import { CONFIG } from './config.js';
import { botInput } from './autoplay.js';
import { createStage } from './render.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? (parseInt(params.get('seed'), 10) || CONFIG.meta.defaultSeed) : CONFIG.meta.defaultSeed;
const manual = params.get('manual') === '1';
const sceneName = params.get('scene');
let autoplay = params.get('autoplay') === '1';

const canvas = document.getElementById('stage');
const stage = createStage(canvas);
const audio = createAudio();
stage.resize(1280, 720);

let state = createGame(seed);

// ---------------------------------------------------------------------------
// DOM 引用
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const els = {
  hpFill: $('hp-fill'), hpNum: $('hp-num'), waveLabel: $('wave-label'), waveSub: $('wave-sub'),
  scoreNum: $('score-num'), comboLabel: $('combo-label'), bossBar: $('boss-bar'), bossName: $('boss-name'), bossFill: $('boss-fill'),
  chips: Array.from(document.querySelectorAll('#weapon-chips .chip')),
  bombLabel: $('bomb-label'), dashLabel: $('dash-label'),
  title: $('overlay-title'), pause: $('overlay-pause'), victory: $('overlay-victory'), gameover: $('overlay-gameover'),
  vKill: $('v-kill'), vWave: $('v-wave'), vHp: $('v-hp'), vTime: $('v-time'), vTotal: $('v-total'), vMeta: $('v-meta'),
  gWave: $('g-wave'), gScore: $('g-score'), gKills: $('g-kills'), fps: $('fps')
};

// ---------------------------------------------------------------------------
// 输入
// ---------------------------------------------------------------------------
const keys = new Set();
let pointerDown = false;
let bombReq = false;
let weaponReq = -1;
let aimX = 0, aimZ = -1;

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
const hitPoint = new THREE.Vector3();

function updateAimFromPointer(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, stage.camera);
  if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
    const dx = hitPoint.x - state.player.x, dz = hitPoint.z - state.player.z;
    if (Math.hypot(dx, dz) > 0.05) { aimX = dx; aimZ = dz; }
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  audio.unlock();
  if (e.repeat) return;
  if (e.code === 'Enter') { if (state.phase === 'TITLE') startRun(); }
  if (e.code === 'KeyR') { if (state.phase === 'VICTORY' || state.phase === 'GAME_OVER') startRun(); }
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause(state);
  if (e.code === 'Digit1') weaponReq = 0;
  if (e.code === 'Digit2') weaponReq = 1;
  if (e.code === 'Digit3') weaponReq = 2;
  if (e.code === 'KeyX' || e.code === 'KeyE') bombReq = true;
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('pointermove', (e) => { updateAimFromPointer(e.clientX, e.clientY); });
window.addEventListener('pointerdown', (e) => { audio.unlock(); if (e.button === 0) pointerDown = true; if (e.button === 2) bombReq = true; });
window.addEventListener('pointerup', (e) => { if (e.button === 0) pointerDown = false; });
window.addEventListener('contextmenu', (e) => e.preventDefault());
$('btn-start').addEventListener('click', () => startRun());
$('btn-again').addEventListener('click', () => startRun());
$('btn-retry').addEventListener('click', () => startRun());

function currentInput() {
  if (autoplay) return botInput(state);
  if (state.phase !== 'PLAYING' && state.phase !== 'INTERMISSION') return {};
  let mx = 0, mz = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) mz -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) mz += 1;
  const fire = pointerDown || keys.has('Space') || keys.has('KeyJ');
  const dash = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyK');
  return { moveX: mx, moveZ: mz, aimX, aimZ, fire, dash, bomb: bombReq, weapon: weaponReq };
}

function standStillInput() {
  const p = state.player;
  let best = null, bd = 1e9;
  for (const e of state.enemies) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd) { bd = d; best = e; } }
  return { fire: true, aimX: best ? best.x - p.x : 0, aimZ: best ? best.z - p.z : -1 };
}

// ---------------------------------------------------------------------------
// 主循环
// ---------------------------------------------------------------------------
function tickOnce(input) {
  step(state, input);
  stage.handleEvents(state.events);
  audio.handleEvents(state.events);
  if (weaponReq >= 0 && state.player.weapon === weaponReq) weaponReq = -1;
  bombReq = false; // 一次性：一次按键只触发一颗 EMP
  return state;
}

function startRun() {
  state = createGame(seed);
  beginRun(state);
  weaponReq = -1; bombReq = false;
  audio.unlock();
  stage.sync(state);
  updateHUD();
}

let acc = 0, last = performance.now(), fpsSm = 60;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (dt > 0) fpsSm = fpsSm * 0.92 + (1 / dt) * 0.08;
  if (!manual) {
    acc += dt;
    let guard = 0;
    while (acc >= 1 / 60 && guard < 8) {
      tickOnce(currentInput());
      acc -= 1 / 60; guard++;
      if (state.phase === 'TITLE' || state.phase === 'PAUSED' || state.phase === 'VICTORY' || state.phase === 'GAME_OVER') { acc = 0; break; }
    }
    if (acc > 0.25) acc = 0;
  }
  stage.sync(state);
  updateHUD();
  stage.renderer.render(stage.scene, stage.camera);
  els.fps.textContent = manual ? 'MANUAL' : Math.round(fpsSm) + ' FPS';
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
let lastPhase = '';
function updateHUD() {
  const s = snapshot(state);
  const html = document.documentElement;
  html.dataset.phase = state.phase.toLowerCase();
  html.dataset.wave = String(state.wave);
  html.dataset.hp = String(state.player.hp);
  html.dataset.score = String(state.score);
  html.dataset.kills = String(state.kills);
  html.dataset.combo = String(state.combo);
  html.dataset.weapon = String(state.player.weapon);
  html.dataset.enemies = String(state.enemies.length);
  html.dataset.ebullets = String(state.ebullets.length);
  html.dataset.pickups = String(state.pickups.length);
  html.dataset.boss = s.bossHp !== null ? '1' : '0';
  html.dataset.bossHp = s.bossHp !== null ? String(Math.max(0, Math.round(s.bossHp))) : '';
  html.dataset.bossPhase = s.bossPhase !== null ? String(s.bossPhase) : '';
  html.dataset.tick = String(state.tick);
  html.dataset.bombs = String(state.player.bombs);
  html.dataset.phaseLabel = state.phase;

  els.hpFill.style.width = Math.max(0, Math.min(100, (state.player.hp / state.player.maxHp) * 100)) + '%';
  els.hpNum.textContent = Math.ceil(state.player.hp) + ' / ' + state.player.maxHp;
  const w = CONFIG.waves[state.wave - 1];
  els.waveLabel.textContent = state.wave > 0 ? ('WAVE ' + state.wave + ' / ' + CONFIG.waves.length + ' · ' + w.name) : ('WAVE 0 / ' + CONFIG.waves.length);
  if (state.phase === 'INTERMISSION') els.waveSub.textContent = '下一波来袭 ' + (Math.max(0, state.intermissionT) / 60).toFixed(1) + 's';
  else if (state.phase === 'PLAYING') els.waveSub.textContent = state.wave >= CONFIG.waves.length ? '击破守望者即可突围' : ('剩余敌机 ' + state.enemies.length + ' · 队尾 ' + (w.spawns.length - state.spawnCursor));
  else els.waveSub.textContent = state.phase === 'VICTORY' ? '突围成功' : (state.phase === 'GAME_OVER' ? '机体损毁' : '待命中');
  els.scoreNum.textContent = String(state.score);
  els.comboLabel.textContent = state.combo > 0 ? ('连击 ×' + (1 + state.combo) + ' · ' + (state.comboTimer / 60).toFixed(1) + 's') : '';

  if (s.bossHp !== null) {
    els.bossBar.classList.add('on');
    els.bossName.textContent = '守望者 WARDEN · 阶段 ' + s.bossPhase;
    els.bossFill.style.width = Math.max(0, Math.min(100, (s.bossHp / s.bossMaxHp) * 100)) + '%';
  } else {
    els.bossBar.classList.remove('on');
  }
  for (const c of els.chips) c.classList.toggle('active', Number(c.dataset.w) === state.player.weapon);
  els.bombLabel.textContent = 'EMP ×' + state.player.bombs;
  els.bombLabel.className = 'pill ' + (state.player.bombs > 0 ? '' : 'empty');
  if (state.player.dashCd <= 0) { els.dashLabel.textContent = '冲刺 READY'; els.dashLabel.className = 'pill ready'; }
  else { els.dashLabel.textContent = '冲刺 ' + (state.player.dashCd / 60).toFixed(1) + 's'; els.dashLabel.className = 'pill empty'; }

  els.title.classList.toggle('on', state.phase === 'TITLE');
  els.pause.classList.toggle('on', state.phase === 'PAUSED');
  els.victory.classList.toggle('on', state.phase === 'VICTORY');
  els.gameover.classList.toggle('on', state.phase === 'GAME_OVER');

  if (state.phase !== lastPhase) {
    lastPhase = state.phase;
    if (state.phase === 'VICTORY') {
      els.vKill.textContent = String(state.score - state.waveBonus - state.hpBonus - state.timeBonus);
      els.vWave.textContent = String(state.waveBonus);
      els.vHp.textContent = String(state.hpBonus);
      els.vTime.textContent = String(state.timeBonus);
      els.vTotal.textContent = String(state.score);
      els.vMeta.textContent = '用时 ' + (state.tick / 60).toFixed(1) + ' 秒 · 击毁 ' + state.kills + ' 架 · 承伤 ' + Math.round(state.stats.damageTaken);
    }
    if (state.phase === 'GAME_OVER') {
      els.gWave.textContent = String(state.wave);
      els.gScore.textContent = String(state.score);
      els.gKills.textContent = String(state.kills);
    }
  }
}

// ---------------------------------------------------------------------------
// 场景跳转（截图 / 演示用；确定性：同 seed 同结果）
// ---------------------------------------------------------------------------
function advanceUntil(pred, extraBotTicks = 0, maxSteps = 40000) {
  let n = 0;
  while (!pred() && n++ < maxSteps && state.phase !== 'VICTORY' && state.phase !== 'GAME_OVER') tickOnce(botInput(state));
  for (let i = 0; i < extraBotTicks; i++) tickOnce(botInput(state));
  return snapshot(state);
}

function jumpToScene(name) {
  state = createGame(seed);
  if (!name || name === 'title') { stage.sync(state); updateHUD(); return snapshot(state); }
  beginRun(state);
  if (name === 'gameover') {
    let n = 0;
    while (state.phase !== 'GAME_OVER' && n++ < 40000) tickOnce(standStillInput());
    return snapshot(state);
  }
  if (name === 'victory') {
    advanceUntil(() => state.phase === 'VICTORY');
    return snapshot(state);
  }
  const wm = /^wave(\d)$/.exec(name);
  if (wm) {
    const w = Number(wm[1]);
    advanceUntil(() => state.phase === 'PLAYING' && state.wave === w && state.waveTick >= 130 && state.enemies.length >= 1, 0);
    return snapshot(state);
  }
  if (name === 'intermission') {
    advanceUntil(() => state.phase === 'INTERMISSION');
    return snapshot(state);
  }
  if (name === 'boss') {
    advanceUntil(() => state.enemies.some(e => e.type === 'warden') && state.waveTick >= 260, 0);
    return snapshot(state);
  }
  if (name === 'boss2') {
    advanceUntil(() => state.enemies.some(e => e.type === 'warden' && e.phase === 2), 120);
    return snapshot(state);
  }
  return snapshot(state);
}

if (sceneName) jumpToScene(sceneName);

// ---------------------------------------------------------------------------
// 测试接口
// ---------------------------------------------------------------------------
window.__SB__ = {
  config: CONFIG,
  get state() { return state; },
  get autoplay() { return autoplay; },
  setAutoplay(v) { autoplay = !!v; },
  start() { startRun(); return snapshot(state); },
  snapshot() { return snapshot(state); },
  botInput() { return botInput(state); },
  step(n = 1, input) {
    for (let i = 0; i < n; i++) tickOnce(input === undefined ? currentInput() : input);
    stage.sync(state); updateHUD();
    return snapshot(state);
  },
  stepBot(n = 1) {
    for (let i = 0; i < n; i++) tickOnce(botInput(state));
    stage.sync(state); updateHUD();
    return snapshot(state);
  },
  jump(name) { jumpToScene(name); stage.clearEffects(); stage.sync(state); updateHUD(); return snapshot(state); },
  renderOnce() { stage.sync(state); updateHUD(); stage.renderer.render(stage.scene, stage.camera); },
  ready: false
};

requestAnimationFrame(function boot(now) { last = now; requestAnimationFrame(frame); });
stage.sync(state); updateHUD(); stage.renderer.render(stage.scene, stage.camera);
window.__SB__.ready = true;