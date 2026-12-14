.pragma library
.import "practice.js" as Practice
.import "kanglong.js" as Kanglong
.import "bangda.js" as Bangda
.import "xiaozi.js" as Xiaozi

// 丐帮正常模式招式总装配：右手执翠竹打狗棒(58×11，握点 [20,5.5]，棒尖 [55,5.5])。
var form = {
    kitId: 'gaibang-dagoubang',
    period: 5.6,
    brushHand: 1,
    heldMirror: 1,
    grip: [20, 5.5],
    tip: [55, 5.5],
    scale: .84,
    trailTint: function() { return '#6fa83b' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .86,
        sleepDx: -6,
        sleepDy: 14,
        sleepAngle: 0,
        restDx: -4,
        restY: 356,
        restAmp: 3.5,
        restTiltAmp: 2.0,
        restScale: .86
    },
    practice: Practice.skill,
    specials: [Kanglong.skill, Bangda.skill, Xiaozi.skill]
}
