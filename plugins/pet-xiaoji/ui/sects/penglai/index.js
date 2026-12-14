.pragma library
.import "practice.js" as Practice
.import "fuyou.js" as Fuyou
.import "mulu.js" as Mulu
.import "zhuchi.js" as Zhuchi

// 蓬莱正常模式招式总装配：右手撑海浪油纸伞(44×38，握点伞柄 [22,30]，伞顶 [22,2])。
var form = {
    kitId: 'penglai-yusan',
    period: 5.8,
    brushHand: 1,
    heldMirror: 1,
    grip: [22, 30],
    tip: [22, 2],
    scale: .90,
    trailTint: function() { return '#4ea8de' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .88,
        sleepDx: -6,
        sleepDy: 10,
        sleepAngle: -18,
        restDx: -4,
        restY: 352,
        restAmp: 3.5,
        restTiltAmp: 3.0,
        restScale: .88,
        restMote: { color: '#4ea8de', accent: '#e0f6ff' }
    },
    practice: Practice.skill,
    specials: [Fuyou.skill, Mulu.skill, Zhuchi.skill]
}
