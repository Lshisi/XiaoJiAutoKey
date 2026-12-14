.pragma library
.import "practice.js" as Practice
.import "gufeng.js" as Gufeng
.import "canglang.js" as Canglang
.import "xingtian.js" as Xingtian

// 刀宗正常模式招式总装配：右手执靛蓝唐横刀(54×12，握点 [10,6]，刀尖 [51,6])。
var form = {
    kitId: 'daozong-hengdao',
    period: 5.6,
    brushHand: 1,
    heldMirror: 1,
    grip: [10, 6],
    tip: [51, 6],
    scale: .84,
    trailTint: function() { return '#4a85e8' },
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
    specials: [Gufeng.skill, Canglang.skill, Xingtian.skill]
}
