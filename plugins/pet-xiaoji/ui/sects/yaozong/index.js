.pragma library
.import "practice.js" as Practice
.import "qianzhi.js" as Qianzhi
.import "yinguang.js" as Yinguang
.import "lvye.js" as Lvye

// 北天药宗正常模式招式总装配：右手托竹木灵草药匣(32×30，握点 [8,22]，顶缘 [16,6])。
var form = {
    kitId: 'yaozong-yaoxia',
    period: 5.6,
    brushHand: 1,
    heldMirror: 1,
    grip: [8, 22],
    tip: [16, 6],
    scale: .88,
    trailTint: function() { return '#3cb896' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .88,
        sleepDx: -6,
        sleepDy: 10,
        sleepAngle: 0,
        restDx: -4,
        restY: 352,
        restAmp: 3.0,
        restTiltAmp: 2.0,
        restScale: .88,
        restMote: { color: '#3cb896', accent: '#dcfff0' }
    },
    practice: Practice.skill,
    specials: [Qianzhi.skill, Yinguang.skill, Lvye.skill]
}
