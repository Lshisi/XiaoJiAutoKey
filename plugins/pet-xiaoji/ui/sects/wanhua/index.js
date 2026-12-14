.pragma library
.import "practice.js" as Practice
.import "moyun.js" as Moyun
.import "chunni.js" as Chunni
.import "yushi.js" as Yushi

// 万花正常模式招式总装配。
var form = {
    kitId: 'wanhua-hanmo',
    period: 5.6,
    brushHand: 0,
    grip: [14.5, 27],
    tip: [3, .5],
    tail: [23, 47],
    scale: .88,
    writingScale: .68,
    trailInk: true,
    contact: { kind: 'ink' },
    resting: {
        sleepScale: .92,
        sleepDx: -4,
        sleepDy: 18,
        sleepAngle: -64,
        restDx: -4,
        restY: 356,
        restAmp: 3.5,
        restAngle: -64,
        restTiltAmp: 3.5,
        restScale: .9,
        restMote: { color: '#cda6f5', accent: '#fff9ff' }
    },
    practice: Practice.skill,
    specials: [Moyun.skill, Chunni.skill, Yushi.skill]
}
