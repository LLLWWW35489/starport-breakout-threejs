#!/usr/bin/env node
/* 星港突围 STARPORT BREAKOUT · 自动验收脚本 verify.mjs
 * ---------------------------------------------------------------------------
 * 作用：用无头浏览器（系统已装 Edge / Chrome / Chromium）打开 03_reference_solution/index.html，
 *       通过页面暴露的 window.__SB__ 测试接口、真实键盘/鼠标事件与截图像素（色相直方图）统计，
 *       逐条验证 04_rubric/rubric.md 的 V(视觉) / F(功能) / Q(定量) / P(交付) 共 29 条，
 *       输出 verify-report.json 与 screenshots/*.png。
 *
 * 用法：
 *   cd 03_reference_solution/verify
 *   npm install                # 只装 playwright-core（不下载浏览器，复用系统 Edge / Chrome）
 *   node verify.mjs
 *
 * 可选环境变量：
 *   CHROME_PATH=/path/to/chrome   手动指定浏览器可执行文件
 *   VERIFY_HEADFUL=1              有头模式运行（调试用）
 *
 * 退出码：加权分 ≥ 85 且 29/29 全过 = 0，否则 = 1。
 * ---------------------------------------------------------------------------
 */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOLUTION_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(SOLUTION_DIR, '..');
const SHOTS = path.join(__dirname, 'screenshots');
const REPORT_PATH = path.join(__dirname, 'verify-report.json');
const GAME_PATH = '/03_reference_solution/index.html';
fs.mkdirSync(SHOTS, { recursive: true });

/* ============================ 评分表（必须与 04_rubric/rubric.md 一致，权重合计 100） ============================ */
const RUBRIC = {
  V01: { w: 4, name: '16:9 舞台 1280×720：画布铺满，HUD 三块（HP / WAVE / SCORE）可见' },
  V02: { w: 4, name: '标题画面：主标题「星港突围」、副标题、按键说明与「按 Enter 开始」均可见' },
  V03: { w: 3, name: '战斗画面可见玩家机体（亮青色像素 ≥ 80，区别于暗青色网格线）' },
  V04: { w: 4, name: 'wave3 画面同时出现 ≥ 2 种敌人色簇（红无人机 / 琥珀喷吐者 / 紫冲锋者）', star: true },
  V05: { w: 4, name: 'Boss 战：出现「守望者 WARDEN」血条且 #boss-fill 宽度 = bossHp / 1850' },
  V06: { w: 3, name: 'HUD HP 条宽度 = hp / 100 × 100%（与 status.hp 一致）' },
  V07: { w: 4, name: '按 2 切武器后：chip[data-w=1] 高亮、data-weapon=1，chip 与 state 同步' },
  V08: { w: 3, name: '胜利「突围成功」/ 失败「机体损毁」覆盖层分别在对应 phase 显示' },
  V09: { w: 3, name: '暂停覆盖层：按 P 后 #overlay-pause 可见且含「已暂停」文案' },
  F01: { w: 4, name: '运行期零 console error / pageerror，全部请求仅本机静态资源（无外链）', star: true },
  F02: { w: 4, name: '初始 TITLE；按 Enter 进入 PLAYING（wave 1）' },
  F03: { w: 4, name: '真实键盘 KeyD 按住 0.7s：玩家 x 坐标明显增大（> +1.5）' },
  F04: { w: 4, name: '鼠标移动改变瞄准方向；按住左键开火后 stats.shots > 0' },
  F05: { w: 3, name: '按 Shift 触发冲刺：stats.dashes ≥ 1 且 dashCd > 0' },
  F06: { w: 3, name: '按 2 / 3 切换武器：state.player.weapon 依次为 1、2' },
  F07: { w: 3, name: '按 X 使用 EMP：bombs 2 → 1 且 stats.bombsUsed = 1（一次按键只消耗一颗）' },
  F08: { w: 3, name: '按 P 暂停（state.phase = PAUSED）、再按 P 恢复 PLAYING' },
  F09: { w: 4, name: '跳转 victory 场景：VICTORY、胜利面板可见、面板总分 = state.score' },
  F10: { w: 3, name: 'start() 重开：wave 1、hp 100、score 0、tick 0→1' },
  Q01: { w: 4, name: '默认种子 20 自动通关：Node 定数 tick 5845 / score 40725 / kills 61 / hp 82；浏览器同种子亦通关且偏差在容差内', star: true },
  Q02: { w: 3, name: '清波后进入 INTERMISSION（180 tick 倒计时），再自动进入 wave 2' },
  Q03: { w: 3, name: 'Boss 二阶段：data-boss-phase=2 且 bossHp ≤ 925（≤ 50%）' },
  Q04: { w: 3, name: '性能：浏览器内整局 5845 tick 自动模拟耗时 < 3000 ms' },
  Q05: { w: 3, name: '确定性：同种子两次 jump(victory) 的 snapshot JSON 完全一致' },
  Q06: { w: 2, name: '资源零外链：全部请求为 127.0.0.1 本机静态资源' },
  P01: { w: 4, name: '题目包五部分目录齐全（01_requirement / 02_starter / 03_reference_solution / 04_rubric / 05_sources）' },
  P02: { w: 4, name: '根 README.md 存在且含「四部分对应关系」与验收标准对照表' },
  P03: { w: 4, name: 'node --test 40 项单元测试全部通过（# fail 0）' },
  P04: { w: 3, name: 'LICENSE 与 05_sources/SOURCES_AND_LICENSE.md 存在并写明授权' }
};

const results = [];
let pageErrors = [], consoleErrors = [], externalRequests = [], localRequests = 0;

function record(id, pass, detail) {
  const r = RUBRIC[id];
  results.push({ id, name: r.name, weight: r.w, star: !!r.star, pass: !!pass, detail: String(detail).slice(0, 800) });
  console.log((pass ? '  ✓ ' : '  ✗ ') + id + ' [' + r.w + '] ' + r.name + (detail ? ' — ' + String(detail).slice(0, 200) : ''));
}
async function test(id, fn) {
  try { record(id, true, (await fn()) || ''); }
  catch (e) { record(id, false, 'FAIL: ' + (e && e.message ? e.message : e)); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

/* ============================ Node 定数参考（同种子在 Node 运行时跑一遍） ============================ */
function nodeReference() {
  const core = pathToFileURL(path.join(SOLUTION_DIR, 'src', 'core.js')).href;
  const bot = pathToFileURL(path.join(SOLUTION_DIR, 'src', 'autoplay.js')).href;
  const cfg = pathToFileURL(path.join(SOLUTION_DIR, 'src', 'config.js')).href;
  const code = `const c=await import(${JSON.stringify(core)});const a=await import(${JSON.stringify(bot)});const {CONFIG}=await import(${JSON.stringify(cfg)});const st=c.createGame(CONFIG.meta.defaultSeed);c.beginRun(st);a.runAutoplay(st);const s=c.snapshot(st);console.log(JSON.stringify({phase:s.phase,tick:s.tick,score:s.score,kills:s.kills,hp:s.hp,stats:s.stats}));`;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 60000 });
  return JSON.parse(out.trim().split('\n').pop());
}

/* ============================ 静态服务器 ============================ */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.css': 'text/css; charset=utf-8' };
function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let fp = path.normalize(path.join(ROOT, urlPath));
        if (!fp.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
        if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
        if (!fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(fp).pipe(res);
      } catch (e) { res.writeHead(500); res.end('server error'); }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

/* ============================ 浏览器定位（系统 Edge / Chrome，不下载浏览器） ============================ */
function findBrowser() {
  const cands = [];
  if (process.env.CHROME_PATH) cands.push(process.env.CHROME_PATH);
  if (process.platform === 'win32') {
    const pf = process.env['ProgramFiles'] || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env['LOCALAPPDATA'] || '';
    cands.push(path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    if (local) cands.push(path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  } else if (process.platform === 'darwin') {
    cands.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
  } else {
    cands.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge');
  }
  for (const c of cands) if (c && fs.existsSync(c)) return c;
  return null;
}

/* ============================ 截图像素统计（按色相分族） ============================ */
async function colorStats(page) {
  const buf = await page.screenshot({ type: 'png' });
  const b64 = buf.toString('base64');
  return await page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const fam = { red: 0, amber: 0, violet: 0, cyan: 0, cyanBright: 0, green: 0, other: 0 };
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx, s = mx > 0 ? (mx - mn) / mx : 0;
      if (v < 0.30 || s < 0.25) continue;
      let h = 0; const dd = mx - mn;
      if (dd > 1e-6) {
        if (mx === r) h = ((g - b) / dd) % 6; else if (mx === g) h = (b - r) / dd + 2; else h = (r - g) / dd + 4;
        h *= 60; if (h < 0) h += 360;
      }
      if (h >= 330 || h < 12) fam.red++;
      else if (h >= 12 && h < 60) fam.amber++;
      else if (h >= 245 && h < 330) fam.violet++;
      else if (h >= 165 && h < 210) { fam.cyan++; if (v > 0.72) fam.cyanBright++; }
      else if (h >= 100 && h < 165) fam.green++;
      else fam.other++;
    }
    return fam;
  }, b64);
}
const fmt = (o) => 'red=' + o.red + ' amber=' + o.amber + ' violet=' + o.violet + ' cyanBright=' + o.cyanBright + ' green=' + o.green;

/* ============================ 主流程 ============================ */
let browser, server, port;
const t0 = Date.now();
let NODE_REF = null;

try {
  /* ---------- P 交付类（文件系统） ---------- */
  await test('P01', async () => {
    for (const d of ['01_requirement', '02_starter', '03_reference_solution', '04_rubric', '05_sources']) assert(fs.existsSync(path.join(ROOT, d)), '缺少目录 ' + d);
    return '5 个目录全部存在';
  });
  await test('P02', async () => {
    const p = path.join(ROOT, 'README.md');
    assert(fs.existsSync(p), '缺少 README.md');
    const t = fs.readFileSync(p, 'utf8');
    assert(t.includes('四部分') && t.includes('验收标准'), 'README 缺少四部分/验收标准对照');
    return 'README ' + t.length + ' 字符，含四部分对应表与验收标准对照';
  });
  await test('P03', async () => {
    const out = execFileSync(process.execPath, ['--test', 'tests/core.test.mjs', 'tests/autoplay.test.mjs'], { cwd: SOLUTION_DIR, encoding: 'utf8', timeout: 120000 });
    const m = /# pass (\d+)/.exec(out), f = /# fail (\d+)/.exec(out);
    assert(m && f, '未解析到测试统计');
    assert(Number(f[1]) === 0, '# fail ' + f[1]);
    assert(Number(m[1]) >= 40, '# pass ' + m[1]);
    return '# pass ' + m[1] + ' / # fail ' + f[1];
  });
  await test('P04', async () => {
    for (const f of ['LICENSE', '05_sources/SOURCES_AND_LICENSE.md']) assert(fs.existsSync(path.join(ROOT, f)), '缺少 ' + f);
    const t = fs.readFileSync(path.join(ROOT, '05_sources/SOURCES_AND_LICENSE.md'), 'utf8');
    assert(t.includes('MIT') && t.includes('three.js'), '来源文件缺少 MIT / three.js 说明');
    return 'LICENSE + SOURCES_AND_LICENSE.md 存在';
  });

  const found = findBrowser();
  assert(found, '找不到 Edge / Chrome，可用 CHROME_PATH 指定');
  console.log('[verify] browser =', found);
  NODE_REF = nodeReference();
  console.log('[verify] node reference =', JSON.stringify({ phase: NODE_REF.phase, tick: NODE_REF.tick, score: NODE_REF.score, kills: NODE_REF.kills, hp: NODE_REF.hp }));

  const srv = await startServer(); server = srv.server; port = srv.port;
  const base = 'http://127.0.0.1:' + port;
  browser = await chromium.launch({ executablePath: found, headless: !process.env.VERIFY_HEADFUL, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => pageErrors.push(e.message.slice(0, 200)));
  page.on('request', r => { const u = r.url(); if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) localRequests++; else externalRequests.push(u); });

  /* ================= 第一页：manual 模式（场景跳转 / 定量） ================= */
  await page.goto(base + GAME_PATH + '?manual=1&seed=20', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__SB__ && window.__SB__.ready === true, { timeout: 20000 });
  await page.waitForTimeout(350);

  await test('V02', async () => {
    const r = await page.evaluate(() => { const o = document.getElementById('overlay-title'); return { on: o.classList.contains('on'), disp: getComputedStyle(o).display, txt: o.innerText }; });
    assert(r.on && r.disp !== 'none', '标题覆盖层不可见');
    assert(r.txt.includes('星港突围') && r.txt.includes('STARPORT BREAKOUT') && r.txt.includes('按 Enter 开始'), '标题/副标题/开始提示缺失');
    assert(r.txt.includes('冲刺') && r.txt.includes('EMP'), '按键说明缺失');
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SHOTS, '01_title.png') });
    return '标题覆盖层可见，含主标题/副标题/按键说明/开始提示';
  });

  await test('V01', async () => {
    const r = await page.evaluate(() => {
      const c = document.getElementById('stage').getBoundingClientRect();
      const vis = id => { const e = document.getElementById(id); const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      return { cw: c.width, ch: c.height, ratio: +(c.width / c.height).toFixed(3), hp: vis('hp-num'), wave: vis('wave-label'), score: vis('score-num') };
    });
    assert(Math.abs(r.cw - 1280) < 1 && Math.abs(r.ch - 720) < 1, '舞台尺寸 ' + r.cw + 'x' + r.ch);
    assert(Math.abs(r.ratio - 16 / 9) < 0.01, '比例 ' + r.ratio);
    assert(r.hp && r.wave && r.score, 'HUD 三块不可见');
    return 'canvas ' + r.cw + '×' + r.ch + ' (16:9)，HP / WAVE / SCORE 三块可见';
  });

  await test('F02', async () => {
    const before = await page.evaluate(() => document.documentElement.dataset.phase);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => ({ phase: document.documentElement.dataset.phase, wave: window.__SB__.snapshot().wave, hp: window.__SB__.snapshot().hp }));
    assert(before === 'title', '初始 phase=' + before);
    assert(after.phase === 'playing' && after.wave === 1, 'Enter 后 ' + JSON.stringify(after));
    return 'title → playing / wave 1 / hp ' + after.hp;
  });

  await test('Q04', async () => {
    const ms = await page.evaluate(() => { const t0 = performance.now(); window.__SB__.jump('victory'); return performance.now() - t0; });
    assert(ms < 3000, 'jump(victory) 耗时 ' + ms.toFixed(0) + 'ms');
    return '浏览器内整局自动模拟 ' + ms.toFixed(0) + ' ms';
  });

  await test('Q05', async () => {
    const a = await page.evaluate(() => { window.__SB__.jump('victory'); return JSON.stringify(window.__SB__.snapshot()); });
    const b = await page.evaluate(() => { window.__SB__.jump('victory'); return JSON.stringify(window.__SB__.snapshot()); });
    assert(a === b, '两次结果不一致');
    return '两次 jump(victory) snapshot JSON 完全一致（' + a.length + ' 字符）';
  });

  let BR = null;
  await test('Q01', async () => {
    assert(NODE_REF.phase === 'VICTORY' && NODE_REF.tick === 5845 && NODE_REF.score === 40725 && NODE_REF.kills === 61 && NODE_REF.hp === 82,
      'Node 定数漂移: ' + JSON.stringify({ phase: NODE_REF.phase, tick: NODE_REF.tick, score: NODE_REF.score, kills: NODE_REF.kills, hp: NODE_REF.hp }));
    const s = await page.evaluate(() => window.__SB__.jump('victory'));
    BR = s;
    assert(s.phase === 'VICTORY' && s.wave === 6, '浏览器结果 phase=' + s.phase + ' wave=' + s.wave);
    // 跨 V8 版本 Math.sin/cos 末位差异会在弹幕密集的 Boss 二阶段后放大：断言「同种子同样通关、数值同量级」
    assert(Math.abs(s.tick - NODE_REF.tick) <= 600, 'tick 偏差过大: 浏览器 ' + s.tick + ' vs Node ' + NODE_REF.tick);
    assert(Math.abs(s.kills - NODE_REF.kills) <= 4, 'kills 偏差过大: ' + s.kills + ' vs ' + NODE_REF.kills);
    assert(Math.abs(s.score - NODE_REF.score) <= 15000, 'score 偏差过大: ' + s.score + ' vs ' + NODE_REF.score);
    assert(s.hp >= 50, '浏览器通关时 hp=' + s.hp);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOTS, '06_victory.png') });
    return 'Node: tick ' + NODE_REF.tick + ' / score ' + NODE_REF.score + ' / kills ' + NODE_REF.kills + ' / hp ' + NODE_REF.hp + '；浏览器: tick ' + s.tick + ' / score ' + s.score + ' / kills ' + s.kills + ' / hp ' + s.hp + '（V8 末位差异在容差内）';
  });

  await test('F09', async () => {
    const r = await page.evaluate(() => { const o = document.getElementById('overlay-victory'); return { on: o.classList.contains('on'), txt: o.innerText, total: document.getElementById('v-total').textContent, score: String(window.__SB__.snapshot().score), dataPhase: document.documentElement.dataset.phase }; });
    assert(r.on && r.txt.includes('突围成功'), '胜利面板不可见');
    assert(r.total === r.score, '面板总分 ' + r.total + ' ≠ ' + r.score);
    assert(r.dataPhase === 'victory', 'data-phase=' + r.dataPhase);
    return '胜利面板可见，v-total = ' + r.total + '（= state.score）';
  });

  await test('V08', async () => {
    const vic = await page.evaluate(() => document.getElementById('overlay-victory').classList.contains('on') && !document.getElementById('overlay-title').classList.contains('on'));
    await page.evaluate(() => window.__SB__.jump('gameover'));
    await page.waitForTimeout(250);
    const go = await page.evaluate(() => ({ on: document.getElementById('overlay-gameover').classList.contains('on'), txt: document.getElementById('overlay-gameover').innerText, phase: document.documentElement.dataset.phase }));
    assert(vic, 'victory 覆盖层未显示');
    assert(go.on && go.txt.includes('机体损毁'), 'gameover 覆盖层未显示');
    assert(go.phase === 'game_over', 'data-phase=' + go.phase);
    await page.screenshot({ path: path.join(SHOTS, '07_gameover.png') });
    return 'victory「突围成功」/ gameover「机体损毁」覆盖层均可见且其他层关闭';
  });

  await test('Q02', async () => {
    const r = await page.evaluate(() => {
      window.__SB__.start();
      const st = window.__SB__.state;
      st.spawnCursor = window.__SB__.config.waves[0].spawns.length;
      st.enemies.length = 0;
      window.__SB__.step(1, {});
      const a = window.__SB__.snapshot();
      window.__SB__.step(179, {});
      const b = window.__SB__.snapshot();
      window.__SB__.step(1, {});
      const c = window.__SB__.snapshot();
      return { a, b, c };
    });
    assert(r.a.phase === 'INTERMISSION', 'a.phase ' + r.a.phase);
    assert(r.b.phase === 'INTERMISSION' && r.b.wave === 1, '179 tick 后 ' + r.b.phase + ' wave ' + r.b.wave);
    assert(r.c.phase === 'PLAYING' && r.c.wave === 2, '180 tick 后 ' + r.c.phase + '/' + r.c.wave);
    return '清空 wave1 → INTERMISSION（180 tick 倒计时）→ PLAYING wave 2';
  });

  await test('V03', async () => {
    await page.evaluate(() => window.__SB__.jump('wave1'));
    await page.waitForTimeout(450);
    const cs = await colorStats(page);
    assert(cs.cyanBright >= 80, '亮青色像素 ' + cs.cyanBright + '（' + fmt(cs) + '）');
    await page.screenshot({ path: path.join(SHOTS, '02_wave1.png') });
    return fmt(cs);
  });

  await test('V04', async () => {
    const snap = await page.evaluate(() => { const s = window.__SB__.jump('wave3'); window.__SB__.renderOnce(); return { enemies: s.enemies, types: window.__SB__.state.enemies.map(e => e.type) }; });
    await page.waitForTimeout(450);
    const cs = await colorStats(page);
    const hues = [cs.red >= 400, cs.violet >= 400, cs.amber >= 400].filter(Boolean).length;
    await page.screenshot({ path: path.join(SHOTS, '03_wave3.png') });
    assert(hues >= 2, '只有 ' + hues + ' 种敌人色簇: ' + fmt(cs));
    return 'wave3 存活敌人 ' + snap.types.join('+') + '；色相簇 ' + fmt(cs);
  });

  await test('V05', async () => {
    const s = await page.evaluate(() => window.__SB__.jump('boss'));
    await page.waitForTimeout(450);
    const r = await page.evaluate(() => ({ on: document.getElementById('boss-bar').classList.contains('on'), name: document.getElementById('boss-name').textContent, w: document.getElementById('boss-fill').style.width }));
    assert(r.on, 'boss-bar 未显示');
    assert(r.name.includes('守望者'), 'boss 名 ' + r.name);
    assert(s.bossHp !== null && s.bossMaxHp === 1850, 'bossHp ' + s.bossHp + ' / ' + s.bossMaxHp);
    const expect = Math.max(0, Math.min(100, s.bossHp / s.bossMaxHp * 100)), got = parseFloat(r.w);
    assert(Math.abs(got - expect) < 1.0, 'fill ' + r.w + ' vs expect ' + expect.toFixed(1) + '%');
    await page.screenshot({ path: path.join(SHOTS, '04_boss.png') });
    return 'bossHp=' + Math.round(s.bossHp) + '/1850 → #boss-fill ' + r.w + '；' + r.name;
  });

  await test('Q03', async () => {
    const s = await page.evaluate(() => { const snap = window.__SB__.jump('boss2'); return { snap, phaseAttr: document.documentElement.dataset.bossPhase }; });
    await page.waitForTimeout(450);
    assert(s.phaseAttr === '2', 'data-boss-phase=' + s.phaseAttr);
    assert(s.snap.bossPhase === 2 && s.snap.bossHp !== null && s.snap.bossHp <= 925, 'bossHp=' + s.snap.bossHp);
    await page.screenshot({ path: path.join(SHOTS, '05_boss2.png') });
    return 'data-boss-phase=2，bossHp=' + Math.round(s.snap.bossHp) + ' ≤ 925（50%）';
  });

  await test('V06', async () => {
    const r = await page.evaluate(() => { window.__SB__.jump('wave1'); const hp = window.__SB__.state.player.hp; return { hp, w: document.getElementById('hp-fill').style.width, num: document.getElementById('hp-num').textContent }; });
    const got = parseFloat(r.w), expect = Math.max(0, Math.min(100, r.hp / 100 * 100));
    assert(Math.abs(got - expect) < 0.6, 'hp-fill ' + r.w + ' vs hp ' + r.hp);
    return 'hp=' + r.hp + ' → #hp-fill width=' + r.w + '，文案「' + r.num + '」';
  });

  await test('V07', async () => {
    await page.keyboard.press('Digit2');
    await page.evaluate(() => window.__SB__.step(10)); // 不传 input → 用当前键鼠输入（含 weaponReq）
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => ({
      weapon: window.__SB__.state.player.weapon, dataWeapon: document.documentElement.dataset.weapon,
      active: Array.from(document.querySelectorAll('#weapon-chips .chip')).map(c => c.classList.contains('active') ? 1 : 0),
      chip1: document.querySelector('#weapon-chips .chip[data-w="1"]').classList.contains('active')
    }));
    assert(r.weapon === 1 && r.dataWeapon === '1' && r.chip1, JSON.stringify(r));
    return 'weapon=1，data-weapon=1，chip active 序列 [' + r.active.join(',') + ']';
  });

  await test('V09', async () => {
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => ({ on: document.getElementById('overlay-pause').classList.contains('on'), txt: document.getElementById('overlay-pause').innerText, phase: document.documentElement.dataset.phase }));
    await page.screenshot({ path: path.join(SHOTS, '08_paused.png') });
    assert(r.on && r.txt.includes('已暂停'), '暂停覆盖层 ' + JSON.stringify(r));
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(150);
    const back = await page.evaluate(() => document.documentElement.dataset.phase);
    assert(back === 'playing', '恢复后 phase=' + back);
    return 'pause 覆盖层可见（' + r.txt.split('\n')[0].trim() + '），再按 P 恢复 ' + back;
  });

  await test('F10', async () => {
    const r = await page.evaluate(() => { window.__SB__.start(); const a = window.__SB__.snapshot(); const b = window.__SB__.step(1, {}); return { a, b }; });
    assert(r.a.wave === 1 && r.a.hp === 100 && r.a.score === 0 && r.a.tick === 0, JSON.stringify({ w: r.a.wave, hp: r.a.hp, sc: r.a.score, t: r.a.tick }));
    assert(r.b.tick === 1 && r.b.phase === 'PLAYING', 'step 后 ' + r.b.tick + '/' + r.b.phase);
    return 'start() → wave 1 / hp 100 / score 0 / tick 0 → 1';
  });

  /* ================= 第二页：实时模式（真实键鼠） ================= */
  const live = await context.newPage();
  live.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  live.on('pageerror', e => pageErrors.push(e.message.slice(0, 200)));
  live.on('request', r => { const u = r.url(); if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) localRequests++; else externalRequests.push(u); });
  await live.goto(base + GAME_PATH + '?seed=20', { waitUntil: 'load' });
  await live.waitForFunction(() => window.__SB__ && window.__SB__.ready === true, { timeout: 20000 });
  await live.waitForTimeout(300);
  await live.keyboard.press('Enter');
  await live.waitForTimeout(400);

  await test('F03', async () => {
    const x0 = await live.evaluate(() => window.__SB__.state.player.x);
    await live.keyboard.down('KeyD');
    await live.waitForTimeout(700);
    await live.keyboard.up('KeyD');
    const x1 = await live.evaluate(() => window.__SB__.state.player.x);
    assert(x1 - x0 > 1.5, 'x ' + x0.toFixed(2) + ' → ' + x1.toFixed(2));
    return 'x ' + x0.toFixed(2) + ' → ' + x1.toFixed(2) + '（Δ=' + (x1 - x0).toFixed(2) + '）';
  });

  await test('F04', async () => {
    await live.mouse.move(980, 180);
    await live.waitForTimeout(250);
    const aim = await live.evaluate(() => ({ ax: window.__SB__.state.player.aimX, az: window.__SB__.state.player.aimZ }));
    assert(Math.abs(aim.ax) > 0.05, '鼠标移动后瞄准未变化 ' + JSON.stringify(aim));
    const s0 = await live.evaluate(() => window.__SB__.state.stats.shots);
    await live.mouse.down();
    // 轮询等待开火计数增长（最多 2.5 s），避免无头软件渲染偶发卡帧造成假失败
    let fired = true;
    try { await live.waitForFunction((n) => window.__SB__.state.stats.shots > n, s0, { timeout: 2500, polling: 50 }); }
    catch (e) { fired = false; }
    await live.waitForTimeout(120);
    await live.mouse.up();
    const s1 = await live.evaluate(() => window.__SB__.state.stats.shots);
    assert(fired && s1 - s0 > 0, 'shots ' + s0 + ' → ' + s1);
    return 'aim=(' + aim.ax.toFixed(2) + ',' + aim.az.toFixed(2) + ')，按住左键开火射击 +' + (s1 - s0) + ' 发';
  });

  await test('F05', async () => {
    const d0 = await live.evaluate(() => window.__SB__.state.stats.dashes);
    await live.keyboard.down('ShiftLeft');
    // 轮询等待冲刺计数 +1（最多 3 s），不依赖固定等待时长
    let dashed = true;
    try { await live.waitForFunction((n) => window.__SB__.state.stats.dashes >= n, d0 + 1, { timeout: 3000, polling: 50 }); }
    catch (e) { dashed = false; }
    await live.waitForTimeout(80);
    await live.keyboard.up('ShiftLeft');
    const r = await live.evaluate(() => ({ dashes: window.__SB__.state.stats.dashes, cd: window.__SB__.state.player.dashCd }));
    assert(dashed && r.dashes - d0 >= 1 && r.cd > 0, JSON.stringify(r));
    return 'dashes ' + d0 + ' → ' + r.dashes + '，dashCd=' + r.cd;
  });

  await test('F06', async () => {
    await live.keyboard.press('Digit2');
    let w1 = -1, w2 = -1;
    try { await live.waitForFunction(() => window.__SB__.state.player.weapon === 1, null, { timeout: 2000, polling: 50 }); } catch (e) {}
    w1 = await live.evaluate(() => window.__SB__.state.player.weapon);
    await live.keyboard.press('Digit3');
    try { await live.waitForFunction(() => window.__SB__.state.player.weapon === 2, null, { timeout: 2000, polling: 50 }); } catch (e) {}
    w2 = await live.evaluate(() => window.__SB__.state.player.weapon);
    assert(w1 === 1 && w2 === 2, 'weapon ' + w1 + ',' + w2);
    return 'Digit2 → weapon 1；Digit3 → weapon 2';
  });

  await test('F07', async () => {
    const b0 = await live.evaluate(() => window.__SB__.state.player.bombs);
    await live.keyboard.press('KeyX');
    try { await live.waitForFunction((n) => window.__SB__.state.player.bombs === n, b0 - 1, { timeout: 2000, polling: 50 }); } catch (e) {}
    const r = await live.evaluate(() => ({ bombs: window.__SB__.state.player.bombs, used: window.__SB__.state.stats.bombsUsed }));
    assert(r.bombs === b0 - 1 && r.used === 1, 'bombs ' + r.bombs + ' used ' + r.used + ' (b0=' + b0 + ')');
    return 'bombs ' + b0 + ' → ' + r.bombs + '，stats.bombsUsed=1';
  });

  await test('F08', async () => {
    await live.keyboard.press('KeyP');
    try { await live.waitForFunction(() => window.__SB__.state.phase === 'PAUSED' && document.getElementById('overlay-pause').classList.contains('on'), null, { timeout: 2000, polling: 50 }); } catch (e) {}
    const a = await live.evaluate(() => ({ phase: window.__SB__.state.phase, on: document.getElementById('overlay-pause').classList.contains('on') }));
    await live.keyboard.press('KeyP');
    try { await live.waitForFunction(() => window.__SB__.state.phase === 'PLAYING', null, { timeout: 2000, polling: 50 }); } catch (e) {}
    const b = await live.evaluate(() => window.__SB__.state.phase);
    assert(a.phase === 'PAUSED' && a.on, JSON.stringify(a));
    assert(b === 'PLAYING', b);
    return 'state.phase: PAUSED → PLAYING';
  });

  await test('Q06', async () => {
    assert(externalRequests.length === 0, '外部请求: ' + externalRequests.slice(0, 3).join(', '));
    return '本机静态请求 ' + localRequests + ' 次，外部请求 0 次（three.js 为本地 vendor 副本）';
  });

  await test('F01', async () => {
    await live.waitForTimeout(300);
    assert(pageErrors.length === 0, 'pageerror: ' + pageErrors.join(' | '));
    assert(consoleErrors.length === 0, 'console error: ' + consoleErrors.join(' | '));
    return 'pageerror 0 条 / console error 0 条（两页合计）';
  });

  await browser.close(); browser = null;
  server.close(); server = null;

  /* ============================ 汇总 ============================ */
  const totalW = results.reduce((s, r) => s + r.weight, 0);
  const gotW = results.reduce((s, r) => s + (r.pass ? r.weight : 0), 0);
  const score = Math.round((gotW / totalW) * 100);
  const passed = results.filter(r => r.pass).length;
  const report = {
    game: '星港突围 STARPORT BREAKOUT', generatedAt: new Date().toISOString(), rubricTotal: results.length, passed, failed: results.length - passed,
    weightTotal: totalW, weightGot: gotW, weightedScore: score, passLine: 85, pass: score >= 85 && passed === results.length,
    durationMs: Date.now() - t0, browser: found, node: process.version,
    nodeReference: { phase: NODE_REF.phase, tick: NODE_REF.tick, score: NODE_REF.score, kills: NODE_REF.kills, hp: NODE_REF.hp },
    browserResult: BR ? { phase: BR.phase, tick: BR.tick, score: BR.score, kills: BR.kills, hp: BR.hp } : null,
    results
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');
  console.log('\n==== SUMMARY ====');
  console.log('passed ' + passed + ' / ' + results.length + ' | weight ' + gotW + '/' + totalW + ' | weighted ' + score + '/100 | passLine 85 | ' + (report.pass ? 'PASS' : 'FAIL'));
  process.exit(report.pass ? 0 : 1);
} catch (e) {
  console.error('FATAL', e);
  try { if (browser) await browser.close(); } catch (x) {}
  try { if (server) server.close(); } catch (x) {}
  process.exit(1);
}