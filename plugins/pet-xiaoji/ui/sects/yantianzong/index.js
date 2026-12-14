.pragma library
.import "practice.js" as Practice
.import "guixing.js" as Guixing
.import "qimiao.js" as Qimiao
.import "douzhuan.js" as Douzhuan

// 衍天宗正常模式招式总装配：右手提六棱紫晶魂灯(26×38，握点灯环 [13,5]，灯芯 [13,22])。
var form = {
    kitId: 'yantianzong-hundeng',
    period: 5.6,
    brushHand: 1,
    heldMirror: 1,
    grip: [13, 5],
    tip: [13, 22],
    scale: .90,
    trailTint: function() { return '#a97cff' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .88,
        sleepDx: -6,
        sleepDy: 10,
        sleepAngle: -10,
        restDx: -4,
        restY: 350,
        restAmp: 3.5,
        restTiltAmp: 2.5,
        restScale: .88,
        restMote: { color: '#a97cff', accent: '#fff3c4' }
    },
    practice: Practice.skill,
    specials: [Guixing.skill, Qimiao.skill, Douzhuan.skill]
}
