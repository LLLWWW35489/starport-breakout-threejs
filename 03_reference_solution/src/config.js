// 本文件由 tools/sync-config.mjs 从 02_starter/data/level-config.json 自动生成，请勿手改。
// 重新生成: node tools/sync-config.mjs
export const CONFIG = {
  "meta": {
    "id": "starport-breakout",
    "title": "星港突围 STARPORT BREAKOUT",
    "version": "1.0.0",
    "defaultSeed": 20,
    "tickRate": 60
  },
  "arena": {
    "minX": -16,
    "maxX": 16,
    "minZ": -9,
    "maxZ": 9
  },
  "player": {
    "maxHp": 100,
    "radius": 0.55,
    "speed": 7.5,
    "startX": 0,
    "startZ": 5.5,
    "hitInvulnTicks": 45,
    "dash": {
      "ticks": 12,
      "speed": 24,
      "cooldownTicks": 90,
      "graceTicks": 6
    },
    "bombs": {
      "start": 2,
      "max": 3,
      "damage": 60,
      "radius": 8,
      "clearRadius": 10,
      "invulnTicks": 60
    },
    "surge": {
      "ticks": 480,
      "damageMul": 1.5
    }
  },
  "weapons": [
    {
      "id": "pulse",
      "name": "脉冲步枪",
      "damage": 10,
      "cooldownTicks": 8,
      "speed": 30,
      "radius": 0.22,
      "lifeTicks": 70,
      "pierce": 0,
      "pellets": 1,
      "spreadRad": 0
    },
    {
      "id": "scatter",
      "name": "裂变霰弹",
      "damage": 8,
      "cooldownTicks": 38,
      "speed": 24,
      "radius": 0.2,
      "lifeTicks": 24,
      "pierce": 0,
      "pellets": 6,
      "spreadRad": 0.3
    },
    {
      "id": "rail",
      "name": "贯穿轨道炮",
      "damage": 45,
      "cooldownTicks": 60,
      "speed": 46,
      "radius": 0.3,
      "lifeTicks": 60,
      "pierce": 3,
      "pellets": 1,
      "spreadRad": 0
    }
  ],
  "switchLockTicks": 8,
  "enemies": {
    "drone": {
      "hp": 24,
      "radius": 0.55,
      "speed": 5.4,
      "score": 100,
      "contactDamage": 10,
      "dropChance": 0.12
    },
    "spitter": {
      "hp": 36,
      "radius": 0.7,
      "speed": 2.6,
      "score": 150,
      "contactDamage": 10,
      "dropChance": 0.25,
      "keepMin": 6,
      "keepMax": 10,
      "fireEveryTicks": 60,
      "firstFireTicks": 45,
      "bulletSpeed": 13,
      "bulletDamage": 12,
      "bulletRadius": 0.25,
      "bulletLifeTicks": 300
    },
    "charger": {
      "hp": 60,
      "radius": 0.8,
      "speed": 3,
      "score": 200,
      "contactDamage": 22,
      "dropChance": 0.4,
      "triggerRange": 8,
      "telegraphTicks": 30,
      "dashTicks": 30,
      "dashSpeed": 24,
      "recoverTicks": 24
    },
    "warden": {
      "hp": 1850,
      "radius": 1.6,
      "speed": 2,
      "phase2Speed": 2.6,
      "score": 2000,
      "contactDamage": 25,
      "phase2At": 0.5,
      "ring": {
        "everyTicks": 90,
        "firstTicks": 90,
        "count": 16,
        "speed": 9.8,
        "damage": 14,
        "radius": 0.3,
        "lifeTicks": 420,
        "spinRad": 0.13
      },
      "summon": {
        "everyTicks": 240,
        "firstTicks": 150,
        "type": "drone",
        "count": 2,
        "maxAlive": 4
      },
      "spiral": {
        "everyTicks": 55,
        "firstTicks": 40,
        "arms": 4,
        "speed": 10.5,
        "damage": 14,
        "radius": 0.3,
        "lifeTicks": 420,
        "stepRad": 0.35
      },
      "phase2Summon": {
        "everyTicks": 180,
        "firstTicks": 120,
        "type": "charger",
        "count": 2,
        "maxAlive": 2
      },
      "aimed": {
        "everyTicks": 150,
        "firstTicks": 60,
        "count": 3,
        "spreadRad": 0.12,
        "speed": 10,
        "damage": 14,
        "radius": 0.3,
        "lifeTicks": 360
      }
    }
  },
  "waves": [
    {
      "id": 1,
      "name": "侦察队",
      "clearBonus": 150,
      "spawns": [
        {
          "t": 0,
          "type": "drone",
          "x": -14,
          "z": -7
        },
        {
          "t": 20,
          "type": "drone",
          "x": 14,
          "z": -7
        },
        {
          "t": 40,
          "type": "drone",
          "x": -14,
          "z": 7
        },
        {
          "t": 60,
          "type": "drone",
          "x": 14,
          "z": 7
        },
        {
          "t": 80,
          "type": "drone",
          "x": 0,
          "z": -8.2
        },
        {
          "t": 240,
          "type": "spitter",
          "x": 0,
          "z": 8.2
        }
      ]
    },
    {
      "id": 2,
      "name": "交叉火",
      "clearBonus": 300,
      "spawns": [
        {
          "t": 0,
          "type": "drone",
          "x": -14,
          "z": -7
        },
        {
          "t": 15,
          "type": "drone",
          "x": 14,
          "z": -7
        },
        {
          "t": 30,
          "type": "drone",
          "x": -14,
          "z": 7
        },
        {
          "t": 45,
          "type": "drone",
          "x": 14,
          "z": 7
        },
        {
          "t": 60,
          "type": "drone",
          "x": -8,
          "z": -8.2
        },
        {
          "t": 75,
          "type": "drone",
          "x": 8,
          "z": -8.2
        },
        {
          "t": 120,
          "type": "spitter",
          "x": -12,
          "z": 8.2
        },
        {
          "t": 180,
          "type": "spitter",
          "x": 12,
          "z": 8.2
        }
      ]
    },
    {
      "id": 3,
      "name": "冲锋队",
      "clearBonus": 450,
      "spawns": [
        {
          "t": 0,
          "type": "drone",
          "x": -14,
          "z": -7
        },
        {
          "t": 20,
          "type": "drone",
          "x": 14,
          "z": -7
        },
        {
          "t": 40,
          "type": "drone",
          "x": -14,
          "z": 7
        },
        {
          "t": 60,
          "type": "drone",
          "x": 14,
          "z": 7
        },
        {
          "t": 90,
          "type": "charger",
          "x": -14,
          "z": 0
        },
        {
          "t": 150,
          "type": "charger",
          "x": 14,
          "z": 0
        },
        {
          "t": 210,
          "type": "spitter",
          "x": -10,
          "z": -8.2
        },
        {
          "t": 240,
          "type": "spitter",
          "x": 10,
          "z": -8.2
        }
      ]
    },
    {
      "id": 4,
      "name": "包围",
      "clearBonus": 600,
      "spawns": [
        {
          "t": 0,
          "type": "drone",
          "x": -14,
          "z": -7
        },
        {
          "t": 15,
          "type": "drone",
          "x": 14,
          "z": -7
        },
        {
          "t": 30,
          "type": "drone",
          "x": -14,
          "z": 7
        },
        {
          "t": 45,
          "type": "drone",
          "x": 14,
          "z": 7
        },
        {
          "t": 60,
          "type": "drone",
          "x": -6,
          "z": -8.2
        },
        {
          "t": 75,
          "type": "drone",
          "x": 6,
          "z": -8.2
        },
        {
          "t": 90,
          "type": "drone",
          "x": -10,
          "z": 0
        },
        {
          "t": 105,
          "type": "drone",
          "x": 10,
          "z": 0
        },
        {
          "t": 120,
          "type": "spitter",
          "x": -13,
          "z": -8.2
        },
        {
          "t": 150,
          "type": "spitter",
          "x": 0,
          "z": 8.2
        },
        {
          "t": 180,
          "type": "spitter",
          "x": 13,
          "z": -8.2
        },
        {
          "t": 220,
          "type": "charger",
          "x": -14,
          "z": 3
        },
        {
          "t": 260,
          "type": "charger",
          "x": 14,
          "z": -3
        }
      ]
    },
    {
      "id": 5,
      "name": "铁壁",
      "clearBonus": 750,
      "spawns": [
        {
          "t": 0,
          "type": "drone",
          "x": -14,
          "z": -7
        },
        {
          "t": 15,
          "type": "drone",
          "x": 14,
          "z": -7
        },
        {
          "t": 30,
          "type": "drone",
          "x": -14,
          "z": 7
        },
        {
          "t": 45,
          "type": "drone",
          "x": 14,
          "z": 7
        },
        {
          "t": 60,
          "type": "drone",
          "x": -8,
          "z": -8.2
        },
        {
          "t": 75,
          "type": "drone",
          "x": 8,
          "z": -8.2
        },
        {
          "t": 100,
          "type": "charger",
          "x": -14,
          "z": 0
        },
        {
          "t": 130,
          "type": "charger",
          "x": 14,
          "z": 0
        },
        {
          "t": 160,
          "type": "charger",
          "x": 0,
          "z": -8.2
        },
        {
          "t": 200,
          "type": "spitter",
          "x": -12,
          "z": 8.2
        },
        {
          "t": 240,
          "type": "spitter",
          "x": 12,
          "z": 8.2
        }
      ]
    },
    {
      "id": 6,
      "name": "守望者",
      "isBossWave": true,
      "clearBonus": 1500,
      "spawns": [
        {
          "t": 60,
          "type": "warden",
          "x": 0,
          "z": -5.5
        }
      ]
    }
  ],
  "intermissionTicks": 180,
  "pickups": {
    "lifeTicks": 600,
    "magnetRadius": 3,
    "magnetSpeed": 6,
    "repairHeal": 24,
    "empCharges": 1,
    "surgeTicks": 480
  },
  "combo": {
    "windowTicks": 180,
    "maxBonus": 4
  },
  "scoring": {
    "timeBonusBase": 7200,
    "timeBonusPerTick": 1,
    "hpBonusPerPoint": 10
  }
};
export default CONFIG;
