.pragma library
.import "practice.js" as Practice
.import "fengliu.js" as Fengliu
.import "yiyang.js" as Yiyang
.import "cangshan.js" as Cangshan

// 段氏正常模式招式总装配：右手执云纹折扇(36×24，握点扇轴 [18,19]，扇顶 [18,3])。
var form = {
    kitId: 'duanshi-zheshan',
    period: 5.6,
    brushHand: 1,
    heldMirror: 1,
    grip: [18, 19],
    tip: [18, 3],
    scale: .90,
    trailTint: function() { return '#5fb7e6' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .88,
        sleepDx: -6,
        sleepDy: 10,
        sleepAngle: -10,
        restDx: -4,
        restY: 354,
        restAmp: 3.0,
        restTiltAmp: 3.0,
        restScale: .88,
        restMote: { color: '#5fb7e6', accent: '#eefaff' }
    },
    practice: Practice.skill,
    specials: [Fengliu.skill, Yiyang.skill, Cangshan.skill]
}
