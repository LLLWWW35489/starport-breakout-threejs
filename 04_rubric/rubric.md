# 04 · 验收评分表（Rubric）· 《星港突围 STARPORT BREAKOUT》

- 版本：v1.0.0（与 `01_requirement/requirement.md`、`03_reference_solution/` 同版本）
- 结构：**29 条**验收标准，分四类 —— **V** 视觉 9 条（32 分）、**F** 功能 10 条（35 分）、**Q** 定量 6 条（18 分）、**P** 交付 4 条（15 分），**权重合计 100**。
- 星标（★）四条为「一票否决级关键项」：V04、F01、Q01、P03。
- 评分：`加权分 = Σ(通过条目权重)`；**通过线 85 分**，且参考脚本 `verify.mjs` 要求 29/29 全过（参考实现实测 **100 / 100**，结果在 `03_reference_solution/verify/verify-report.json`）。
- 机器可读版：`rubric.json`（字段：`id / cat / weight / star / name / requirement / threshold / how`）。

---

## 1. V · 视觉与呈现（9 条，32 分）

| id | 权重 | 验收标准 | 对应需求 | 达标条件（阈值） | 怎么验 |
| --- | --- | --- | --- | --- | --- |
| V01 | 4 | 16:9 舞台 1280×720：画布铺满，HUD 三块（HP / WAVE / SCORE）可见 | FR-13 / NFR-05 | 视口 1280×720 下 `#stage` 包围盒 = 1280×720（±1 px，比例 16:9 ±0.01）；`#hp-num`、`#wave-label`、`#score-num` 均可见 | `verify.mjs` V01（`getBoundingClientRect` + `getComputedStyle`） |
| V02 | 4 | 标题画面：主标题、副标题、按键说明、「按 Enter 开始」 | FR-01 | `#overlay-title.on` 可见，文本含「星港突围」「STARPORT BREAKOUT」「按 Enter 开始」，且说明含「冲刺」「EMP」 | `verify.mjs` V02 + `screenshots/01_title.png` |
| V03 | 3 | 战斗画面可见玩家机体 | FR-13 / NFR-05 | `?scene=wave1` 截图色相直方图中「亮青色」(hue 165–210°, s>0.25, v>0.72) 像素 ≥ 80（排除暗青网格线后仍为机体本身） | `verify.mjs` V03 + `screenshots/02_wave1.png` |
| V04 ★ | 4 | wave3 画面同时出现 ≥ 2 种敌人色簇 | FR-07 / NFR-05 | `?scene=wave3` 截图中 红(330–360°/0–12°) / 琥珀(12–60°) / 紫(245–330°) 三族中有 **≥ 2 族** 像素 ≥ 400；且场上存活敌人含 ≥ 2 种类型 | `verify.mjs` V04 + `screenshots/03_wave3.png` |
| V05 | 4 | Boss 战：出现「守望者 WARDEN」血条且宽度正确 | FR-07 / FR-13 | `?scene=boss`：`#boss-bar.on`；`#boss-name` 含「守望者」；`bossMaxHp === 1850`；`#boss-fill.style.width` 与 `bossHp/1850×100%` 误差 < 1.0 个百分点 | `verify.mjs` V05 + `screenshots/04_boss.png` |
| V06 | 3 | HUD HP 条宽度与 hp 一致 | FR-13 | `#hp-fill.style.width` 与 `hp/100×100%` 误差 < 0.6 个百分点；`#hp-num` 文案为「当前 / 100」 | `verify.mjs` V06（`?scene=wave1` 后读取） |
| V07 | 4 | 武器切换后 chip 高亮且与 state 同步 | FR-05 / FR-13 | 按 `2` 并步进 10 tick 后：`state.player.weapon === 1`、`data-weapon === "1"`、`#weapon-chips .chip[data-w="1"]` 带 `active` 类 | `verify.mjs` V07（`?manual=1` 页真实按键） |
| V08 | 3 | 胜利 / 失败覆盖层在对应 phase 显示，文案正确 | FR-11 / FR-12 | `jump('victory')` → `#overlay-victory.on` 且含「突围成功」，`#overlay-title` 关闭；`jump('gameover')` → `#overlay-gameover.on` 含「机体损毁」，`data-phase="game_over"` | `verify.mjs` V08 + `screenshots/06_victory.png`、`07_gameover.png` |
| V09 | 3 | 暂停覆盖层 | FR-14 | 按 `P` → `#overlay-pause.on` 且文本含「已暂停」，`data-phase="paused"`；再按 `P` 恢复 `playing` | `verify.mjs` V09 + `screenshots/08_paused.png` |

## 2. F · 功能与交互（10 条，35 分）

| id | 权重 | 验收标准 | 对应需求 | 达标条件（阈值） | 怎么验 |
| --- | --- | --- | --- | --- | --- |
| F01 ★ | 4 | 运行期零错误、零外链 | NFR-02 / AC-02 | 两个页面全程 `pageerror` 0 条、`console.error` 0 条；所有网络请求均为 `127.0.0.1:<本机端口>`（或 `data:`/`blob:`） | `verify.mjs` F01 + Q06 |
| F02 | 4 | 初始 TITLE；按 Enter 进入 PLAYING（wave 1） | FR-01 | 加载后 `data-phase="title"`；真实按 `Enter` 后 `data-phase="playing"`、`snapshot().wave === 1` | `verify.mjs` F02 |
| F03 | 4 | 真实键盘 KeyD 按住 0.7 s → 玩家 x 显著增大 | FR-02 | 实时模式（无 `manual`）按住 `KeyD` 700 ms：`player.x` 增量 > 1.5 世界单位（理论 ≈ 5.25，考虑帧率取宽松阈值） | `verify.mjs` F03（实时页） |
| F04 | 4 | 鼠标移动改变瞄准；按住左键开火 | FR-03 | `mouse.move(980,180)` 后 250 ms：`|player.aimX| > 0.05`；按住左键 500 ms：`stats.shots` 增加 > 0 | `verify.mjs` F04（实时页） |
| F05 | 3 | 按 Shift 触发冲刺 | FR-04 | 按 `ShiftLeft` 后 300 ms：`stats.dashes` +≥1 且 `player.dashCd > 0` | `verify.mjs` F05（实时页） |
| F06 | 3 | 按 2 / 3 切换武器 | FR-05 | 按 `Digit2` 350 ms 后 `weapon === 1`；按 `Digit3` 后 `weapon === 2` | `verify.mjs` F06（实时页） |
| F07 | 3 | 按 X 使用 EMP（一次按键只消耗一颗） | FR-06 | 按 `KeyX` 一次后 350 ms：`bombs` 恰好 −1，`stats.bombsUsed === 1` | `verify.mjs` F07（实时页） |
| F08 | 3 | 按 P 暂停 / 再按 P 恢复 | FR-14 | 第一次 `P`：`state.phase === "PAUSED"` 且 `#overlay-pause.on`；第二次 `P`：`state.phase === "PLAYING"` | `verify.mjs` F08（实时页） |
| F09 | 4 | 胜利面板数据正确 | FR-12 | `jump('victory')` 后 `#overlay-victory.on`、含「突围成功」、`#v-total.textContent === String(state.score)`、`data-phase="victory"` | `verify.mjs` F09 |
| F10 | 3 | 重开 | FR-14 | `__SB__.start()` 后 `wave=1 / hp=100 / score=0 / tick=0 / phase=PLAYING`；再 `step(1)` → `tick=1` | `verify.mjs` F10 |

## 3. Q · 定量与确定性（6 条，18 分）

| id | 权重 | 验收标准 | 对应需求 | 达标条件（阈值） | 怎么验 |
| --- | --- | --- | --- | --- | --- |
| Q01 ★ | 4 | 默认种子 20 自动通关定数与双运行时一致性 | FR-18 / FR-10 / C-01 | **Node 22 定数**（`tests/autoplay.test.mjs` 精确断言）：`VICTORY`、tick **5845**、score **40725**、kills **61**、hp **82**、hpBonus 820、timeBonus 1355、bombsUsed 3、dashes 13、pickups 10、killsByType `{drone:35, spitter:10, charger:15, warden:1}`、shotsByWeapon `[253, 0, 44]`。**浏览器**（Edge/Chromium）同种子：VICTORY、wave 6，且 `|tick−5845| ≤ 600`、`|kills−61| ≤ 4`、`|score−40725| ≤ 15000`、hp ≥ 50（跨 V8 三角末位差异，见 README §5） | `verify.mjs` Q01（Node 子进程 + 浏览器各跑一遍）+ `tests/autoplay.test.mjs` |
| Q02 | 3 | 清波 → INTERMISSION（180 tick）→ 下一波 | FR-08 | 把 wave1 的 `spawnCursor` 推到底并清空敌人后 `step(1)` → `phase="INTERMISSION"`；再 `step(179)` 仍 `INTERMISSION`、`wave=1`；再 `step(1)` → `PLAYING`、`wave=2` | `verify.mjs` Q02 + core 单测「波次」 |
| Q03 | 3 | Boss 二阶段 | FR-07 | `jump('boss2')` 后 `data-boss-phase === "2"`、`snapshot().bossPhase === 2`、`bossHp ≤ 925`（≤ 50% × 1850） | `verify.mjs` Q03 + `screenshots/05_boss2.png` |
| Q04 | 3 | 性能：整局自动模拟足够快 | NFR-04 | 浏览器内 `jump('victory')`（含 5845 tick 模拟 + 状态同步）耗时 < 3000 ms（实测 ≈ 113 ms） | `verify.mjs` Q04（`performance.now()`） |
| Q05 | 3 | 确定性：同种子两次结果 JSON 完全一致 | NFR-01 | 连续两次 `jump('victory')` 的 `JSON.stringify(snapshot)` 字符串严格相等 | `verify.mjs` Q05 |
| Q06 | 2 | 资源零外链 | NFR-02 | 两页累计外部请求数 === 0（three.js 必须是本地 `vendor/` 副本） | `verify.mjs` Q06 |

## 4. P · 交付物完整性（4 条，15 分）

| id | 权重 | 验收标准 | 对应需求 | 达标条件（阈值） | 怎么验 |
| --- | --- | --- | --- | --- | --- |
| P01 | 4 | 五部分目录齐全 | AC-01 | 存在 `01_requirement/`、`02_starter/`、`03_reference_solution/`、`04_rubric/`、`05_sources/` | `verify.mjs` P01 |
| P02 | 4 | 根 README 含四部分对应表与验收标准对照 | AC-01 / AC-04 | `README.md` 存在，文本含「四部分」与「验收标准」两个关键字段落 | `verify.mjs` P02 |
| P03 ★ | 4 | 单元测试全部通过 | AC-03 / FR-17 | `node --test tests/core.test.mjs tests/autoplay.test.mjs`：`# fail 0` 且 `# pass ≥ 40`；同时 `node tools/sync-config.mjs --check` 通过 | `verify.mjs` P03（子进程执行 `node --test`）+ §1 命令② |
| P04 | 3 | 来源与授权文件 | AC-05 | 存在 `LICENSE`、`05_sources/SOURCES_AND_LICENSE.md`；后者含「MIT」与「three.js」说明 | `verify.mjs` P04 |

---

## 5. 评分规则

```
加权分 = Σ_{i: 通过} weight_i        （满分 100）
通过条件 = 加权分 ≥ 85  且  四条星标项（V04, F01, Q01, P03）全部通过
参考脚本 verify.mjs 的更严判定 = 加权分 ≥ 85 且 29/29 全过（参考实现实测 100）
```

- 部分通过时：把 `verify-report.json` 中未通过条目的 `id` 与 `detail` 原样贴入试玩报告，即可得到可复现的扣分依据。
- 人工判定项（不在 `verify.mjs` 内，计入 §6 试玩反馈）：音效是否可听（FR-15）、手感与可读性主观评价、解题者起始工程的「TODO 完成度」。

## 6. 对应需求编号索引（rubric → requirement）

| rubric | 需求 | rubric | 需求 | rubric | 需求 |
| --- | --- | --- | --- | --- | --- |
| V01 | FR-13、NFR-05 | V02 | FR-01 | V03 | FR-13、NFR-05 |
| V04 | FR-07、NFR-05 | V05 | FR-07、FR-13 | V06 | FR-13 |
| V07 | FR-05、FR-13 | V08 | FR-11、FR-12 | V09 | FR-14 |
| F01 | NFR-02、AC-02 | F02 | FR-01 | F03 | FR-02 |
| F04 | FR-03 | F05 | FR-04 | F06 | FR-05 |
| F07 | FR-06 | F08 | FR-14 | F09 | FR-12 |
| F10 | FR-14 | Q01 | FR-18、FR-10、C-01 | Q02 | FR-08 |
| Q03 | FR-07 | Q04 | NFR-04 | Q05 | NFR-01 |
| Q06 | NFR-02 | P01 | AC-01 | P02 | AC-01、AC-04 |
| P03 | AC-03、FR-17 | P04 | AC-05 | | |

## 7. 怎么跑

```bash
cd 03_reference_solution/verify
npm install          # 只装 playwright-core
node verify.mjs      # 逐条打印 ✓/✗，写 verify-report.json 与 screenshots/*.png；退出码 0 = 全过
```

可选：`CHROME_PATH=...` 指定浏览器；`VERIFY_HEADFUL=1` 有头观察。

## 8. 参考实现的实测结果（2026-12-28）

- `node --test "tests/*.test.mjs"` → `# tests 40 / # pass 40 / # fail 0`
- `node verify.mjs` → `passed 29 / 29 | weight 100/100 | weighted 100/100 | passLine 85 | PASS`
- 逐条 `detail` 见 `03_reference_solution/verify/verify-report.json`。