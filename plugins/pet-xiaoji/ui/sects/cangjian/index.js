.pragma library
.import "practice.js" as Practice
.import "hegui.js" as Hegui
.import "fenglai.js" as Fenglai
.import "jiuxi.js" as Jiuxi

// 藏剑正常模式招式总装配。
var form = {
    kitId: 'cangjian-shuangjian',
    period: 6.0,
    // 手位按画面编号，正面朝向时 0 是小叽自己的右手，轻重剑共用这一只手。
    brushHand: 0,
    sizes: [[64, 13], [70, 19]],
    grips: [[9.5, 4.0], [9.5, 9.0]],
    tips: [[62, 4.0], [68, 9.0]],
    scales: [.78, .82],
    trailTint: function(i) { return i === 1 ? '#f5a623' : '#ffd84d' },
    contact: { kind: 'wave' },
    resting: {},
    practice: Practice.skill,
    specials: [Hegui.skill, Fenglai.skill, Jiuxi.skill]
}
