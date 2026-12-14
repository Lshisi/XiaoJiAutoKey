.pragma library
.import "practice.js" as Practice
.import "qiandie.js" as Qiandie
.import "fenghuang.js" as Fenghuang
.import "baizu.js" as Baizu

// 五毒正常模式招式总装配：左手横执虫笛，右手自紫蝶披肩翻折处翩然引蝶。
var form = {
    kitId: 'wudu-chongdi',
    period: 6.0,
    brushHand: 0,
    heldMirror: -1,
    grip: [28, 3.5],
    tip: [4, 3.5],
    scale: .90,
    trailTint: function() { return '#3ad0c4' },
    contact: { kind: 'petal' },
    resting: {
        sleepScale: .90,
        sleepDx: -6,
        sleepDy: 14,
        sleepAngle: 0,
        restDx: -6,
        restY: 356,
        restAmp: 3.5,
        restTiltAmp: 2.5,
        restScale: .90
    },
    practice: Practice.skill,
    specials: [Qiandie.skill, Fenghuang.skill, Baizu.skill]
}
