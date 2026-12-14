.pragma library
.import "practice.js" as Practice
.import "gaoshan.js" as Gaoshan
.import "yangchun.js" as Yangchun
.import "guying.js" as Guying

// 长歌正常模式招式总装配。
var form = {
    kitId: 'changge-guqin',
    period: 6.0,
    grip: [26, 5.0],
    tip: [48, 5.0],
    scale: .96,
    contact: { kind: 'wave' },
    resting: {
        sleepScale: .90,
        sleepDx: -6,
        sleepDy: 14,
        sleepAngle: 0,
        restDx: 0,
        restY: 356,
        restAmp: 3.5,
        restTiltAmp: 2.0,
        restScale: .92
    },
    practice: Practice.skill,
    specials: [Gaoshan.skill, Yangchun.skill, Guying.skill]
}
