.pragma library
.import "practice.js" as Practice
.import "baoyu.js" as Baoyu
.import "zhuiming.js" as Zhuiming
.import "qianjibian.js" as Qianjibian

// 唐门正常模式招式总装配：右手持青钢机关臂弩(38×26，握点 [10,12.5]，箭尖 [37,12.5])，左侧双齿轮固定，右侧墨青披肩随抬臂翻折。
var form = {
    kitId: 'tangmen-qianjinu',
    period: 4.4,
    brushHand: 1,
    heldMirror: 1,
    grip: [10, 12.5],
    tip: [37, 12.5],
    scale: .90,
    trailTint: function() { return '#3d998c' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .78,
        sleepDx: -96,
        sleepDy: -6,
        sleepAngle: -14,
        restDx: -4,
        restY: 354,
        restAmp: 3.0,
        restTiltAmp: 2.2,
        restScale: .82,
        restMote: { color: '#3d998c', accent: '#c8fff5' }
    },
    practice: Practice.skill,
    specials: [Baoyu.skill, Zhuiming.skill, Qianjibian.skill]
}
