.pragma library
.import "practice.js" as Practice
.import "dunfei.js" as Dunfei
.import "dunli.js" as Dunli
.import "xuelu.js" as Xuelu

// 苍云正常模式招式总装配：左手持玄甲铁狮盾(28×32)，右手持环首陌刀(48×14)。
var form = {
    kitId: 'cangyun-dundao',
    period: 5.8,
    heldMirror: 1,
    sizes: [[28, 32], [48, 14]],
    grips: [[14, 16], [10, 7]],
    tips: [[14, 2], [46, 7]],
    scales: [.84, .86],
    trailTint: function(i) { return i === 0 ? '#a8b0bc' : '#d9534f' },
    contact: { kind: 'wave' },
    resting: {},
    practice: Practice.skill,
    specials: [Dunfei.skill, Dunli.skill, Xuelu.skill]
}
