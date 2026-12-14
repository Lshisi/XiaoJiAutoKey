.pragma library
.import "practice.js" as Practice
.import "xiangwang.js" as Xiangwang
.import "sankong.js" as Sankong
.import "xichuang.js" as Xichuang

// 霸刀正常模式招式总装配：左手执雪絮长刀(48×14)，右手执紫金鞘刀(44×12)。
var form = {
    kitId: 'badao-shuangdao',
    period: 5.6,
    heldMirror: 1,
    sizes: [[48, 14], [44, 12]],
    grips: [[10, 7], [9, 6]],
    tips: [[46, 7], [42, 6]],
    scales: [.82, .82],
    trailTint: function(i) { return i === 0 ? '#efe6ff' : '#9b6bff' },
    contact: { kind: 'wave' },
    resting: {},
    practice: Practice.skill,
    specials: [Xiangwang.skill, Sankong.skill, Xichuang.skill]
}
