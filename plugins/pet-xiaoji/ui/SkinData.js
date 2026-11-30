.pragma library
// Legacy runtime frame data; maintenance status: ../design/animation-postmortem.md.
const order = ["cangjian", "chunyang", "tiance", "qixiu", "wanhua", "changge", "shaolin", "wudu", "tangmen", "mingjiao", "gaibang", "cangyun", "badao", "penglai", "lingxuege", "yantianzong", "yaozong", "daozong", "wanling", "duanshi", "wuxianglou"]
const aliases = {"wuxiang": "wuxianglou"}
const skins = {
 "cangjian": {
  "id": "cangjian",
  "name": "藏剑",
  "source": "skins/cangjian/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 288,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "chunyang": {
  "id": "chunyang",
  "name": "纯阳",
  "source": "skins/chunyang/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "tiance": {
  "id": "tiance",
  "name": "天策",
  "source": "skins/tiance/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "qixiu": {
  "id": "qixiu",
  "name": "七秀",
  "source": "skins/qixiu/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "wanhua": {
  "id": "wanhua",
  "name": "万花",
  "source": "skins/wanhua/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "changge": {
  "id": "changge",
  "name": "长歌",
  "source": "skins/changge/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "shaolin": {
  "id": "shaolin",
  "name": "少林",
  "source": "skins/shaolin/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "wudu": {
  "id": "wudu",
  "name": "五毒",
  "source": "skins/wudu/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "tangmen": {
  "id": "tangmen",
  "name": "唐门",
  "source": "skins/tangmen/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "mingjiao": {
  "id": "mingjiao",
  "name": "明教",
  "source": "skins/mingjiao/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "gaibang": {
  "id": "gaibang",
  "name": "丐帮",
  "source": "skins/gaibang/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "cangyun": {
  "id": "cangyun",
  "name": "苍云",
  "source": "skins/cangyun/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "badao": {
  "id": "badao",
  "name": "霸刀",
  "source": "skins/badao/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 264,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "penglai": {
  "id": "penglai",
  "name": "蓬莱",
  "source": "skins/penglai/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 272,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "lingxuege": {
  "id": "lingxuege",
  "name": "凌雪阁",
  "source": "skins/lingxuege/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "yantianzong": {
  "id": "yantianzong",
  "name": "衍天宗",
  "source": "skins/yantianzong/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 264,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "yaozong": {
  "id": "yaozong",
  "name": "北天药宗",
  "source": "skins/yaozong/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "daozong": {
  "id": "daozong",
  "name": "刀宗",
  "source": "skins/daozong/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "wanling": {
  "id": "wanling",
  "name": "万灵山庄",
  "source": "skins/wanling/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "duanshi": {
  "id": "duanshi",
  "name": "段氏",
  "source": "skins/duanshi/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 312,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 },
 "wuxianglou": {
  "id": "wuxianglou",
  "name": "无相楼",
  "source": "skins/wuxianglou/atlas.png",
  "columns": 8,
  "rows": 19,
  "frameWidth": 256,
  "frameHeight": 288,
  "groundY": 256,
  "actions": {
   "idle": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 0,
      "duration": 2600,
      "lift": 0
     },
     {
      "row": 0,
      "column": 1,
      "duration": 250,
      "lift": 0
     },
     {
      "row": 0,
      "column": 2,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 3,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 0,
      "column": 4,
      "duration": 90,
      "lift": 0
     },
     {
      "row": 0,
      "column": 5,
      "duration": 800,
      "lift": 0
     }
    ]
   },
   "practice": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 0,
      "column": 6,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 0,
      "column": 7,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 0,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 1,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 2,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 3,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 4,
      "duration": 170,
      "lift": 0
     },
     {
      "row": 1,
      "column": 5,
      "duration": 170,
      "lift": 0
     }
    ]
   },
   "rest": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 1,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 1,
      "column": 7,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 2,
      "column": 0,
      "duration": 600,
      "lift": 0
     },
     {
      "row": 2,
      "column": 1,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 2,
      "column": 3,
      "duration": 1400,
      "lift": 0
     }
    ]
   },
   "waiting": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 2,
      "column": 4,
      "duration": 700,
      "lift": 0
     },
     {
      "row": 2,
      "column": 5,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 2,
      "column": 6,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 2,
      "column": 7,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 0,
      "duration": 900,
      "lift": 0
     },
     {
      "row": 3,
      "column": 1,
      "duration": 1000,
      "lift": 0
     }
    ]
   },
   "finish": {
    "loopFrom": -1,
    "next": "idle",
    "frames": [
     {
      "row": 3,
      "column": 2,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 3,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 3,
      "column": 4,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 3,
      "column": 5,
      "duration": 280,
      "lift": 0
     },
     {
      "row": 3,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 3,
      "column": 7,
      "duration": 480,
      "lift": 0
     }
    ]
   },
   "pet": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 4,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 4,
      "column": 1,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 4,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 3,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 4,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 4,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "drag": {
    "loopFrom": 1,
    "next": null,
    "frames": [
     {
      "row": 4,
      "column": 6,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 4,
      "column": 7,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 0,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 1,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 2,
      "duration": 220,
      "lift": 56
     },
     {
      "row": 5,
      "column": 3,
      "duration": 220,
      "lift": 56
     }
    ]
   },
   "land": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 5,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 5,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 5,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 5,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 6,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 6,
      "column": 1,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "sleep": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 6,
      "column": 2,
      "duration": 750,
      "lift": 0
     },
     {
      "row": 6,
      "column": 3,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 4,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 5,
      "duration": 850,
      "lift": 0
     },
     {
      "row": 6,
      "column": 6,
      "duration": 800,
      "lift": 0
     },
     {
      "row": 6,
      "column": 7,
      "duration": 850,
      "lift": 0
     }
    ]
   },
   "wake": {
    "loopFrom": -1,
    "next": "latest_state",
    "frames": [
     {
      "row": 7,
      "column": 0,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 7,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 2,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 7,
      "column": 4,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 7,
      "column": 5,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "ready": {
    "loopFrom": -1,
    "next": "practice",
    "frames": [
     {
      "row": 7,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 7,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "look": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 8,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 8,
      "column": 5,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 8,
      "column": 6,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 8,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 9,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 9,
      "column": 1,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "listen": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 9,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 9,
      "column": 3,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 4,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 5,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 9,
      "column": 6,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 9,
      "column": 7,
      "duration": 180,
      "lift": 0
     }
    ]
   },
   "ruffle": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 10,
      "column": 3,
      "duration": 100,
      "lift": 0
     },
     {
      "row": 10,
      "column": 4,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 10,
      "column": 5,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "stretch": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 10,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 10,
      "column": 7,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 0,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 11,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 11,
      "column": 3,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "yawn": {
    "loopFrom": -1,
    "next": "sleep_or_idle",
    "frames": [
     {
      "row": 11,
      "column": 4,
      "duration": 300,
      "lift": 0
     },
     {
      "row": 11,
      "column": 5,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 11,
      "column": 6,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 11,
      "column": 7,
      "duration": 320,
      "lift": 0
     },
     {
      "row": 12,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 12,
      "column": 1,
      "duration": 300,
      "lift": 0
     }
    ]
   },
   "hop": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 12,
      "column": 2,
      "duration": 140,
      "lift": 0
     },
     {
      "row": 12,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 12,
      "column": 4,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 5,
      "duration": 140,
      "lift": 64
     },
     {
      "row": 12,
      "column": 6,
      "duration": 120,
      "lift": 36
     },
     {
      "row": 12,
      "column": 7,
      "duration": 200,
      "lift": 0
     }
    ]
   },
   "waving": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 0,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 13,
      "column": 1,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 2,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 3,
      "duration": 180,
      "lift": 0
     },
     {
      "row": 13,
      "column": 4,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 13,
      "column": 5,
      "duration": 220,
      "lift": 0
     }
    ]
   },
   "walk-left": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 13,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 13,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "walk-right": {
    "loopFrom": 0,
    "next": null,
    "frames": [
     {
      "row": 14,
      "column": 6,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 14,
      "column": 7,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 0,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 1,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 2,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 3,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 4,
      "duration": 110,
      "lift": 0
     },
     {
      "row": 15,
      "column": 5,
      "duration": 110,
      "lift": 0
     }
    ]
   },
   "turn": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 15,
      "column": 6,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 15,
      "column": 7,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 0,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 1,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 2,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 3,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 4,
      "duration": 120,
      "lift": 0
     },
     {
      "row": 16,
      "column": 5,
      "duration": 120,
      "lift": 0
     }
    ]
   },
   "failed": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 16,
      "column": 6,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 16,
      "column": 7,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 0,
      "duration": 200,
      "lift": 0
     },
     {
      "row": 17,
      "column": 1,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 2,
      "duration": 260,
      "lift": 0
     },
     {
      "row": 17,
      "column": 3,
      "duration": 260,
      "lift": 0
     }
    ]
   },
   "review": {
    "loopFrom": -1,
    "next": null,
    "frames": [
     {
      "row": 17,
      "column": 4,
      "duration": 160,
      "lift": 0
     },
     {
      "row": 17,
      "column": 5,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 17,
      "column": 6,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 17,
      "column": 7,
      "duration": 240,
      "lift": 0
     },
     {
      "row": 18,
      "column": 0,
      "duration": 220,
      "lift": 0
     },
     {
      "row": 18,
      "column": 1,
      "duration": 200,
      "lift": 0
     }
    ]
   }
  }
 }
}
