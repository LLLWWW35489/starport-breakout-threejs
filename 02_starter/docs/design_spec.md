# 设计规范（Design Spec）· 起始工程配套

> 给解题者的「接口契约」：照此实现，`04_rubric/rubric.md` 的 29 条验收（尤其 `verify.mjs` 的 DOM id / dataset / `__SB__` 约定）即可直接通过。
> 你可以重写内部实现，但**不要改动以下对外契约**（id、dataset 名、`__SB__` 方法名、`config` 数值）。

---

## 1. 页面与布局

- 视口 1280×720 下 `#stage` 必须恰好铺满 1280×720（16:9）。推荐：`#app { position:relative; width:min(100vw,177.78vh); height:min(100vh,56.25vw) }`，`#stage { position:absolute; inset:0; width:100%; height:100% }`，`#hud { position:absolute; inset:0; pointer-events:none }`。
- 页面根元素：`<html lang="zh-CN" data-phase="title" data-wave="0" …>`（见 §3）。
- 字体：系统栈 `"Segoe UI","Microsoft YaHei","PingFang SC","Hiragino Sans GB",sans-serif`；数字用 `font-variant-numeric: tabular-nums`。
- 背景 `#05080f`；面板 `rgba(8,18,30,.72)` + 1px 边框 `#1b4a63` + 圆角 10px。

## 2. HUD DOM 契约（id 必须一致）

| 区域 | 元素 | 说明 |
| --- | --- | --- |
| 左上 | `#hp-fill`（条内填充）+ `#hp-num` | 宽度 = `hp/maxHp*100%`；文案 `88 / 100`（向上取整） |
| 顶部中 | `#wave-label` + `#wave-sub` | `WAVE 3 / 6 · 冲锋队`；副标题：剩余敌机 / 波间倒计时 / 「击破守望者即可突围」 |
| 右上 | `#score-num` + `#combo-label` | 分数；`连击 ×3 · 2.4s`（无连击时空字符串） |
| Boss | `#boss-bar`（`.on` 显示）+ `#boss-name` + `#boss-fill` | 名称 `守望者 WARDEN · 阶段 1/2`；宽度 = `bossHp/bossMaxHp*100%` |
| 左下 | `#weapon-chips` 内 3 个 `.chip[data-w="0|1|2"]`、`#bomb-label`、`#dash-label` | 当前武器 `.chip.active`；`EMP ×2`；`冲刺 READY` / `冲刺 0.8s` |
| 右下 | `#fps` | `60 FPS` |
| 覆盖层 | `#overlay-title`、`#overlay-pause`、`#overlay-victory`、`#overlay-gameover` | 各自带 `.on` 类时可见（`display:flex`，否则 `display:none`） |
| 标题 | 文本含「星港突围」「STARPORT BREAKOUT」「按 Enter 开始」，按键说明含「冲刺」「EMP」；按钮 `#btn-start` | — |
| 暂停 | 文本含「已暂停」 | — |
| 胜利 | 文本含「突围成功」；`#v-kill`（击杀分）`#v-wave`（清波奖励）`#v-hp`（残机）`#v-time`（时间）`#v-total`（总分 = `state.score`）`#v-meta`；按钮 `#btn-again` | — |
| 失败 | 文本含「机体损毁」；`#g-wave` `#g-score` `#g-kills`；按钮 `#btn-retry` | — |

## 3. `<html>` dataset 同步（每帧 `updateHUD()` 写入）

`data-phase`（小写：title / playing / intermission / paused / victory / game_over）、`data-wave`、`data-hp`、`data-score`、`data-kills`、`data-combo`、`data-weapon`、`data-enemies`、`data-ebullets`、`data-pickups`、`data-boss`（`1`/`0`）、`data-boss-hp`（整数或空串）、`data-boss-phase`（`1`/`2` 或空串）、`data-tick`、`data-bombs`、`data-phase-label`（原样 phase）。

## 4. `window.__SB__` 测试接口

| 成员 | 说明 |
| --- | --- |
| `config` | `CONFIG` 对象 |
| `state`（getter） | 当前状态对象（`jump/start` 后要返回新的 state） |
| `snapshot()` | 摘要（字段见 `core.js` 的 TODO-06） |
| `step(n=1, input?)` | 推进 n tick；`input` 省略时用当前键鼠状态；结束后 `stage.sync + updateHUD` |
| `stepBot(n=1)` | 用 `autoplay.js` 的 `botInput(state)` 推进 n tick |
| `jump(name)` | 重置为 `createGame(seed)` 后跳到 `title / wave1…wave6 / intermission / boss / boss2 / victory / gameover`；结束后清特效、`stage.sync + updateHUD` |
| `start()` | 重开一局（`createGame(seed)` + `beginRun`） |
| `setAutoplay(v)` / `autoplay` | 机器人接管开关 |
| `ready` | 初始化完成后置 `true`（`verify.mjs` 会等待它） |

**场景跳转定义**（跳转时用机器人策略推进到条件成立即停）：

- `victory`：`advanceUntil(() => state.phase === 'VICTORY')`
- `gameover`：用「站桩开火」策略推进到 `GAME_OVER`
- `waveN`：`PLAYING && wave === N && waveTick >= 130 && enemies.length >= 1`
- `intermission`：`phase === 'INTERMISSION'`
- `boss`：存在 `warden` 且 `waveTick >= 260`；`boss2`：存在 `phase === 2` 的 warden（再跑 120 tick 让弹幕铺开）

**URL 参数**：`seed`、`manual=1`（关闭 rAF 自动步进）、`autoplay=1`、`scene=<name>`。

## 5. 视觉规范（Three.js 场景清单）

| 对象 | 颜色 / 几何 |
| --- | --- |
| 背景 & 雾 | `#05080f`；`Fog(0x05080f, 34, 68)` |
| 灯光 | HemisphereLight(0x9fd8ff, 0x0a0f1c, 1.05)；DirectionalLight(0xdff3ff, 1.5) @ (9,20,7)；DirectionalLight(0x3a7bff, .55) @ (-10,6,-12)；玩家点光 PointLight(0x67f2ff, 14, 9) |
| 地面 | PlaneGeometry(W+0.6, H+0.6)，MeshStandardMaterial `#0a1322`，roughness .92，metalness .08 |
| 网格线 | LineSegments，`#1b4a63`，opacity .55；x 每 2 单位一条、z 每 1.5 单位一条 |
| 四壁 | Box(wallT=.35, wallH=.55)，`#0d2436` + emissive `#1c6f8f` |
| 角柱 | Cylinder(0.28,0.34,1.6,6)，`#123247` + emissive `#2ea8c9` |
| 玩家 | Cone(0.44,1.25,4) `#35e0ff`（emissive `#1b93b5` 强度 1）+ 机翼 Box + 地面 Ring(0.68,0.8) `#67f2ff` |
| 无人机 | Icosahedron(0.52,0)　`#ff4d6d`（emissive `#8a1530`） |
| 喷吐者 | Octahedron(0.64,0)　`#ffb020`（emissive `#7a4c00`） |
| 冲锋者 | Box(1.0,0.72,1.3)　`#b14dff`（emissive `#4a1580`）；蓄力态显示 `#ff5dd6` 预警线（Plane 0.5×7.2） |
| 守望者 | Icosahedron(1.55,1)　`#ff2e63`（emissive `#7a1130`）+ 橙色环 Torus(2.25,0.09) `#ff8c1a`（仅 Boss 存在时可见） |
| 敌方弹幕 | InstancedMesh Sphere(1,8,8)，`#ff5570`，上限 1200，y=0.42，半径 = `b.r` |
| 玩家弹幕 | InstancedMesh Sphere(1,8,8)，上限 400，逐实例颜色：脉冲 `#67f2ff` / 霰弹 `#ffd166` / 轨道炮 `#b98cff`（轨道炮拉长 2.6 倍） |
| 拾取物 | repair 绿盒 `#35e07a` / emp 金环 `#ffd23f` / surge 粉八面体 `#ff5dd6`，上下浮动 |
| 特效环 | RingGeometry(0.72,1.0,32)，按事件扩散淡出：kill（无人机/喷吐者 `#ff6b81`、冲锋者 `#b14dff`、Boss `#ffb020`，Boss 半径 5.5）、bomb（`#ffe066`，clearRadius）、playerHit（`#ff3b5c`）、bossPhase（`#ff8c1a`，7.5）、pickup（`#9fffc4`） |
| 相机 | PerspectiveCamera(46, 16/9, 0.1, 140)，(0,20.5,12.6) → lookAt(0,0,0.6)；受击 / Boss 转阶段时短促震动 |

## 6. 音效表（WebAudio 合成，无素材）

| 事件 | 合成 |
| --- | --- |
| shoot | 方波 / 锯齿：脉冲 640 Hz·0.05s，霰弹 140 Hz，轨道炮 180 Hz，向下滑音 |
| kill | 噪声 0.12s + 三角 220→180 Hz |
| playerHit | 锯齿 110 Hz·0.25s 下滑 |
| bomb | 噪声 0.5s + 正弦 70→30 Hz |
| pickup | 正弦 880→1180 Hz |
| dash | 正弦 420→820 Hz |
| waveClear | 三角 523 Hz → 784 Hz |
| waveStart | 锯齿 392 Hz |
| bossPhase | 锯齿 160 Hz·0.5s 下滑 |
| victory | 523 → 659 → 784 Hz 三连 |
| gameOver | 锯齿 180 Hz·0.7s 下滑 |
| enemyShoot / telegraph | 三角 300 Hz / 方波 260 Hz |

## 7. 验收钩子一览（`verify.mjs` 实际读取的东西）

1. `#stage` 尺寸、`#hp-num` / `#wave-label` / `#score-num` 可见（V01）
2. `#overlay-title` 文本（V02）、`#overlay-victory`（F09）、`#overlay-gameover`（V08）、`#overlay-pause`（V09）
3. 截图像素色相：亮青 ≥ 80（V03）、红/琥珀/紫 ≥ 2 族各 ≥ 400（V04）
4. `#boss-bar.on`、`#boss-name`、`#boss-fill.style.width`（V05）
5. `#hp-fill.style.width`（V06）、`#weapon-chips .chip[data-w="1"].active`（V07）
6. 真实键鼠：`KeyD`（F03）、鼠标移动 + 左键（F04）、`ShiftLeft`（F05）、`Digit2/Digit3`（F06）、`KeyX`（F07）、`KeyP`（F08、V09）、`Enter`（F02）
7. `window.__SB__.snapshot()` 字段：`phase tick wave waveTick hp maxHp score kills combo bombs weapon surge px pz enemies ebullets pbullets pickups bossHp bossMaxHp bossPhase stats`（Q01–Q05、F09、F10）
8. `document.documentElement.dataset`：`phase wave hp score kills combo weapon enemies ebullets pickups boss bossHp bossPhase tick bombs phaseLabel`（V05–V09、Q03、F02、F09）