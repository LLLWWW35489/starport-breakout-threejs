# 05 · 来源与授权（SOURCES & LICENSE）· 《星港突围 STARPORT BREAKOUT》

> 对应客户验收标准 **AC-05「附工程与素材来源及授权说明」**与 rubric **P04**。
> 本包的原则：**除 three.js 库文件外，全部内容 100% 原创、零外部素材、零构建依赖。**

---

## 1. 总表

| 类别 | 内容 | 来源 | 授权 | 备注 |
| --- | --- | --- | --- | --- |
| 游戏引擎库 | `three.module.min.js`（three.js r160，ES Module 构建） | unpkg：`https://unpkg.com/three@0.160.0/build/three.module.min.js`（同文件亦见 jsDelivr `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js`） | **MIT**（three.js authors，2010–2023） | 670 681 字节；SHA-256 `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6`；下载后**本地化**放进 `02_starter/vendor/` 与 `03_reference_solution/vendor/`，页面不访问外网（Q06 / F01 断言） |
| 规则核心 | `src/core.js`（确定性 60 Hz 模拟、RNG、碰撞、AI、Boss、计分） | 原创 | MIT（本包 `LICENSE`） | 零依赖、零 DOM / THREE 引用；自研 32 位 xorshift RNG（`nextRandom`），不用 `Math.random()` |
| 自动试玩机器人 | `src/autoplay.js` | 原创 | MIT | 只读 `state`，输出 `input`；同一份逻辑同时用于 `tests/autoplay.test.mjs`、`?autoplay=1`、`§难度证据` |
| 渲染层 | `src/render.js` | 原创 | MIT | 只用 three.js 内置几何体（Plane / Box / Cone / Icosahedron / Octahedron / Ring / Torus / Sphere）+ 光照 + `InstancedMesh`；无贴图、无模型文件、无 HDR 环境贴图 |
| 音频 | `src/audio.js` | 原创 | MIT | WebAudio **实时合成**（OscillatorNode + 噪声 buffer），无任何音频文件 |
| 入口 / HUD / 输入 | `index.html`、`src/main.js` | 原创 | MIT | HUD 与覆盖层为手写 HTML + CSS；字体使用系统字体栈（`"Segoe UI", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif`），未打包任何字体文件 |
| 数值配置 | `02_starter/data/level-config.json`、`src/config.js`、`src/autoplay.js` 中常量 | 原创 | MIT | 本包设计的全部数值；`config.js` 由 `tools/sync-config.mjs` 自动生成 |
| 文档 | `README.md`、`01_requirement/`、`04_rubric/`、`05_sources/`、`02_starter/*.md`、`docs/` | 原创 | MIT | — |
| 参考截图与验收截图 | `02_starter/reference/*.png`、`03_reference_solution/verify/screenshots/*.png` | 原创（本包 `verify.mjs` 实机截取） | MIT | 1280×720，无头 Edge + SwiftShader 渲染 |
| 测试与验收脚本 | `tests/*.test.mjs`、`tools/*.mjs`、`verify/verify.mjs` | 原创 | MIT | 仅使用 Node 内置 `node:test` / `node:assert` 与 `playwright-core`（npm，Apache-2.0，**未随包分发，`npm install` 自行安装**） |

---

## 2. 第三方组件明细

### 2.1 three.js r160（唯一随包分发的第三方代码）

| 项 | 值 |
| --- | --- |
| 名称 | three.js（WebGL 3D 引擎） |
| 版本 | r160（npm 包 `three@0.160.0`） |
| 文件 | `build/three.module.min.js` |
| 下载 URL | `https://unpkg.com/three@0.160.0/build/three.module.min.js` |
| 大小 | 670 681 字节 |
| SHA-256 | `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6` |
| 版权 | Copyright © 2010-2023 three.js authors |
| 授权 | MIT — https://github.com/mrdoob/three.js/blob/dev/LICENSE |
| 放置位置 | `02_starter/vendor/three.module.min.js`、`03_reference_solution/vendor/three.module.min.js`（两份逐字节相同） |
| 修改 | 未修改，原样使用 |

MIT 许可要求保留版权与许可声明；本包在 `LICENSE` 末尾与本节均保留了 three.js 的版权与 MIT 声明。

### 2.2 开发/验收期工具（不随包分发）

| 工具 | 用途 | 授权 | 是否随包分发 |
| --- | --- | --- | --- |
| Node.js ≥ 18（实测 v22.23.2） | 跑 `node:test`、`tools/*.mjs`、`verify.mjs` | MIT | 否（运行环境） |
| `playwright-core`（`^1.49.0`，实测 1.66.1） | `verify.mjs` 驱动系统 Edge / Chrome | Apache-2.0 | 否：`verify/package.json` 声明依赖，`npm install` 自行安装；`node_modules` 不入库 |
| Microsoft Edge / Google Chrome | `verify.mjs` 与试玩用浏览器 | 专有（系统自带） | 否 |
| Python `http.server` | 本地静态服务器（README 示例） | PSF | 否 |

> 本包**不包含**任何图片素材（PNG/JPG/SVG 图标等）、音频素材（WAV/MP3/OGG）、字体文件、3D 模型、视频、第三方 UI 框架或 CSS 库。所有视觉与声音均由代码在运行时生成。

---

## 3. 原创性声明

1. 游戏名称《星港突围 STARPORT BREAKOUT》、所有敌人名称（无人机 DRONE / 喷吐者 SPITTER / 冲锋者 CHARGER / 守望者 WARDEN）、武器名称（脉冲步枪 PULSE / 裂变霰弹 SCATTER / 贯穿轨道炮 RAIL）、机体代号 VANGUARD-07 均为本包原创命名，不含任何既有 IP 的角色、美术、音乐或文本。
2. 全部代码（`src/*.js`、`tests/*.mjs`、`tools/*.mjs`、`verify/verify.mjs`）为本包在会话中从零编写，没有复制其他项目的代码片段；数值与曲线均为自行设计并经过三轮平衡调参（见 `01_requirement/requirement.md` §2、`DEVLOG.md`）。
3. 全部文档由本包作者撰写；引用的客户需求原文（#15217）仅作「需求来源」的客观转述。
4. 参考截图与验收截图由 `verify.mjs` 在无头 Edge 中实时渲染截取，不含后期合成素材。

---

## 4. 授权（对外）

- **题目包本身**（文档、数值、起始工程、参考实现、测试与验收脚本、截图）：**MIT License**，见根目录 `LICENSE`。
- 被许可方可以自由用于：内部评测、公开仓库分发、二次改编、教学与商业用途；请保留 `LICENSE` 与 three.js 的版权声明。
- 唯一限制：不得移除或替换 three.js 的 MIT 版权声明后声称为自己的作品（MIT 要求保留声明）。

---

## 5. 可复核性（第三方如何验证以上声明）

| 声明 | 复核方法 |
| --- | --- |
| three.js 版本 / 大小 / 哈希 | `node -e "const c=require('crypto'),f=require('fs');const b=f.readFileSync('03_reference_solution/vendor/three.module.min.js');console.log(b.length,c.createHash('sha256').update(b).digest('hex'))"`，对照 §2.1 |
| 无外链 | `node verify.mjs` 的 Q06（`externalRequests.length === 0`）；或打开 DevTools → Network 过滤外部域名 |
| 无外部素材 | 仓库中除 `vendor/three.module.min.js` 与两张目录的 `*.png`（截图）外没有任何二进制资源；`grep -r "http" 03_reference_solution/src` 仅出现注释/无外链 |
| 两份 vendor 相同 | `certutil -hashfile 02_starter\vendor\three.module.min.js SHA256` 与 03 对比（Windows） |
| 代码原创 | 仓库提交历史（AI 开发轨迹见 `DEVLOG.md`） |

---

*编写：codearts-agent · 2026-12-28 · 与题目包 v1.0.0 同步*