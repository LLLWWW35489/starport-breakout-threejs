# 数据字典（Data Dictionary）

> 两部分：**A. 配置文件** `02_starter/data/level-config.json`（唯一数值真相）；**B. 运行时状态** `state`（`core.js` 产生、`render.js` / HUD / `verify.mjs` 只读）。

---

## A. `level-config.json`（= `src/config.js` 的 `CONFIG`）

| 路径 | 类型 | 含义 |
| --- | --- | --- |
| `meta.id` / `meta.title` / `meta.version` | string | 标识 `starport-breakout` / 《星港突围 STARPORT BREAKOUT》 / 版本 `1.0.0` |
| `meta.defaultSeed` | int | 默认随机种子 `20`（定数与难度证据都基于它） |
| `meta.tickRate` | int | `60`（Hz） |
| `arena.minX/maxX/minZ/maxZ` | number | 竞技场边界 `-16..16`、`-9..9`（世界单位） |
| `player.maxHp` | number | 100 |
| `player.radius` | number | 0.55 |
| `player.speed` | number | 7.5 单位/秒 |
| `player.startX/startZ` | number | 出生点 `(0, 5.5)` |
| `player.hitInvulnTicks` | int | 受击无敌 45 tick |
| `player.dash.{ticks,speed,cooldownTicks,graceTicks}` | int | 冲刺：12 tick / 24 速 / 冷却 90 tick / 前 6 tick 无敌 |
| `player.bombs.{start,max,damage,radius,clearRadius,invulnTicks}` | int | EMP：起始 2、上限 3、伤害 60（半径 8）、清弹半径 10、无敌 60 tick |
| `player.surge.{ticks,damageMul}` | int/number | 超载 480 tick、伤害 ×1.5 |
| `weapons[]` | array(3) | 每把：`id, name, nameEn, damage, cooldownTicks, speed, radius, lifeTicks, pierce, pellets, spreadRad` |
| `switchLockTicks` | int | 换枪硬直 8 tick |
| `enemies.{drone,spitter,charger,warden}` | object | 见 `balance_tables.md` §1；公共字段：`hp, radius, speed, score, contact, dropChance` |
| `waves[]` | array(6) | 每波：`name, clearBonus, spawns[{t, type, x, z}]`；`t` 为相对本波开始的 tick |
| `intermissionTicks` | int | 180（波间休整 3 秒） |
| `pickups.{lifeTicks,magnetRadius,speed,repairHeal,empCharges,surgeTicks}` | 混合 | 拾取物：寿命 600 tick、磁吸 3.0、飞行速度 6.0、维修 +24、EMP +1、超载 480 tick |
| `combo.{windowTicks,maxBonus}` | int | 连击窗口 180 tick、最高 +4 倍 |
| `scoring.{timeBonusBase,timeBonusPerTick,hpBonusPerPoint}` | int | 7200 / 1 / 10 |

**修改流程**：改 `level-config.json` → `cd 03_reference_solution && node tools/sync-config.mjs` → 跑 `node --test "tests/*.test.mjs"`（定数可能需要更新）。

---

## B. 运行时 `state`

### 顶层

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `seed` / `rngState` | int | 种子 / 当前 RNG 状态（`nextRandom` 原地更新） |
| `tick` | int | 全局累计 tick（VICTORY / GAME_OVER 后仍继续 +1） |
| `phase` | string | `TITLE` \| `PLAYING` \| `INTERMISSION` \| `PAUSED` \| `VICTORY` \| `GAME_OVER` |
| `pausedFrom` | string\|null | 暂停前的 phase |
| `wave` | int | 1..6（TITLE 时为 0） |
| `waveTick` | int | 本波已进行 tick（`startWave` 归零） |
| `spawnCursor` | int | 本波已刷出到 `waves[wave-1].spawns` 的第几项 |
| `intermissionT` | int | 休整倒计时（`<= 0` 时开下一波） |
| `player` | object | 见下 |
| `enemies[]` | array | 存活敌人，见下 |
| `pbullets[]` | array | 玩家子弹 `{x,z,vx,vz,dmg,r,life,pierce,hit,wid}`（`hit` 为已命中 id 集合，供贯穿用） |
| `ebullets[]` | array | 敌方弹幕 `{x,z,vx,vz,dmg,r,life}` |
| `pickups[]` | array | `{id,x,z,type:'repair'\|'emp'\|'surge',life}` |
| `bossId` | int\|null | 当前 Boss 的 `id` |
| `score` / `kills` / `combo` / `comboTimer` | int | 分数 / 击杀数 / 连击层数（0..4）/ 连击剩余 tick |
| `waveBonus` / `timeBonus` / `hpBonus` | number | 通关时的三项加分（`score = 击杀分 + waveBonus + hpBonus + timeBonus`） |
| `stats` | object | `{shots, hits, damageTaken, bombsUsed, dashes, pickups, killsByType:{}, shotsByWeapon:[0,0,0], kills}` |
| `events[]` | array | 本 tick 事件（每 tick 开头清空，**必须在 step 后立刻消费**） |
| `victoryTick` | int\|null | 达成 VICTORY 的 tick |

### `player`

| 字段 | 说明 |
| --- | --- |
| `x,z,r` | 坐标与碰撞半径 |
| `hp,maxHp` | 当前 / 最大生命（可为小数，HUD 显示向上取整） |
| `invuln` | 受击无敌剩余 tick |
| `dashT,dashCd,dashDirX,dashDirZ,graceT` | 冲刺剩余 tick / 冷却 / 方向 / 前摇无敌 |
| `weapon,cd,switchLock` | 当前武器 0/1/2、开火冷却、换枪锁 |
| `bombs,surge` | EMP 剩余颗数、超载剩余 tick |
| `aimX,aimZ` | 归一化瞄准方向（默认 (0,-1) 朝上） |
| `moveX,moveZ` | 最近一次输入方向（-1..1） |
| `alive` | 布尔 |

### `enemies[i]`

| 字段 | 说明 |
| --- | --- |
| `id,type,x,z,vx,vz` | 标识、类型 `drone\|spitter\|charger\|warden`、位置与速度（`vx/vz` 供机器人预判） |
| `hp,maxHp,r` | 生命与碰撞半径 |
| `state,st` | 状态机：`chase` / `tele`（冲锋蓄力）/ `dash`（冲锋中）/ `recover`（硬直）等；`st` 为状态内计时 |
| `dirX,dirZ` | 蓄力 / 冲刺方向 |
| `phase` | 仅 Boss：1 或 2 |
| `t1..t4` | 仅 Boss：环形弹幕 / 召唤无人机 / 二阶段召唤 / 点射的下一触发计时 |
| `age` | 存活 tick |

### `events[i].type`（渲染 / 音频 / 测试消费）

`shoot`（`weapon`）· `hit` · `kill`（`x,z,etype`）· `playerHit`（`x,z`）· `bomb`（`x,z`）· `pickup`（`x,z`）· `dash` · `waveStart`（`wave,name`）· `waveClear`（`wave,bonus`）· `bossPhase`（`phase,x,z`）· `weapon`（`weapon`）· `enemyShoot` · `telegraph` · `victory`（`tick,score,hpBonus,timeBonus`）· `gameOver`

### `snapshot(state)` 返回字段（验收脚本依赖）

`phase, tick, wave, waveTick, hp, maxHp, score, kills, combo, bombs, weapon, surge, px, pz, enemies(数量), ebullets(数量), pbullets(数量), pickups(数量), bossHp, bossMaxHp, bossPhase, stats`

### `<html>` dataset ↔ state 对照

| dataset | 来源 | dataset | 来源 |
| --- | --- | --- | --- |
| `data-phase` | `phase.toLowerCase()` | `data-weapon` | `player.weapon` |
| `data-wave` | `wave` | `data-enemies` | `enemies.length` |
| `data-hp` | `player.hp` | `data-ebullets` | `ebullets.length` |
| `data-score` | `score` | `data-pickups` | `pickups.length` |
| `data-kills` | `kills` | `data-boss` | 有 Boss → `1` |
| `data-combo` | `combo` | `data-boss-hp` | `round(bossHp)` 或空 |
| `data-tick` | `tick` | `data-boss-phase` | `1`/`2` 或空 |
| `data-bombs` | `player.bombs` | `data-phase-label` | `phase` 原样 |