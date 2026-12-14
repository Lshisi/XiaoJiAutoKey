.pragma library
.import "practice.js" as Practice
.import "jinzhong.js" as Jinzhong
.import "weituo.js" as Weituo
.import "shizihou.js" as Shizihou

// 少林正常模式招式总装配。
var form = {
    kitId: 'shaolin-chanzhang',
    period: 6.0,
    brushHand: 0,
    grip: [36, 4.5],
    tip: [2, 4.5],
    scale: .78,
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .88,
        sleepDx: -4,
        sleepDy: 14,
        restDx: -2,
        restY: 354,
        restAmp: 3.5,
        restTiltAmp: 2.5,
        restScale: .88
    },
    practice: Practice.skill,
    specials: [Jinzhong.skill, Weituo.skill, Shizihou.skill]
}
