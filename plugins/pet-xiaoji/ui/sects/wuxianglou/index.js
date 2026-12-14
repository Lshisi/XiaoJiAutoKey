.pragma library
.import "practice.js" as Practice
.import "xuansi.js" as Xuansi
.import "qianjixi.js" as Qianjixi
.import "baixiluo.js" as Baixiluo

// 无相楼正常模式招式总装配：右手提金轮傀儡丝偶(26×44，握点金轮 [13,8]，偶身 [13,36])。
var form = {
    kitId: 'wuxianglou-kuilei',
    period: 5.6,
    brushHand: 1,
    heldMirror: 1,
    grip: [13, 8],
    tip: [13, 36],
    scale: .90,
    trailTint: function() { return '#c474e8' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .88,
        sleepDx: -6,
        sleepDy: 10,
        sleepAngle: -10,
        restDx: -4,
        restY: 350,
        restAmp: 3.5,
        restTiltAmp: 3.0,
        restScale: .88,
        restMote: { color: '#c474e8', accent: '#fce8ff' }
    },
    practice: Practice.skill,
    specials: [Xuansi.skill, Qianjixi.skill, Baixiluo.skill]
}
