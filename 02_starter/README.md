# 02 · 起始工程（Starter）· 《星港突围 STARPORT BREAKOUT》

> 这是交给**解题者**的起点：一个能打开、能跑、但**没有任何规则逻辑**的空壳工程。
> 你要做的事：按照 `../01_requirement/requirement.md` 与 `docs/design_spec.md`，把 `src/` 里的 TODO 全部实现，做出一个可玩的《星港突围》，并通过 `../04_rubric/rubric.md` 的 29 条验收。

---

## 1. 怎么跑

```bash
cd 02_starter
python -m http.server 8081          # 必须走 http（ES Modules 不允许 file://）
# 打开 http://127.0.0.1:8081/
```

打开后你会看到：深色网格占位画面 + 右侧「任务 / TODO 清单」+ 底部状态行（`three.js r160 · 6 波 / 4 种敌人 / 3 把武器 · 规则核心尚未实现`）。**控制台应零报错**，`window.__SB__.ready === true`。

## 2. 目录

```
02_starter/
├── index.html                空壳页面（占位画布 + TODO 清单）→ 最终要改造成 03 的 HUD + 4 覆盖层结构
├── src/
│   ├── config.js             由 data/level-config.json 自动生成（可直接 import，勿手改）
│   ├── core.js               【存根】规则核心：createGame / beginRun / togglePause / step / snapshot / nextRandom（全是 TODO）
│   ├── render.js             【存根】Three.js 场景骨架（只建了 renderer/scene/camera，其余 TODO）
│   ├── audio.js              【存根】WebAudio 合成音效（TODO）
│   └── main.js               【存根】输入 / 主循环 / HUD / window.__SB__（TODO；目前只画了占位网格）
├── vendor/three.module.min.js   three.js r160（MIT，本地副本，不许换 CDN）
├── data/level-config.json       唯一数值真相（全部波次 / 敌人 / 武器 / 计分 / 掉落）
├── docs/
│   ├── design_spec.md        ★ 接口契约：HUD DOM id、dataset、__SB__、场景清单、音效表、验收钩子
│   ├── tokens.json           设计令牌（颜色 / 字体 / 尺寸 / three 参数）
│   ├── data_dictionary.md    数据字典（配置字段 + state 字段 + events + snapshot）
│   └── balance_tables.md     平衡表（敌人 / Boss 招式 / 武器 / 资源 / 波次 / 计分）
├── reference/                参考成品截图（视觉目标，4 张）
└── RUNBOOK.md                ★ 40 分钟工作流：先做什么、再做什么、怎么自检
```

## 3. 你拥有的 / 你不拥有的

| 已有 | 需要你写 |
| --- | --- |
| 全部数值（`config.js` / `level-config.json`） | `core.js` 里的一切规则（移动、射击、AI、Boss、波次、拾取、计分、胜负） |
| three.js r160 本地库 | `render.js` 的完整场景与 `sync` |
| `docs/` 里的接口契约、数据字典、平衡表、场景清单 | `index.html` 的 HUD 与 4 个覆盖层（id 必须照 `design_spec.md` §2） |
| 4 张参考截图 | `main.js` 的输入 / 主循环 / HUD 同步 / `__SB__` 测试接口 |
| 验收工具 `../03_reference_solution/verify/verify.mjs`（可拿来测自己的实现） | `tests/` 单测（建议 ≥ 30 项）与 `autoplay.js` 机器人 |

> 提示：`../03_reference_solution/verify/verify.mjs` 默认测的是参考成品目录；想测你自己的实现，把 `verify.mjs` 里的 `GAME_PATH` 改成 `/02_starter/index.html` 即可（或把整个 `verify/` 复制到你的工程旁再改路径）。

## 4. 验收（你交付时会被怎么打分）

- 29 条 rubric，满分 100，通过线 85，四条星标必过（V04 / F01 / Q01 / P03）——见 `../04_rubric/rubric.md`；
- 自动脚本：`../03_reference_solution/verify/verify.mjs`（29 条 V/F/Q/P）；
- Agent 试玩：`../04_rubric/PLAYTEST_PLAYBOOK.md`（另一个 Agent 不读源码就能照做并打分）；
- 参考成品在 `../03_reference_solution/`（可玩，同结构；建议**先自己写核心，再对照**）。

## 5. 硬性约束

1. 引擎必须是 **Three.js**（用本地 `vendor/three.module.min.js`），不许换 Canvas2D / 其他库；
2. 零构建、零外链（`verify.mjs` Q06 / F01 会检查）；
3. 数值只能来自 `CONFIG`（`config.js`），不许把平衡数字写死在逻辑里；
4. 规则核心 `core.js` 不得引用 `document` / `window` / `THREE`（要能在 Node 里单测）；
5. 60 Hz 定步长 + 固定种子可复现（`Q05`）。