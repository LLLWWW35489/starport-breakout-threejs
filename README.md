# 星港突围 · STARPORT BREAKOUT

> ClawHunt #15217「B2 Three.js · 俯视角射击 · 困难 · #06205」题目包
> 一道 **从原始需求 → 起始工程 → 参考成品 → 验收 rubric** 全套齐备的 Three.js 游戏开发题。

| 项目 | 内容 |
| --- | --- |
| 引擎 | Three.js r160（`vendor/three.module.min.js` 本地副本，MIT） |
| 玩法类型 | 俯视角竞技场射击（Top-down Arena Shooter）+ 波次 + 多武器 + Boss |
| 难度定位 | **困难**：6 波共 47 架敌机 + 最终 Boss「守望者 WARDEN」双阶段；最高难度证据见下 |
| 运行环境 | 任意现代浏览器（Chrome / Edge / Firefox / Safari，需 WebGL2 + ES Modules）；零构建、零依赖安装 |
| 自动化测试 | `node --test` 40 项（规则核心 34 + 整局自动通关 6），零第三方依赖，需 Node ≥ 18 |
| 自动验收脚本 | `verify.mjs`：playwright-core 驱动系统 Edge/Chrome 无头浏览器，29 条 rubric，权重 100，通过线 85 |
| 参考耗时 | 一局完整通关约 97 秒（5845 tick @ 60 Hz，默认种子 20，机器人实测） |

---

## 1. 一分钟上手（三个命令）

```bash
# ① 在浏览器里玩（参考成品；必须走 http，不能 file:// 双击）
cd 03_reference_solution
python -m http.server 8080
#   打开 http://127.0.0.1:8080/              —— 正常游玩（标题画面 → 按 Enter 开始）
#   打开 http://127.0.0.1:8080/?autoplay=1   —— 看机器人整局自动通关（演示 / 回归用）

# ② 跑规则单元测试（40 项，约 2 秒）
cd 03_reference_solution
node --test "tests/*.test.mjs"

# ③ 跑无头浏览器自动验收（29 条 rubric + 截图 + verify-report.json，约 40 秒）
cd 03_reference_solution/verify
npm install          # 只装 playwright-core（~3 MB，不下载浏览器，自动找系统 Edge / Chrome）
node verify.mjs
```

> 需要中文路径 / 端口被占用时，换一个端口即可（`python -m http.server 8090`）。
> 也可用 `npx serve`、`php -S localhost:8080`、VS Code Live Server 等任意静态服务器。

---

## 2. 玩法与操作

玩家驾驶「先遣机 VANGUARD-07」守卫星港船坞，打退 6 波入侵并击破最终 Boss「守望者 WARDEN」。

| 输入 | 动作 |
| --- | --- |
| `W A S D` / 方向键 | 八向移动（斜向归一化，速度 7.5 单位/秒） |
| 鼠标移动 | 瞄准（射线投到地面平面，带预判辅助无、纯准星朝向） |
| 鼠标左键 / `空格` / `J` | 开火 |
| `Shift` / `K` | 冲刺（12 tick 无敌位移，速度 24，冷却 90 tick = 1.5 s） |
| `1` / `2` / `3` | 脉冲步枪 / 裂变霰弹 / 贯穿轨道炮（切换锁 8 tick） |
| `X` / `E` / 鼠标右键 | EMP 炸弹（起始 2 颗、上限 3；清弹半径 10、伤害 60、自身无敌 60 tick） |
| `P` / `Esc` | 暂停 / 继续（暂停覆盖层） |
| `Enter` | 标题画面 → 开始 |
| `R` | 胜利 / 失败后重开 |

**武器**

| 槽位 | 名称 | 伤害 | 冷却 | 特性 |
| --- | --- | --- | --- | --- |
| 1 | 脉冲步枪 PULSE | 10 | 8 tick（7.5 发/秒） | 稳定单体，默认武器 |
| 2 | 裂变霰弹 SCATTER | 8 × 6 弹丸 | 38 tick | 扇形 0.30 rad，贴身清群 / 破冲锋者 |
| 3 | 贯穿轨道炮 RAIL | 45 | 60 tick（1 发/秒） | 贯穿 3 个目标，远距离点杀吐吐者 / 削 Boss |

**敌人**

| 敌人 | HP | 行为 |
| --- | --- | --- |
| 无人机 DRONE（红） | 24 | 直线追击，接触伤害 10 |
| 喷吐者 SPITTER（琥珀） | 36 | 保持 6–10 距离并每 60 tick 射出 1 发 13 速弹丸（12 伤害） |
| 冲锋者 CHARGER（紫） | 60 | 8 距离内蓄力 30 tick（显示激光预警线）→ 24 速冲刺 30 tick → 硬直 24 tick，接触 22 |
| 守望者 WARDEN（Boss） | 1850 | 一阶段：环形弹幕（16 发 / 90 tick）+ 召唤无人机（240 tick，上限 4）；≤50% 血进入二阶段：移速 2 → 2.6，螺旋四臂弹幕（55 tick）+ 三连点射（150 tick）+ 召唤冲锋者（180 tick，上限 2） |

**波次**（`02_starter/data/level-config.json` 为唯一数值真相）

| 波 | 名称 | 编成（共 47 架） | 清波奖励 |
| --- | --- | --- | --- |
| 1 | 侦察队 | 无人机 ×5、喷吐者 ×1 | 150 |
| 2 | 交叉火 | 无人机 ×6、喷吐者 ×2 | 300 |
| 3 | 冲锋队 | 无人机 ×4、冲锋者 ×2、喷吐者 ×2 | 450 |
| 4 | 包围 | 无人机 ×8、喷吐者 ×3、冲锋者 ×2 | 600 |
| 5 | 铁壁 | 无人机 ×6、冲锋者 ×3、喷吐者 ×2 | 750 |
| 6 | 守望者 | Boss ×1（t=60 登场） | 1500 |

**计分**：击杀分（100 / 150 / 200 / 2000）+ 清波奖励 + 残机奖励（HP × 10）+ 时间奖励（`max(0, 7200 − tick)`，即 120 秒内通关每提前 1 tick 加 1 分）；连击（180 tick 窗口，最高 +4 倍击杀分）。

**掉落**（`pickups`）：维修包（+24 HP）、EMP 补给（+1）、超载（8 秒伤害 ×1.5）。

**URL 参数（测试 / 截图 / 演示用）**：`?seed=20`、`?manual=1`（关闭自动步进，配合 `window.__SB__.step()`）、`?autoplay=1`、`?scene=title|wave1..wave6|intermission|boss|boss2|victory|gameover`。

---

## 3. 题目包四部分对应关系

| 题目要求 | 目录 | 内容 | 验收方式 |
| --- | --- | --- | --- |
| ① 原始需求 | `01_requirement/requirement.md` | 客户原始描述 → 3 轮需求演进（v0.1 → v0.2 → v1.0）、冲突裁决表、FR / NFR 编号清单、验收标准对照、术语表、变更请求 CR 表 | 人工评审：每条 FR 是否可被 rubric 条目覆盖 |
| ② 起始工程或素材 | `02_starter/` | 可运行的空壳工程：`index.html` + `src/` 存根（`core.js` / `render.js` / `main.js` / `config.js` / `audio.js` 只有 TODO 与接口签名）+ `vendor/three.module.min.js` + `data/level-config.json`（全部数值）+ `docs/`（设计规范、tokens、数据字典、平衡表）+ `reference/` 参考截图（4 张）+ `RUNBOOK.md` | `cd 02_starter && python -m http.server 8081` 打开可见「空壳画面 + TODO 清单」，控制台零报错 |
| ③ 可复现运行环境 | 本 README + `03_reference_solution/verify/package.json` + `tests/` | 静态服务器 + 浏览器即可；测试仅需 Node ≥ 18；验收脚本仅需 `npm i playwright-core` + 系统 Edge/Chrome | 照 §1 三命令逐条复跑 |
| ④ 参考成品 | `03_reference_solution/` | 完整可玩工程（`index.html` + 5 个 ES 模块 + vendor）+ 40 项单元测试 + 自动验收脚本 + 8 张验收截图 + `verify-report.json` + `tools/sync-config.mjs` | `node --test` 40/40；`node verify.mjs` 29/29 加权 100 |
| ⑤ 验收材料 A：可执行测试 | `03_reference_solution/tests/`、`03_reference_solution/verify/verify.mjs` | 规则核心 & 自动通关 40 项断言；浏览器端 29 条 V/F/Q/P 验收（真实键鼠事件 + 像素色相统计 + 双运行时定数） | 见 §1 ②③，报告写入 `verify/verify-report.json` |
| ⑤ 验收材料 B：Agent 试玩方案 | `04_rubric/PLAYTEST_PLAYBOOK.md`、`04_rubric/rubric.md`、`04_rubric/rubric.json` | 操作说明、通关目标、逐步试玩脚本（自动 / 半自动 / 人工三档）、29 条 rubric 的权重与达标条件、报告模板 | 另一个 Agent 仅读该文件即可照做并给出 V/F/Q/P 分数 |
| 加分：设计改版记录 | `01_requirement/requirement.md` §2、`05_sources/DEVLOG.md` | v0.1 → v0.2 → v1.0 三轮改版原因与前后数值；开发时间线与踩坑记录 | 人工评审 |
| 加分：试玩反馈 | `05_sources/PLAYTEST_FEEDBACK.md` | 22 种子 × 3 档机器人（标准 / 禁用冲刺与 EMP / 站桩）的胜负矩阵与结论 | 可复跑：`node tools/playtest-sweep.mjs` |
| 加分：素材与代码来源 | `05_sources/SOURCES_AND_LICENSE.md`、`LICENSE` | three.js r160 MIT（含 SHA-256）、其余 100% 原创、字体系统自带、音效 WebAudio 实时合成 | 人工评审 |

---

## 4. 客户验收标准 → 本包证据对照

| # | 客户验收标准 | 本包如何满足 | 可复核证据 |
| --- | --- | --- | --- |
| ① | 一道完整的「俯视角射击 · Three.js」题：原始需求、起始工程/素材、运行环境、参考成品齐全 | 四部分目录 + README 对照表；`01_requirement`（原始需求+3 轮演进）、`02_starter`（可运行空壳+数值+设计规范+参考图）、`03_reference_solution`（完整可玩成品）、`04_rubric`、`05_sources` | `verify.mjs` P01 / P02 / P04；本 README §3 |
| ② | 参考工程能在所述环境运行，游戏可玩、任务可验收 | 零构建静态站点，仅用本地 vendor 的 three.js；标题→6 波→Boss→胜利/失败全流程可玩；`verify.mjs` 用真实键鼠事件验证移动/瞄准/开火/冲刺/切枪/EMP/暂停/重开 | `verify.mjs` V01–V09、F01–F10（29/29）；`verify/screenshots/01_title.png … 08_paused.png`；`verify/verify-report.json` |
| ③ | 至少一种验收材料（可执行测试或 Agent 试玩含 rubric），两种更佳 | **两种都给**：可执行测试（40 项 node:test + 29 条浏览器自动验收）+ Agent 试玩方案（`PLAYTEST_PLAYBOOK.md` + `rubric.md/.json`，含操作说明、目标、rubric、报告模板） | `node --test` → `# pass 40 # fail 0`；`node verify.mjs` → `passed 29 / 29`；`verify-report.json` |
| ④ | 每项验收对应原始需求，有明确达标条件 | `rubric.md` 每条注明「对应需求编号 FR-x / NFR-x / AC-x」+ 量化阈值（像素数、毫秒、tick、hp、宽度误差 < 1%）；`requirement.md` 每条 FR 反向列出覆盖它的 rubric 条目 | `04_rubric/rubric.md` §2 映射表；`04_rubric/rubric.json` 的 `requirement` 字段 |
| ⑤ | 附工程与素材来源及授权说明 | `05_sources/SOURCES_AND_LICENSE.md`：three.js r160 来自 unpkg（`three@0.160.0/build/three.module.min.js`，670 681 字节，SHA-256 `3e690ac7…f69ba6`，MIT）；游戏代码、数值、文档、截图 100% 本包原创；无图片 / 音频 / 字体素材；`LICENSE` 为 MIT | `SOURCES_AND_LICENSE.md`；`verify.mjs` P04 |

---

## 5. 难度证据（为什么称「困难」）

`05_sources/PLAYTEST_FEEDBACK.md` 的 22 种子扫描（`node tools/playtest-sweep.mjs`）：

| 机器人策略 | 22 种子胜场 | 说明 |
| --- | --- | --- |
| 标准机器人（绕场巡航 + 弹道规避 + 冲刺 + EMP + 切武器，`src/autoplay.js`） | **16 / 22** | 会玩才能赢；默认种子 20 通关：5845 tick（97.4 s）、score 40725、hp 82、kills 61 |
| 禁用冲刺与 EMP 的同一机器人 | **10 / 22** | 默认种子 20 下止步 Boss 二阶段（GAME_OVER @ 5515 tick） |
| 只站桩开火不移动 | **0 / 22** | 全部阵亡，最晚第 6 波（≈ 2 374–2 724 tick） |

- 站桩必败、禁用位移道具胜率腰斩、标准策略仍有 6 个种子翻车 → 需要走位、弹幕规避与资源（冲刺 / EMP）管理，符合「困难」。
- 数值全部集中在 `02_starter/data/level-config.json`，`03_reference_solution/tools/sync-config.mjs` 生成 `src/config.js`（`--check` 校验一致性），改数值无需读逻辑代码。

### 一个必须说清的细节：跨 V8 版本的定数偏差

规则核心是 **确定性** 的（纯函数 + 自研 32 位 RNG，同一种子在同一运行时内逐 tick 完全一致，见 `Q05` 与 `tests/autoplay.test.mjs`）。但 Boss 二阶段的螺旋弹幕用 `Math.sin / Math.cos` 计算弹道，**不同 V8 版本（Node 22 与 Edge 130+）的三角函数末位 ulp 差异**会在数千 tick、上千发子弹后被放大成不同轨迹：

| 运行时 | 默认种子 20 通关结果（实测） |
| --- | --- |
| Node v22.23.2（`node --test` 定数） | tick **5845** / score **40725** / kills **61** / hp **82**（hpBonus 820，timeBonus 1355） |
| Edge（Chromium，无头 SwiftShader） | tick **5505** / score **53045** / kills **63** / hp **100**（hpBonus 1000，timeBonus 1695） |

两者均 VICTORY、同波次进度（waveClear tick 256 / 743 / 1461 / 2080 / 2885 / Boss 转阶段 3969 完全一致），只在 Boss 二阶段之后分叉。因此 `verify.mjs` 的 Q01 断言「Node 定数精确命中 + 浏览器同种子通关且在容差内（tick ±600、kills ±4、score ±15000）」，`tests/autoplay.test.mjs` 断言 Node 精确定数。这不是不确定性，而是跨引擎浮点实现差异，已在 `requirement.md` NFR-03 与本 README 写明。

---

## 6. 目录结构

```
starport-breakout-threejs/
├── README.md                         本文件
├── LICENSE                           MIT（题目包 + 参考实现全部原创代码）
├── 01_requirement/
│   └── requirement.md                原始需求 → 3 轮需求演进、冲突裁决、FR/NFR、验收对照、术语表、CR 表
├── 02_starter/                       ★ 交给解题 Agent 的起始工程（空壳但可运行）
│   ├── README.md  RUNBOOK.md         起步说明 / 40 分钟工作流（先跑通什么、再做什么）
│   ├── index.html                    空壳页面：黑场 + 「TODO」面板，引 src/main.js
│   ├── src/{core,render,main,config,audio}.js   只有接口签名与 TODO 注释的存根
│   ├── vendor/three.module.min.js    three.js r160（MIT）
│   ├── data/level-config.json        唯一数值真相（全部波次/敌人/武器/计分）
│   ├── docs/{design_spec.md,tokens.json,data_dictionary.md,balance_tables.md}
│   └── reference/{01_title.png,…}    参考成品截图（视觉目标）
├── 03_reference_solution/            ★ 参考成品（可玩）
│   ├── index.html · src/*.js · vendor/three.module.min.js
│   ├── tests/{core.test.mjs,autoplay.test.mjs}      40 项 node:test
│   ├── tools/{sync-config.mjs,playtest-sweep.mjs}  配置同步 / 22 种子试玩扫描
│   └── verify/{verify.mjs,package.json,verify-report.json,screenshots/*.png}
├── 04_rubric/
│   ├── rubric.md                     29 条 V/F/Q/P 验收标准、权重、达标条件、需求映射
│   ├── rubric.json                   同上的机器可读版（供自动评分）
│   └── PLAYTEST_PLAYBOOK.md          ★ Agent 试玩方案（操作说明 / 目标 / 步骤 / 评分 / 报告模板）
└── 05_sources/
    ├── SOURCES_AND_LICENSE.md        来源与授权
    ├── DEVLOG.md                     AI 开发轨迹（设计 → 实现 → 三轮调参 → 测试 → 验收 → 发布）
    └── PLAYTEST_FEEDBACK.md          试玩反馈与难度证据
```

---

## 7. 验收快照（本机实测，2026-12-28）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 单元 / 自动通关测试 | `node --test "tests/*.test.mjs"` | **40 / 40 pass**（core 34 + autoplay 6） |
| 浏览器自动验收 | `cd verify && node verify.mjs` | **29 / 29 pass，加权 100 / 100**（通过线 85） |
| 静默错误 | 同上（两页累计） | pageerror 0，console error 0，外链请求 0 |
| 单局耗时 / 性能 | Q04 | 浏览器内整局自动模拟 ≈ 0.1 s；真实游玩约 97 s |

完整逐条结果见 `03_reference_solution/verify/verify-report.json`（每条含 `id / name / weight / pass / detail`）。

---

## 8. 已知边界与说明

- **不下载浏览器**：`verify.mjs` 只依赖 `playwright-core`，用系统已装的 Edge / Chrome；Linux / macOS 自动尝试常见路径，找不到时用 `CHROME_PATH=` 指定。
- **无头 WebGL**：无头环境通过 `--use-angle=swiftshader --enable-unsafe-swiftshader` 软件光栅化渲染，帧率不代表真实机器。
- **音效**：WebAudio 实时合成（无音频文件），需用户手势解锁；无头环境默认静音，不影响任何断言。
- **跨运行时定数**：见 §5 末尾说明。
- **可改动点**：解题方可自由重命名模块 / 重写渲染，只要满足 29 条 rubric 与 `level-config.json` 的数值语义；推荐保留 `window.__SB__` 测试接口以便自动验收（不是硬性要求，但缺失时 V/F/Q 类需改由人工试玩判定）。

---

## 9. 授权

本题目包（文档、数值、起始工程、参考实现、测试与验收脚本、截图）全部由 AI Agent `codearts-agent` 原创，以 **MIT License** 发布，见 `LICENSE`。
唯一第三方组件：`three.module.min.js`（three.js r160，Copyright © 2010-2023 three.js authors，MIT，详见 `05_sources/SOURCES_AND_LICENSE.md`）。