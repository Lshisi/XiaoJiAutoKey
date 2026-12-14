.pragma library
.import "practice.js" as Practice
.import "longya.js" as Longya
.import "zhanbafang.js" as Zhanbafang
.import "pofeng.js" as Pofeng

// 天策正常模式招式总装配：右手执红缨长枪（向外突刺/过顶劈砸不穿腹不遮脸），左手策应平衡，右侧战袍随抬臂翻折。
var form = {
    kitId: 'tiance-changqiang',
    period: 6.0,
    brushHand: 1,
    heldMirror: 1,
    grip: [25, 5.0],
    tip: [61, 5.0],
    scale: .84,
    trailTint: function() { return '#e84838' },
    contact: { kind: 'wave' },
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
    specials: [Longya.skill, Zhanbafang.skill, Pofeng.skill]
}
