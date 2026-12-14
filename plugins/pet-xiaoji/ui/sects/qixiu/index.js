.pragma library
.import "practice.js" as Practice
.import "mingdong.js" as Mingdong
.import "huixue.js" as Huixue
.import "dienongzu.js" as Dienongzu

// 七秀正常模式招式总装配。
var form = {
    kitId: 'qixiu-chaidie',
    period: 6,
    grip: [14, 8],
    tip: [64, 8],
    scale: .58,
    contact: { kind: 'petal' },
    resting: {},
    restKinematics: function(res, time) {
        res.danceMode = 'rest'
        res.tilt = Math.sin(time * 1.6) * 0.03
    },
    practice: Practice.skill,
    specials: [Mingdong.skill, Huixue.skill, Dienongzu.skill]
}
