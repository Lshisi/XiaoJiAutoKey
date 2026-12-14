.pragma library
.import "practice.js" as Practice
.import "jingshi.js" as Jingshi
.import "shenghuo.js" as Shenghuo
.import "hanri.js" as Hanri

// 明教正常模式招式总装配：波斯双弯刀（44×16，背挂交叉拔刀，左手寒月刀、右手烈日刀）。
var form = {
    kitId: 'mingjiao-wandao',
    period: 5.6,
    grip: [10, 9.0],
    tip: [41, 2.5],
    scale: .84,
    trailTint: function(i) { return i === 0 ? '#64c8f0' : '#f07b32' },
    contact: { kind: 'wave' },
    resting: {},
    practice: Practice.skill,
    specials: [Jingshi.skill, Shenghuo.skill, Hanri.skill]
}
