.pragma library
.import "practice.js" as Practice
.import "luantianlang.js" as Luantianlang
.import "tiema.js" as Tiema
.import "xuefu.js" as Xuefu

// 凌雪阁正常模式招式总装配：玄铁双链刃(36×12，握点 [8,6]，刃尖 [34,6])。
var form = {
    kitId: 'lingxuege-lianren',
    period: 5.6,
    grip: [8, 6],
    tip: [34, 6],
    scale: .88,
    trailTint: function(i) { return i === 0 ? '#c8d6e8' : '#d63e4a' },
    contact: { kind: 'wave' },
    resting: {},
    practice: Practice.skill,
    specials: [Luantianlang.skill, Tiema.skill, Xuefu.skill]
}
