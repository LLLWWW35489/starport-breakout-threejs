# 01 · 原始需求与需求演进 · 《星港突围 STARPORT BREAKOUT》

> 本文件是这道题目的「需求真相」：客户在 ClawHunt #15217 的原始要求 → 拆解后的功能 / 非功能需求（带编号）→ 三轮需求演进与冲突裁决 → 与 `04_rubric/rubric.md` 和客户 5 条验收标准的双向映射。
> 题目包其余部分（`02_starter` 起始工程、`03_reference_solution` 参考成品、`04_rubric` 验收）都以本文件为上位依据。

---

## 1. 客户原始需求（#15217 原文要点，未改写的引用）

| 项 | 原文 / 平台字段 |
| --- | --- |
| 任务标题 | `[客户代发] B2 Three.js·俯视角射击·困难·#06205（平台托管 $110）` |
| 需求 | 「完整游戏开发题（引擎：Three.js）：从原始需求出发做出可玩、可验收的游戏版本。」 |
| 本单玩法 | 「俯视角射击；难度：困难。」 |
| 每题须含 | 「原始需求、起始工程或素材、可复现运行环境、参考成品。」 |
| 验收材料（优先同时给） | 「1. 可执行测试程序（预设操作校验行为）；2. Agent 试玩方案（操作说明 / 目标 / 评分 rubric）。」 |
| 加分项 | 「设计改版记录、AI 开发轨迹、试玩反馈。」 |
| 竞标请提供 | 「1. 相关作品或过往项目；2. 拟交付选题一句话；3. 预计交付时间；4. 素材与代码来源说明。」 |
| 交付期 / 计价 | 72 小时；平台费 25% 含在报价内；竞价区间 $55（floor）– $110（ceiling） |

**客户 5 条验收标准（AC，原文语义）**

- **AC-01** 一道完整的「俯视角射击 · Three.js」题：原始需求、起始工程 / 素材、运行环境、参考成品齐全；
- **AC-02** 参考工程能在所述环境运行，游戏可玩、任务可验收；
- **AC-03** 至少一种验收材料（可执行测试或 Agent 试玩含 rubric），两种更佳；
- **AC-04** 每项验收对应原始需求，有明确达标条件；
- **AC-05** 附工程与素材来源及授权说明。

**从原文读出的隐含要求（诚实标注为「推导」而非客户明说）**

- I-01 题目必须是「一道题」而不是一个成品 demo：需要给解题者留出实现空间 → 所以有 `02_starter`（可运行的空壳）与「验收 rubric」；
- I-02 「困难」需要可量化的证据，不能自称 → 所以有 22 种子 × 3 档机器人的难度矩阵；
- I-03 参考成品必须**可复现**：不能依赖联网 CDN、构建工具链或本机路径 → 零构建 + 本地 vendor + 纯静态服务器；
- I-04 验收要能由第三方（买家 / 评审 Agent）在不读源码的情况下跑出来 → 提供 `verify.mjs` 一键脚本与 `verify-report.json`。

---

## 2. 三轮需求演进（设计改版记录 · 加分项）

### v0.1 —— 最小可玩原型（2026-12-28 下午）

**目标**：先让「俯视角射击」的规则核心站住脚，能跑、能测。

- 选型：Three.js r160，用 `InstancedMesh` 画上千发子弹；规则核心 `core.js` 纯逻辑、60 Hz 定步长、自研 32 位 xorshift RNG（`nextRandom(state)`），不依赖 DOM / THREE，可在 Node 里直接跑。
- 内容：3 波（无人机 + 冲锋者）、只有脉冲步枪、无 Boss、无拾取、无 EMP、无冲刺。
- 画面：深空底 + 青色网格竞技场 + 四壁与角柱 + 玩家锥体 + 敌人低多边形。
- **自测结论**：太简单 —— 机器人 22/22 通关；连「只站桩开火」的机器人都能过前两波 → 不符合「困难」。

### v0.2 —— 加难：引入压力源与资源管理

**改动**（针对 v0.1 的「简单」）：

| 维度 | v0.1 | v0.2 | 原因 |
| --- | --- | --- | --- |
| 武器 | 1 把 | 3 把：脉冲 / 裂变霰弹 / 贯穿轨道炮 + 8 tick 切换锁 | 创造「看敌人选枪」的决策 |
| 敌人 | 无人机、冲锋者 | + 喷吐者（远程压制）；冲锋者加 30 tick 蓄力预警线（可读、可躲） | 同时存在「追、射、冲」三种压力 |
| 波次 | 3 波 | 6 波共 47 架；第 6 波为 Boss 战 | 节奏曲线：教学 → 承压 → 高潮 |
| Boss | 无 | 守望者 WARDEN：环形弹幕 + 召唤无人机；≤50% 血进入二阶段（螺旋四臂 + 三连点射 + 召唤冲锋者） | 「困难」的收口 |
| 资源 | 无 | 冲刺（12 tick 无敌）+ EMP（清弹 + 伤害 + 自身无敌）+ 拾取（维修 / EMP 补给 / 超载） | 给了玩家「操作换生存」的杠杆 |
| 判定 | 连续接触即伤害 | 受击无敌帧 45 tick；冲刺前 6 tick 无敌 | 避免连续掉血导致不可读的死亡 |

### v1.0 —— 平衡收敛（三轮调参，记录在案）

**问题**：v0.2 首版参数下机器人 22 种子全胜、禁用冲刺与 EMP 也大多能过 → 仍不够「困难」。

**第一轮（加压力）**

| 参数 | 前 | 后 |
| --- | --- | --- |
| 受击无敌帧 `player.hitInvulnTicks` | 30 | **45** |
| 无人机速度 `drone.speed` | 4.6 | **5.4** |
| 喷吐者 `fireEveryTicks / bulletSpeed / firstFireTicks` | 75 / 11 / 60 | **60 / 13 / 45**（保持距离 6–10） |
| 冲锋者 `triggerRange / telegraphTicks / dashSpeed / recoverTicks` | 7 / 36 / 20 / 30 | **8 / 30 / 24 / 24** |
| Warden `hp` | 1400 | **2100**（后续再调） |
| Warden 环形弹幕 `everyTicks / count / speed` | 120 / 12 / 8.4 | **90 / 16 / 9.8** |
| Warden 召唤 `everyTicks / firstTicks / count / maxAlive` | 300 / 180 / 1 / 3 | **240 / 150 / 2 / 4** |
| Warden 螺旋 `everyTicks / arms / speed` | 70 / 3 / 9 | **55 / 4 / 10.5** |
| Warden 点射 `everyTicks / count / speed` | 180 / 2 / 9 | **150 / 3 / 10** |
| 二阶段召唤 `everyTicks / firstTicks / count / maxAlive` | — | **180 / 120 / 2 / 2**（冲锋者） |

**第二轮（调资源与手感）**

| 参数 | 前 | 后 | 原因 |
| --- | --- | --- | --- |
| `pickups.repairHeal` | 18 | **24** | 维修包太弱，长局续航不足 |
| `weapons[1] scatter`（霰弹）`cooldownTicks` | 44 | **38** | 霰弹 DPS 偏低，改为 8 × 6 弹丸 / 38 tick |
| `weapons[1].spreadRad` | 0.36 | **0.30** | ⑥ 弹丸更集中，贴身收益更明确 |
| `player.bombs`（start / max / damage / radius / clearRadius / invulnTicks） | 1 / 2 / 40 / 6 / 8 / 40 | **2 / 3 / 60 / 8 / 10 / 60** | EMP 从「稀有保命」变成「可规划的清场资源」 |
| `player.dash`（ticks / speed / cooldownTicks / graceTicks） | 10 / 22 / 110 / 0 | **12 / 24 / 90 / 6** | 冲刺更顺手，但仍有 1.5 s 冷却 |
| `player.surge`（ticks / damageMul） | 360 / 1.3 | **480 / 1.5** | 超载拾取要有「变身」感 |
| `combo`（windowTicks / maxBonus） | 120 / 3 | **180 / 4** | 连击更可读 |
| `scoring`（timeBonusBase / perTick / hpBonusPerPoint） | 5400 / 1 / 8 | **7200 / 1 / 10** | 鼓励速通与无伤 |

**第三轮（收敛定版）**

| 参数 | 前 | 后 | 原因 |
| --- | --- | --- | --- |
| Warden `hp` | 2100 | **1850** | 2100 时标准机器人 22 种子只过约 9 个，过难；1850 时 16/22 |
| `meta.defaultSeed` | 6205 | **20** | 6205 在 v1.0 参数下标准机器人也翻车（不可作默认演示）；20 号种子：标准机器人 VICTORY（hp 82），禁用冲刺/EMP 的机器人 GAME_OVER @ 5515 tick，站桩 GAME_OVER @ 2374 tick（第 5 波） |

**v1.0 定版验收数据（22 种子，`node tools/playtest-sweep.mjs`）**

- 标准机器人 **16 / 22** 胜（默认种子 20：5845 tick / 97.4 s / score 40725 / hp 82 / kills 61 / 承伤 78 / 冲刺 13 次 / EMP 3 颗 / 拾取 10 次）；
- 禁用冲刺与 EMP 的同一机器人 **10 / 22** 胜；
- 站桩开火 **0 / 22** 胜（全部止步第 4–6 波）。
- 结论：**「困难」成立且可通关** —— 不靠数值墙，而靠走位、弹幕规避与资源（冲刺 / EMP）时机。

> 全部最终数值见 `02_starter/data/level-config.json`（唯一真相），`03_reference_solution/src/config.js` 由 `tools/sync-config.mjs` 自动生成，`--check` 可校验二者一致。

---

## 3. 冲突与裁决（Conflicts & Resolutions）

| 编号 | 冲突 | 裁决 | 落点 |
| --- | --- | --- | --- |
| C-01 | 客户要「困难」，但题目必须「可通关、可验收」（AC-02） | 以「标准策略 16/22 通关、禁用位移道具 10/22、站桩 0/22」作为难度定义；默认种子必须是标准机器人能赢的那一颗（20） | `requirement.md` §5、`PLAYTEST_FEEDBACK.md`、`tests/autoplay.test.mjs` |
| C-02 | 原文只说「俯视角射击」，未规定武器 / 敌人 / 波次数 | 定为 3 武器 × 4 敌人 × 6 波；且保证「只用脉冲步枪也能通关」（避免强制某武器造成卡关） | `level-config.json`、`rubric.md` Q01 |
| C-03 | ES Modules 无法从 `file://` 加载（CORS），而题目要求「可复现运行环境」 | 文档明确「必须走静态 http 服务器」，给出 `python -m http.server 8080` 一行命令；`verify.mjs` 内置 http 服务器 | README §1、`02_starter/RUNBOOK.md` |
| C-04 | 「可执行测试」通常依赖浏览器 GPU，但 CI / 无头环境多半没有 | `verify.mjs` 用系统 Edge/Chrome 无头 + SwiftShader 软件光栅化；画面断言用「截图像素色相直方图」而非像素全等；逻辑断言走 `window.__SB__` 与真实键鼠事件 | `verify/verify.mjs` V03/V04 |
| C-05 | 规则确定性（同种子同结果）与「不同 V8 版本 `Math.sin/cos` 末位差异」 | 同运行时内逐 tick 严格一致（Q05 两次 jump JSON 相等）；跨运行时只保证「同种子同样通关 + 数值在容差内」（Q01）；Node 定数由 `node --test` 精确断言 | README §5 末、NFR-03 |
| C-06 | 「起始工程」给多少？给多了变成送答案，给少了做不成 | 起始工程只给：可运行的空壳页面 + 5 个模块的**接口签名与 TODO** + 全部数值表 + 设计规范 + 4 张参考截图；不给一行规则逻辑 | `02_starter/` |
| C-07 | 音效需不需要素材？ | 全部 WebAudio 实时合成（振荡器 + 噪声），零音频文件、零版权风险 | `src/audio.js`、`SOURCES_AND_LICENSE.md` |

---

## 4. 功能需求（FR）—— 带编号、可验收

> 每条 FR 的「覆盖它的 rubric 条目」见 `04_rubric/rubric.md` §2 映射表，`rubric.json` 的 `requirement` 字段是同一份映射的机器可读版。

| 编号 | 需求 | 达标条件（可测） | 对应 rubric |
| --- | --- | --- | --- |
| FR-01 | 标题 → 游玩 → 波间休整 → 暂停 → 胜利 / 失败的完整状态机（TITLE / PLAYING / INTERMISSION / PAUSED / VICTORY / GAME_OVER） | 初始 `data-phase=title`；`Enter` 后 `playing`、wave 1；`P` 在 PLAYING ↔ PAUSED 往返；VICTORY / GAME_OVER 各自覆盖层可见 | F02、F08、F09、V08、V09、Q02 |
| FR-02 | 八向移动与竞技场边界约束 | 按住 `KeyD` 0.7 s，玩家 x 增大 > 1.5；任何时刻玩家中心在 `[minX+r, maxX−r] × [minZ+r, maxZ−r]` 内 | F03、core 单测「移动与边界」 |
| FR-03 | 鼠标瞄准 + 开火（左键 / 空格 / J） | 鼠标移到另一位置后 `aimX/aimZ` 改变；按住左键 0.5 s，`stats.shots` 增加 > 0 | F04、core 单测「开火与冷却」 |
| FR-04 | 冲刺：12 tick 无敌位移（24 速）+ 90 tick 冷却，带 6 tick 前摇无敌 | 按 `Shift` 后 `stats.dashes` +1 且 `dashCd > 0`；碰撞测试中冲刺期间不掉血 | F05、core 单测「冲刺」 |
| FR-05 | 三武器差异：脉冲（10 伤害 / 8 tick）、裂变霰弹（8×6 / 38 tick / 0.30 rad）、贯穿轨道炮（45 / 60 tick / 贯穿 3） | 按 `2` → `weapon=1`、按 `3` → `weapon=2`；`shotsByWeapon` 分别计数；轨道炮一发可命中并穿透 ≥ 2 个敌人 | F06、V07、core 单测「武器」、autoplay 统计 |
| FR-06 | EMP：清弹（半径 10）+ 范围伤害 60（半径 8）+ 自身无敌 60 tick；起始 2、上限 3 | 按 `X` 一次 `bombs 2 → 1` 且 `bombsUsed +1`（一次按键只消耗一颗）；EMP 后玩家周围敌弹被清空 | F07、core 单测「EMP」 |
| FR-07 | 四种敌人 AI：无人机（追击）/ 喷吐者（保持 6–10 距离、60 tick 点射）/ 冲锋者（8 距离蓄力 30 tick → 24 速冲刺 30 tick → 硬直 24 tick、有预警线）/ 守望者 WARDEN（1850 HP，环形弹幕 + 召唤无人机；≤50% 血转二阶段：螺旋四臂 + 三连点射 + 召唤冲锋者） | wave3 画面同时存在 ≥ 2 种敌人色簇；Boss 战血条显示且宽度 = hp/1850；二阶段 `data-boss-phase=2` 且 `bossHp ≤ 925` | V04、V05、Q03、core 单测「敌人 AI」「Boss」 |
| FR-08 | 6 波编成（47 架）+ 清波奖励（150 / 300 / 450 / 600 / 750 / 1500）+ 波间休整 180 tick | 清空一波立刻进入 INTERMISSION，179 tick 后仍休整、第 180 tick 进入下一波；总 spawn 数 47 | Q02、core 单测「波次」 |
| FR-09 | 拾取物：维修（+24 HP）、EMP 补给（+1）、超载（480 tick 伤害 ×1.5）、磁吸 3.0、寿命 600 tick | 拾取后 hp / bombs / surge 按量变化；`stats.pickups` 计数 | core 单测「拾取物」、autoplay 统计 |
| FR-10 | 计分：击杀分 + 清波奖励 + 残机（HP×10）+ 时间（max(0, 7200 − tick)）；连击 180 tick 窗口最高 +4 倍 | 结算面板 `v-kill + v-wave + v-hp + v-time = v-total = state.score`；默认种子 20 Node 定数 score 40725 | F09、Q01、core 单测「计分」 |
| FR-11 | 受伤 / 45 tick 无敌帧 / 死亡判定 / GAME_OVER 结算 | 承伤后 hp 减少且进入无敌；hp ≤ 0 → GAME_OVER 覆盖层显示，记录到达波次 / 分数 / 击杀 | V08、core 单测「受伤」 |
| FR-12 | 胜利结算：VICTORY 覆盖层显示用时、击毁、承伤、四项得分与总分 | `jump('victory')` 后 `#overlay-victory.on`，含「突围成功」，`#v-total` = `state.score` | F09、V08 |
| FR-13 | HUD 与状态同步：HP 条 / 波次 / 波次副标题 / 分数 / 连击 / Boss 血条 / 武器 chips / EMP 与冲刺胶囊 / `document.documentElement.dataset.*` 18 个字段 | HP 条宽度误差 < 0.6%；Boss 条宽度误差 < 1%；武器 chip active 与 `data-weapon` 一致 | V01、V05、V06、V07 |
| FR-14 | 暂停 / 恢复 / 重开 | `P`/`Esc` 暂停并显示覆盖层；再按恢复；`start()` 或 `R` 重置 wave 1 / hp 100 / score 0 / tick 0 | F08、V09、F10 |
| FR-15 | 音效反馈（WebAudio 实时合成：开火 / 击杀 / 受击 / EMP / 拾取 / 冲刺 / 清波 / Boss 转阶段 / 胜利 / 失败） | 无音频文件；用户手势后解锁；静音不影响任何规则 | `src/audio.js`（人工试听项） |
| FR-16 | 测试接口 `window.__SB__`（`state` / `snapshot()` / `step(n,input)` / `stepBot(n)` / `jump(name)` / `start()` / `setAutoplay()` / `ready`）与 `?manual=1&scene=…&seed=…` 场景跳转 | `verify.mjs` 全部 29 条依赖它可跑通；无参数时不影响正常游玩 | `verify.mjs`（全局） |
| FR-17 | 数据驱动：`data/level-config.json` 为唯一数值真相，`src/config.js` 自动生成 | `node tools/sync-config.mjs --check` 退出码 0 | P03 / 人工复核 |
| FR-18 | 确定性自动试玩机器人（只读 state 输出 input）与整局回归 | 默认种子 20：VICTORY / tick 5845 / score 40725 / kills 61 / hp 82；同种子两次逐 tick 一致 | Q01、Q05、`tests/autoplay.test.mjs` 6 项 |

---

## 5. 非功能需求（NFR）

| 编号 | 需求 | 达标条件 |
| --- | --- | --- |
| NFR-01 | 确定性：60 Hz 定步长、固定种子可复现 | 同种子两次 `jump('victory')` 的 `snapshot` JSON 完全相等（Q05） |
| NFR-02 | 零构建、零外链、可离线运行 | 仅 ES Modules + 本地 `vendor/three.module.min.js`；页面请求全部指向本机静态服务器（Q06、F01） |
| NFR-03 | 跨运行时一致性说明 | 同种子在 Node 22 与 Edge 均 VICTORY、波次节点一致；Boss 二阶段后因 V8 三角末位差异数值允许容差（README §5、Q01） |
| NFR-04 | 性能 | 浏览器内整局 5845 tick 自动模拟 < 3000 ms（实测 ≈ 113 ms）；实时游玩 60 Hz 定步长、单帧 ≤ 8 tick 追赶；`InstancedMesh` 弹幕上限 1200 + 400 |
| NFR-05 | 视觉与可读性 | 1280×720 16:9 letterbox 自适应；敌我 / 敌弹 / 拾取物**颜色 + 几何形状**双编码（无人机二十面体、喷吐者八面体、冲锋者方盒、Boss 大二十面体 + 橙色环、冲锋蓄力显示激光预警线）；HUD 常驻 HP / 波次 / 分数 / 武器 / EMP / 冲刺 |
| NFR-06 | 可维护 | 分层：`core.js`（纯规则，零 DOM / THREE）/ `autoplay.js`（纯策略）/ `render.js`（只读 state）/ `audio.js` / `main.js`（输入、循环、HUD、测试接口）；渲染层不参与任何规则判定 |
| NFR-07 | 可测试性 | 规则单测零第三方依赖（`node:test`）；浏览器验收只依赖 `playwright-core`；所有断言阈值写明在 `rubric.md` |
| NFR-08 | 题面适配 | `02_starter` 可独立运行（空壳 + TODO），解题者从 0 写规则；参考实现约 5.3 万字符源码可供对照 |

---

## 6. 客户验收标准 → 需求 → rubric 双向映射

| 客户 AC | 对应 FR / NFR | 对应 rubric（id: 权重） | 证据 |
| --- | --- | --- | --- |
| AC-01 完整性 | FR-01、FR-17、NFR-06、NFR-08 | P01(4)、P02(4)、P04(3) | `README.md` §3/§6、目录结构、`verify-report.json` |
| AC-02 可运行、可玩、可验收 | FR-01…FR-16、NFR-01/02/04/05 | V01(4)、V02(4)、V03(3)、V04(4)、V05(4)、V06(3)、V07(4)、V08(3)、V09(3)、F01(4)、F02(4)、F03(4)、F04(4)、F05(3)、F06(3)、F07(3)、F08(3)、F09(4)、F10(3)、Q01(4)、Q02(3)、Q03(3)、Q04(3)、Q05(3)、Q06(2) | `verify.mjs` 运行输出、`screenshots/*.png`、`verify-report.json` |
| AC-03 至少一种验收材料（两种更佳） | FR-16、FR-18、NFR-07 | P03(4)（单测 40 项）+ 全部 V/F/Q 条目（浏览器可执行测试）+ `PLAYTEST_PLAYBOOK.md`（Agent 试玩方案） | `# pass 40 # fail 0`；`passed 29 / 29`；`rubric.md` / `rubric.json` / `PLAYTEST_PLAYBOOK.md` |
| AC-04 每项验收对应需求、有明确达标条件 | 全部 | 每条 rubric 的 `requirement` 字段与 `docs`（见 `rubric.md` §2 表） | `rubric.md` §2、`rubric.json` |
| AC-05 来源与授权 | — | P04(3) | `05_sources/SOURCES_AND_LICENSE.md`、`LICENSE` |

---

## 7. 术语表

| 术语 | 含义 |
| --- | --- |
| tick | 规则步进最小单位 = 1/60 秒；60 tick = 1 秒；`tick` 全局累计，`waveTick` 本波累计 |
| 波次（wave）/ 波间休整（INTERMISSION） | 一波的 spawn 全部出场且场上敌人清空 → 结算清波奖励 → 180 tick（3 秒）休整 → 下一波 |
| 清波奖励 `clearBonus` | 每波固定的完成奖励分：150 / 300 / 450 / 600 / 750 / 1500 |
| 残机奖励 `hpBonus` | 通关时 `hp × 10`（满血 100 → 1000 分） |
| 时间奖励 `timeBonus` | `max(0, 7200 − tick)`，即 120 秒（7200 tick）内通关，每提前 1 tick 加 1 分 |
| 连击 `combo` | 连续击杀计数，窗口 180 tick；每层 +1 倍击杀分，最高 +4 倍 |
| 无敌帧 `invuln` / `hitInvulnTicks` | 玩家受击后的 45 tick 无敌；冲刺前 6 tick `graceT` 无敌；EMP 后 60 tick 无敌 |
| 蓄力 `tele` | 冲锋者冲刺前 30 tick 的锁定阶段，有一条粉紫色预警线指向冲刺方向 |
| 切换锁 `switchLockTicks` | 切换武器后的 8 tick 硬直（期间不能开火） |
| 超载 `surge` | 拾取后 480 tick 内所有伤害 × 1.5 |
| 硬直 `recover` | 冲锋者冲刺结束后的 24 tick 迟缓阶段（最佳输出窗口） |
| 定数 | 确定性测试里对「默认种子完整局结果」的精确断言值（tick / score / kills / hp） |
| rubric | 验收评分表：29 条，V 视觉 9 条 / F 功能 10 条 / Q 定量 6 条 / P 交付 4 条，权重合计 100，通过线 85 |
| starter | 起始工程：可运行的空壳 + 接口签名 + 数值 + 规范 + 参考图 |

---

## 8. 变更请求表（Change Requests，供解题者在实现期间提出）

| CR | 触发条件 | 影响范围 | 建议处理 | 当前状态 |
| --- | --- | --- | --- | --- |
| CR-01 | 解题者想改波次编成或敌人数量 | `level-config.json` `waves[]` | 允许，但总 spawn 数变化需同步 `tests/core.test.mjs` 的 47 断言；不得删除第 6 波 Boss | 待提 |
| CR-02 | 解题者想加第 4 把武器或新敌人类型 | `config.js` / `core.js` / `render.js` / `rubric` Q01 | 需新增 rubric 条目并说明原 3 武器是否仍可通关 | 待提 |
| CR-03 | 解题者改变默认种子或修改 `meta.defaultSeed` | `autoplay.test.mjs` 定数、`verify.mjs` Q01、README §5 | 必须重新给出定数并保证「标准机器人能赢」 | 待提 |
| CR-04 | 解题者替换渲染方案（例如不用 Three.js 改 Canvas 2D） | V03 / V04 / V05（色相统计与 Boss 血条） | 题目要求引擎为 Three.js，不允许替换；可换几何体 / 材质 | 拒绝 |
| CR-05 | 解题者希望加入移动端触控 | `main.js` 输入层 | 允许作为扩展（不影响 29 条 rubric），需在 README 写明操作 | 待提 |

---

*本文档由 `codearts-agent` 编写，与 `04_rubric/rubric.md`、`03_reference_solution/` 保持同版本（题目包 v1.0.0，2026-12-28）。*