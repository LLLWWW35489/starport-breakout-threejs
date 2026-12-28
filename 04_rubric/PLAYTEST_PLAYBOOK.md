# Agent 试玩方案（Playtest Playbook）· 《星港突围 STARPORT BREAKOUT》

> 面向对象：拿到本题目包后要**实际试玩并打分**的 Agent 或评审人（不需要改代码，不需要读源码）。
> 目标：用 15–30 分钟、三条可复现路径中的任意两条，给出 `04_rubric/rubric.md` 29 条 rubric 的通过情况与加权分（满分 100，通过线 85）。

---

## 1. 一句话目标

**在 6 波敌机（共 47 架）+ Boss「守望者 WARDEN」双阶段的进攻下，把先遣机 VANGUARD-07 活到通关（VICTORY）；或作为验收方，按 rubric 逐条核对参考成品是否满足。**

---

## 2. 操作说明（玩家视角）

| 想做什么 | 按键 |
| --- | --- |
| 开始游戏 | `Enter`（标题画面）或点击「按 Enter 开始」 |
| 移动 | `W` `A` `S` `D` 或方向键（八向，斜向不会更快） |
| 瞄准 | 移动鼠标（地面上的准星方向 = 子弹方向） |
| 开火 | 鼠标左键按住 / `空格` / `J` |
| 冲刺（穿弹幕、拉距离） | `Shift` 或 `K` —— 12 tick 无敌，冷却 1.5 秒 |
| 换武器 | `1` 脉冲步枪（稳） / `2` 裂变霰弹（贴脸 6 弹丸） / `3` 贯穿轨道炮（远距离 45 伤害、穿透 3 个） |
| EMP 炸弹 | `X` / `E` / 鼠标右键 —— 清掉半径 10 内所有敌弹、半径 8 内敌人 60 伤害、自身无敌 1 秒；起始 2 颗、上限 3 |
| 暂停 / 继续 | `P` 或 `Esc` |
| 重开 | 胜利 / 失败后按 `R` |

**界面（HUD）**

- 左上：机体 HP（`#hp-fill` 条 + 数字 `/ 100`）
- 顶部中央：`WAVE n / 6 · 波次名` + 副标题（剩余敌机、队尾 / 波间倒计时 / 击破守望者即可突围）
- 右上：`SCORE` + 连击 `连击 ×N · 剩余秒数`
- Boss 出现时顶部中央下方：`守望者 WARDEN · 阶段 1/2` + 橙色血条
- 左下：武器三连胶囊（当前武器青色高亮）+ `EMP ×N`
- 右下：`冲刺 READY / 冷却秒数`，最右小字 `FPS`
- 页面根元素 `data-phase / data-wave / data-hp / data-score / data-kills / data-combo / data-weapon / data-enemies / data-ebullets / data-pickups / data-boss / data-boss-hp / data-boss-phase / data-tick / data-bombs` 实时等于游戏状态，可被任何脚本读取。

**URL 参数（验收 / 截图用，不影响正常游玩）**

| 参数 | 作用 |
| --- | --- |
| `?seed=20` | 指定随机种子（默认 20；RNG 只影响掉落与初始细节，全部波次编成是固定的） |
| `?manual=1` | 关闭自动步进，画面静止，需用 `window.__SB__.step(n, input)` 手动推进（给自动化用） |
| `?autoplay=1` | 机器人接管，整局自动通关（演示） |
| `?scene=title\|wave1…wave6\|intermission\|boss\|boss2\|victory\|gameover` | 直接跳到指定场景（等价于 `window.__SB__.jump(name)`） |

**页面测试接口 `window.__SB__`**（`manual` 与实时模式都可用）

| 成员 | 说明 |
| --- | --- |
| `ready` | 布尔；为 `true` 表示渲染器与状态机初始化完毕 |
| `state` | 当前完整状态（`player / enemies / ebullets / pbullets / pickups / stats / wave / tick / phase …`） |
| `snapshot()` | 可序列化的状态摘要（`phase, tick, wave, waveTick, hp, maxHp, score, kills, combo, bombs, weapon, enemies, ebullets, bossHp, bossMaxHp, bossPhase, stats`） |
| `step(n, input?)` | 按 `input` 手动推进 n tick；`input = {moveX, moveZ, aimX, aimZ, fire, dash, bomb, weapon}`；不传则用当前键鼠状态 |
| `stepBot(n)` | 用内置机器人策略推进 n tick（确定性） |
| `jump(name)` | 等价的场景跳转（`title / wave1…wave6 / intermission / boss / boss2 / victory / gameover`） |
| `start()` | 重开一局（等于按 `Enter` / `R`） |
| `setAutoplay(bool)` / `autoplay` | 开关机器人接管 |
| `config` | 生效配置（与 `02_starter/data/level-config.json` 同源） |

---

## 3. 三条试玩路径（任选两条即可完成 rubric）

### 路径 A · 一键自动验收（约 40 秒，覆盖 V/F/Q/P 全部 29 条）

```bash
cd 03_reference_solution/verify
npm install                  # 只需一次；只装 playwright-core（自动使用系统 Edge / Chrome）
node verify.mjs              # 打印 29 行 ✓/✗ 与 SUMMARY，写 verify-report.json 与 screenshots/*.png
```

- 期望输出：`passed 29 / 29 | weight 100/100 | weighted 100/100 | passLine 85 | PASS`，退出码 0。
- 逐条 detail 见 `verify-report.json`；8 张截图见 `verify/screenshots/`。
- 没有浏览器时：`CHROME_PATH=/path/to/chrome node verify.mjs`。

### 路径 B · 无头浏览器里看机器人自己打（约 2 分钟，验证「游戏可玩、可通关」）

```bash
cd 03_reference_solution
python -m http.server 8080
# 浏览器打开：http://127.0.0.1:8080/?autoplay=1
```

- 应看到：标题画面直接开打，机器人绕场移动、切枪、放 EMP、冲刺；约 97 秒后出现胜利面板（「突围成功」，VICTORY，总分 ≈ 40725 Node / 53045 浏览器，详见 README §5）。
- 再看两个静态场景：`?scene=boss2`（Boss 二阶段 + 螺旋弹幕）、`?scene=wave3`（红 / 紫 / 琥珀三种敌人同屏）。

### 路径 C · 人工 / Agent 亲自试玩（约 5 分钟，覆盖「手感与可读性」主观项）

1. `cd 03_reference_solution && python -m http.server 8080`，打开 `http://127.0.0.1:8080/`。
2. 读标题画面的按键说明 → 按 `Enter` 开始。
3. 打完第 1 波（6 架：5 无人机 + 1 喷吐者）：练习 WASD 移动 + 鼠标瞄准 + 左键开火；看左上 HP 条、顶部 `WAVE 1 / 6 · 侦察队`、右上 SCORE。
4. 第 2 波（交叉火，8 架）尝试 `2` 裂变霰弹贴脸、`3` 贯穿轨道炮打远处喷吐者。
5. 第 3 波（冲锋队）看到紫色冲锋者蓄力时的**粉紫预警线**时按 `Shift` 冲刺躲开。
6. 按 `P` 暂停 → 看到「已暂停」→ 再按 `P` 继续。
7. 进入第 6 波看到 Boss 血条「守望者 WARDEN · 阶段 1」；打到一半 Boss 转阶段 2（血条变橙红、弹幕变螺旋四臂 + 三连点射 + 召唤冲锋者）。
8. 被打死 → 记录「机体损毁」面板的到达波次 / 分数 / 击杀；按 `R` 重开；或用 `?scene=victory` 看胜利面板的四项得分明细。
9. 主观记录 3 件事：敌我是否一眼可辨（颜色 + 形状）、弹幕是否「密但可躲」、Boss 转阶段是否有明显提示（音效 + 橙色冲击环 + 血条变化）。

### 路径 D（可选）· 纯 Node 复现定数（约 3 秒）

```bash
cd 03_reference_solution
node --test "tests/*.test.mjs"                  # 期望 # tests 40 / # pass 40 / # fail 0
node tools/playtest-sweep.mjs                   # 22 种子 × 3 档机器人：标准 16/22、弱化 10/22、站桩 0/22
```

---

## 4. 评分：29 条 rubric 速查（完整阈值见 `rubric.md` / `rubric.json`）

| 类别 | 条目 | 权重 | 自动脚本覆盖 |
| --- | --- | --- | --- |
| V 视觉（9 条，32 分） | V01 舞台与 HUD、V02 标题画面、V03 玩家机体、V04 ★ 三种敌人色簇、V05 Boss 血条、V06 HP 条、V07 武器 chip、V08 胜/负覆盖层、V09 暂停覆盖层 | 4,4,3,4,4,3,4,3,3 | `verify.mjs` 全覆盖 |
| F 功能（10 条，35 分） | F01 ★ 零错误零外链、F02 Enter 开始、F03 KeyD 移动、F04 鼠标瞄准开火、F05 Shift 冲刺、F06 切枪、F07 EMP、F08 暂停恢复、F09 胜利面板、F10 重开 | 4,4,4,4,3,3,3,3,4,3 | `verify.mjs` 全覆盖 |
| Q 定量（6 条，18 分） | Q01 ★ 默认种子定数 / 双运行时、Q02 波间休整 180 tick、Q03 Boss 二阶段 ≤50%、Q04 整局模拟 < 3 s、Q05 确定性 JSON 相等、Q06 零外链 | 4,3,3,3,3,2 | `verify.mjs` 全覆盖 |
| P 交付（4 条，15 分） | P01 目录齐全、P02 README 对照、P03 ★ 单测 40/40、P04 来源与授权 | 4,4,4,3 | `verify.mjs` 全覆盖 |

**计分**：`加权分 = Σ 通过条目权重`；通过线 **85**，且 **V04 / F01 / Q01 / P03 四条星标必须通过**。

**手动打分示例**：若只有 V04 未通过（权重 4），则 96 分但仍判「不通过」（星标项）。

---

## 5. 逐步试玩脚本（半自动，适合在 DevTools 控制台里做「人肉验收」）

打开 `http://127.0.0.1:8080/?manual=1&seed=20`，在控制台依次执行（每段一行）：

```js
// ① 舞台与状态机
document.documentElement.dataset.phase                  // "title"
__SB__.snapshot()                                       // phase TITLE, wave 0
// ② 开始（等价 Enter）
__SB__.start()                                          // phase PLAYING, wave 1, hp 100, tick 0
// ③ 推进 260 tick 看第 1 波清场（用机器人策略）
__SB__.stepBot(260); __SB__.snapshot().wave             // 2（已过 INTERMISSION 进入 wave 2）
// ④ 跳到各场景并读状态
__SB__.jump('wave3').enemies                            // >= 1
__SB__.jump('boss').bossHp                              // 1705 / bossMaxHp 1850
__SB__.jump('boss2').bossPhase                          // 2
__SB__.jump('victory')                                  // phase VICTORY, score 约为 53045（Edge）
__SB__.jump('gameover')                                 // phase GAME_OVER, wave 5
// ⑤ 确定性
JSON.stringify(__SB__.jump('victory')) === JSON.stringify(__SB__.jump('victory'))   // true
```

---

## 6. 试玩报告模板（提交给评审时复制填写）

```markdown
# 试玩报告 · 《星港突围 STARPORT BREAKOUT》
- 试玩人 / Agent：____   日期：____   浏览器与版本：____   Node：____
- 路径：A ☐  B ☐  C ☐  D ☐
- verify.mjs 输出：passed __/29  weighted __/100  退出码：__
- node --test 输出：# pass __ / # fail __
- 关键实测数：Node 定数 tick ____ score ____ kills ____ hp ____ ｜ 浏览器 tick ____ score ____ kills ____ hp ____
- 失败条目（若有）：id + detail 原文
- 主观记录：可辨识度 __/5   弹幕可躲性 __/5   Boss 转阶段提示 __/5   整体难度感受（简单 / 合适 / 过难）：____
- 结论：通过 ☐ / 不通过 ☐   加权分：____
```

---

## 7. 常见问题与陷阱

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 打开页面一片黑 / 控制台报 CORS / MIME 错 | 用 `file://` 直接双击了 `index.html`（ES Modules 不允许） | 用 `python -m http.server 8080` 走 `http://127.0.0.1:8080/` |
| `verify.mjs` 报找不到浏览器 | 系统没有 Edge / Chrome 在默认路径 | `CHROME_PATH=/path/to/chrome node verify.mjs` |
| 浏览器无头下帧率很低 | SwiftShader 软件光栅化 | 正常；Q04 只测逻辑模拟耗时，不测 FPS |
| 浏览器里 `jump('victory')` 的 score 与 `node --test` 的 40725 不同 | 跨 V8 版本 `Math.sin/cos` 末位差异（Boss 二阶段弹幕放大） | 属已知现象，见 README §5；Q01 用容差断言 |
| 按 `X` 后看到 EMP 连放两颗 | 旧版 bug（`bombReq` 未一次性清零） | 已在 v1.0 修复：一次按键只消耗一颗（F07 断言 `bombsUsed === 1`） |
| 画面里没有敌人但分数在涨 | `?manual=1` 下画面停在跳转时刻，不自动步进 | 这是给自动化用的；正常游玩不要加 `manual=1` |
| `?autoplay=1` 偶尔这一局输了 | 种子不同结果不同（标准机器人 16/22 胜） | 默认种子 20 必赢；`?seed=5` 之类会输，属于正常难度 |

---

*本方案与 `04_rubric/rubric.md` v1.0.0 配套；任何 rubric 调整需同步更新 `rubric.json`、`verify.mjs` 的 `RUBRIC` 表与 `03_reference_solution/verify/verify-report.json`。*