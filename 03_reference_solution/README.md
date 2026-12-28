# 03 · 参考成品（Reference Solution）· 《星港突围 STARPORT BREAKOUT》

可直接游玩的 Three.js 俯视角射击游戏：**6 波 47 架敌机 + 双阶段 Boss「守望者 WARDEN」**，三武器、冲刺、EMP、拾取与连击计分，60 Hz 确定性规则核心，零构建、零外链。

## 快速开始

```bash
cd 03_reference_solution
python -m http.server 8080
# http://127.0.0.1:8080/             正常游玩（Enter 开始，WASD + 鼠标）
# http://127.0.0.1:8080/?autoplay=1  机器人整局自动通关
# http://127.0.0.1:8080/?scene=boss2 直接看 Boss 二阶段（还有 title / wave1…wave6 / intermission / boss / victory / gameover）
# http://127.0.0.1:8080/?manual=1    关闭自动步进，配合 window.__SB__.step()/stepBot() 做自动化
```

## 文件

| 文件 | 作用 | 大小 |
| --- | --- | --- |
| `index.html` | HUD（HP / 波次 / 分数 / Boss 血条 / 武器 chips / EMP / 冲刺）+ 4 个覆盖层 + CSS | 9.8 KB |
| `src/core.js` | 规则核心（纯函数，零 DOM / THREE）：状态机、移动、开火、三武器、冲刺、EMP、四类敌人 AI、Boss 双阶段、6 波、拾取、计分连击、胜负结算、事件 | 22.9 KB |
| `src/autoplay.js` | 确定性试玩机器人 `botInput(st)` / `runAutoplay(st)` | 6.3 KB |
| `src/render.js` | Three.js 场景（只读 state）：竞技场、玩家、敌人池、InstancedMesh 弹幕、拾取物、特效环池、镜头震动 | 13.7 KB |
| `src/audio.js` | WebAudio 合成音效（无音频文件） | 3.3 KB |
| `src/main.js` | 输入、定步长主循环、HUD 同步、场景跳转、`window.__SB__` 测试接口 | 13.3 KB |
| `src/config.js` | 由 `02_starter/data/level-config.json` 自动生成（勿手改） | 9.5 KB |
| `vendor/three.module.min.js` | three.js r160（MIT，本地副本） | 655 KB |
| `tests/core.test.mjs` | 规则单测 34 项 | 20.7 KB |
| `tests/autoplay.test.mjs` | 整局自动通关 / 确定性 / 难度证据 6 项 | 4.0 KB |
| `tools/sync-config.mjs` | `level-config.json → src/config.js`（`--check` 校验） | 2.1 KB |
| `tools/playtest-sweep.mjs` | 22 种子 × 3 档机器人难度扫描 | 2.7 KB |
| `verify/verify.mjs` | 无头浏览器自动验收（29 条 rubric → `verify-report.json` + `screenshots/*.png`） | 32 KB |

## 三条验证命令

```bash
node --test "tests/*.test.mjs"                       # 期望：# tests 40 / # pass 40 / # fail 0
node tools/playtest-sweep.mjs                        # 期望：main 16/22 · weak 10/22 · stand 0/22
cd verify && npm install && node verify.mjs          # 期望：passed 29 / 29 | weighted 100/100 | PASS
```

## 关键数字（默认种子 20，Node v22.23.2）

`VICTORY` · tick **5845**（97.4 s）· score **40725**（击杀 34800 + 清波 3750 + 残机 820 + 时间 1355）· kills **61** · hp **82** · 承伤 78 · 冲刺 13 次 · EMP 3 颗 · 拾取 10 次 · 武器开火 脉冲 253 / 散弹 0 / 轨道炮 44。

> 浏览器（Edge + SwiftShader）同种子：`VICTORY`，tick 5505 / score 53045 / kills 63 / hp 100 —— Boss 二阶段（tick 3969）之后因跨 V8 三角末位差异分叉，前 5 波及转阶段前逐 tick 一致（详见根 README §5）。

## 截图（`verify/screenshots/`）

| 文件 | 内容 |
| --- | --- |
| `01_title.png` | 标题画面：主标题 + 按键说明 + 「按 Enter 开始」 |
| `02_wave1.png` | 第 1 波「侦察队」战斗中 |
| `03_wave3.png` | 第 3 波「冲锋队」：红无人机 + 紫冲锋者同屏 |
| `04_boss.png` | Boss 一阶段：环形弹幕 + 血条 |
| `05_boss2.png` | Boss 二阶段：螺旋四臂 + 召唤冲锋者 + 橙色环 |
| `06_victory.png` | 胜利面板（四项得分明细 = 总分） |
| `07_gameover.png` | 失败面板「机体损毁」 |
| `08_paused.png` | 暂停覆盖层「已暂停」 |

## 模块结构

```
index.html ──► src/main.js ──┬─► src/core.js      （纯规则，60 Hz step；events 每 tick 清空）
                             ├─► src/autoplay.js  （botInput(state) → input；供 ?autoplay=1 与单测）
                             ├─► src/render.js    （createStage(canvas) → {renderer,scene,camera,sync,handleEvents,resize,clearEffects}）
                             ├─► src/audio.js     （createAudio() → {unlock,setMuted,isMuted,handleEvents}）
                             └─► src/config.js    （CONFIG，由 level-config.json 生成）
```

数据流：`input（键鼠 / 机器人） → step(state, input) → state.events → stage.handleEvents / audio.handleEvents → stage.sync(state) → updateHUD() → renderer.render()`。
渲染层绝不修改 `state`；`handleEvents` 必须在 `step` 之后立刻调用（`events` 在每个 `step` 开头被清空）。