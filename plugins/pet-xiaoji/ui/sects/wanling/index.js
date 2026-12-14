.pragma library
.import "practice.js" as Practice
.import "baiyu.js" as Baiyu
.import "chaoyi.js" as Chaoyi
.import "yingfeng.js" as Yingfeng

// 万灵山庄正常模式招式总装配：右手推雕花长弓(26×48，握点弓把 [7,24]，弓梢 [7,4]，180° 弓背朝右张弦)。
var form = {
    kitId: 'wanling-changgong',
    period: 5.6,
    brushHand: 1,
    heldMirror: 1,
    grip: [7, 24],
    tip: [7, 4],
    scale: .86,
    trailTint: function() { return '#e0a938' },
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .84,
        sleepDx: -6,
        sleepDy: 12,
        sleepAngle: 90,
        restDx: -4,
        restY: 354,
        restAmp: 3.0,
        restTiltAmp: 2.0,
        restScale: .84,
        restMote: { color: '#e0a938', accent: '#fff3c9' }
    },
    practice: Practice.skill,
    specials: [Baiyu.skill, Chaoyi.skill, Yingfeng.skill]
}
