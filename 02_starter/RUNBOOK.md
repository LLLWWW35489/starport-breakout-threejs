# RUNBOOK · 40 分钟工作流（从空壳到可验收）

> 目标：按顺序做完 8 步，得到「能通关 + 能过 29 条 rubric」的实现。每一步都给了**自检方法**。
> 建议先读 `docs/design_spec.md`（接口契约）与 `docs/data_dictionary.md`（字段名），写代码时放在旁边对照。

---

## 第 0 步（2 分钟）· 确认环境

```bash
cd 02_starter
python -m http.server 8081
# 打开 http://127.0.0.1:8081/ ：看到占位网格 + TODO 清单，控制台无报错
node --version      # ≥ 18（跑单测用）
```

## 第 1 步（5 分钟）· `core.js`：状态 + 移动 + 瞄准 + 开火

1. `createGame(seed)`：按 `data_dictionary.md §B` 建出完整 `state`（`phase:'TITLE'`，`player` 字段齐全，`stats` 归零）。
2. `beginRun(st)`：`phase='PLAYING'`、`wave=1`、`waveTick=0`、`spawnCursor=0`，并 `startWave(st, 1)`。
3. `step(st, input)` 的骨架（`design_spec` 的 5 步顺序）；先只写 `updatePlayer`：
   - 计时器 `invuln/graceT/dashCd/cd/switchLock/surge` 递减；
   - `moveX/moveZ` 归一化 → `x += moveX*speed/60`，把 `x,z` clamps 在 `[minX+r, maxX−r]`；
   - `aimX/aimZ` 归一化；
   - 开火：`p.cd<=0 && input.fire` → 生成 `pbullets`（`speed/60` 每 tick 位移，`life--`），`p.cd = weapon.cooldownTicks`，`stats.shots++`、`shotsByWeapon[weapon]++`，push `{type:'shoot', weapon}`。

**自检**：Node 里 `import {createGame,beginRun,step} from './src/core.js'`，`step(st,{moveX:1})` 60 次后 `st.player.x ≈ 7.5`。

## 第 2 步（8 分钟）· 敌人 + 波次

1. `startWave(st, n)`：`wave=n`、`waveTick=0`、`spawnCursor=0`、`phase='PLAYING'`、push `{type:'waveStart', wave, name}`。
2. 每 tick 按 `waves[n-1].spawns[spawnCursor].t <= waveTick` 刷出（`x,z` 在 `spawns[i]` 里）→ `makeEnemy(st, type, x, z)`。
3. 敌人 AI：
   - `drone`：朝玩家 5.4 速直线逼近；
   - `spitter`：保持 6–10 距离（远了靠近、近了后退）并切向绕圈；`nextFire` 到 0 → 朝玩家射 1 发（`bulletSpeed 13`、`bulletDamage 12`…）→ 重置 60；
   - `charger`：距离 ≤ 8 → `state='tele'`（30 tick，`dirX/dirZ` 锁定指向玩家，push `telegraph`）→ `'dash'` 30 tick @ 24 速 → `'recover'` 24 tick。
4. 清波判定：`spawnCursor >= spawns.length && enemies.length === 0` → `score += clearBonus; waveBonus += clearBonus; push waveClear` → 最后一波 `finishVictory`，否则 `phase='INTERMISSION'; intermissionT = 180`。
5. `INTERMISSION` 分支：`intermissionT--`，到 0 → `startWave(wave+1)`。

**自检**：`beginRun(st)` 后 `step(st,{fire:true,aimX:0,aimZ:-1})` 跑到 `waveClear` 事件出现，`st.wave` 变成 2。

## 第 3 步（5 分钟）· 伤害与死亡

- 玩家子弹 × 敌人：圆碰撞（`hypot2(dx,dz) < b.r + e.r`），命中 `e.hp -= dmg`（超载 ×1.5），`b.hit` 记录已命中 id 以支持贯穿（`pierce` 次后销毁），`stats.hits++`；
- 敌人 / 敌弹 × 玩家：`player.invuln<=0 && graceT<=0 && dashT<=0` 才结算；`hp -= dmg; invuln = 45; stats.damageTaken += dmg; push playerHit`；`hp<=0` → `phase='GAME_OVER'; push gameOver`；
- 击杀：`score += def.score * (1 + combo)`；`kills++`；`stats.killsByType[type]++`；`combo = min(combo+1, 4); comboTimer = 180`；掉落按 `dropChance`；Boss 必掉三件且推进 Boss 死亡结算。

**自检**：故意不移动让无人机撞你 → `hp` 掉 10 且 45 tick 内不再掉；hp 归零 → `phase==='GAME_OVER'`。

## 第 4 步（5 分钟）· 冲刺 / 三武器 / EMP / 拾取 / Boss

- 冲刺：`input.dash && dashT<=0 && dashCd<=0` → `dashT=12; graceT=6; dashCd=90; 方向 = 输入移动方向（无输入则 aim）; stats.dashes++; push dash`；
- 换枪：`input.weapon !== weapon && switchLock<=0` → `weapon = w; switchLock=8; cd = max(cd,8); push weapon`；三把武器成长见 `balance_tables.md §3`（霰弹循环 6 个弹丸，轨道炮 `pierce=3`）；
- EMP：`input.bomb && bombs>0`（**一次按键只消耗一颗**）→ `bombs--; stats.bombsUsed++; invuln=60`；清掉半径 `clearRadius` 内 `ebullets`；半径 `radius` 内敌人 `-damage`；push `bomb`；
- 拾取物：磁吸半径内飞向玩家；接触生效；`life--`；`stats.pickups++`；`push pickup`；
- Boss：`phase2At (0.5)` 判定 → `phase=2`，`push bossPhase`；二阶段才跑 `spiral / aimed / phase2Summon`；`speed` 换 `phase2Speed`。

**自检**：`jump('boss2')` 类似状态：`bossPhase===2 && bossHp<=925`。

## 第 5 步（6 分钟）· `index.html` HUD + `main.js`（输入 / 循环 / HUD 同步 / `__SB__`）

- 照 `docs/design_spec.md §2` 写 HUD 与 4 个覆盖层（id 一个都不能错）；`§3` 的 18 个 dataset 每帧写入；
- `main.js`：rAF 定步长循环（`acc += dt; while (acc >= 1/60 && guard < 8) tick(step(state, input))`）；`manual=1` 时关闭自动步进；
- 输入：键鼠 → `input{moveX,moveZ,aimX,aimZ,fire,dash,bomb,weapon}`；鼠标用 `Raycaster.setFromCamera(ndc, camera)` 与 `Plane(y=0)` 求交 → 方向；
- `window.__SB__`：照 `design_spec.md §4`；`jump(name)` 按同节定义实现；`jump` 后调用 `stage.clearEffects()`。

**自检**：`http://127.0.0.1:8081/?manual=1` 打开控制台：`__SB__.snapshot()` 有值；`__SB__.start()` 后 `data-phase="playing"`。

## 第 6 步（4 分钟）· `render.js` 与 `audio.js`

- 场景按 `design_spec.md §5` 清单搭（颜色 / 形状双编码很关键：V04 靠截图像素色相统计）；
- `sync(st)` 只读 state：玩家位置/朝向、敌人池（Map by id，多退少补）、两个 `InstancedMesh` 的 count 与矩阵（`instanceMatrix.needsUpdate = true`，玩家子弹用 `setColorAt` 并置 `instanceColor.needsUpdate = true`）、拾取物、特效环；
- `handleEvents(events)`：消费 `kill/bomb/playerHit/bossPhase/pickup` 生成扩散环；`stage.sync` 只做视觉，不改 state。

## 第 7 步（3 分钟）· 单测 + 验收

```bash
# 在 03_reference_solution 同级写你自己的 tests/，至少覆盖：
#   RNG 确定性 / 移动边界 / 开火冷却 / 三武器差异 / 冲刺冷却与无敌 / EMP 一次一颗 / 波次 180 tick 休整 /
#   拾取物 / 计分四项 / Boss 二阶段 / 整局自动通关（默认种子）
node --test "tests/*.test.mjs"
```

拿**参考实现**自检验收（推荐）：

```bash
cd 03_reference_solution/verify && node verify.mjs          # 应 29/29
# 测自己的实现：把 verify.mjs 的 GAME_PATH 改成 '/02_starter/index.html'（并保持同结构目录）
```

## 第 8 步（2 分钟）· 提交前 checklist

- [ ] `node --test` 全绿；
- [ ] `verify.mjs` 29/29，加权 100（至少 ≥ 85 且 V04 / F01 / Q01 / P03 全过）；
- [ ] 页面无外链：Network 里只有 `127.0.0.1`；
- [ ] 三个场景截图正常：`?scene=wave3`（红/紫/琥珀同屏）、`?scene=boss2`（Boss 二阶段）、`?scene=victory`；
- [ ] 默认种子（20）整局机器人通关：`?autoplay=1` 看一遍；
- [ ] `core.js` 没有引用 `window/document/THREE`（可 Node 单测）。

---

## 常见坑（参考实现踩过的，帮你省 20 分钟）

| 坑 | 现象 | 解法 |
| --- | --- | --- |
| `events` 每 tick 被清空 | 渲染没播到击杀特效 | `step()` 后立刻 `stage.handleEvents(state.events)` |
| `bombReq` 没有一次性清零 | 按一次 X 连放两颗 EMP | `tickOnce` 里 `step` 之后无条件 `bombReq = false` |
| 换枪在冷却中反复切 | 一直开不出火 | 记住 `weaponReq`，直到 `player.weapon === weaponReq` 才清空；或加 `cd<=1` 才切 |
| 用 `Math.random()` | 同种子结果不同（Q05 失败） | 用 `nextRandom(st)` |
| `plane` 交点在相机背后 | 瞄准方向反了 | `Raycaster` + `Plane(new Vector3(0,1,0), 0)`，交点减玩家坐标 |
| 无头浏览器没有 GPU | WebGL 报错 / 黑屏 | 启动参数 `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`（`verify.mjs` 已带） |
| `file://` 打开 | 控制台 CORS / MIME 错误 | 必须 `http://` |
| 把平衡数字写死在逻辑里 | 改 `level-config.json` 不生效 | 一律读 `CONFIG.*` |