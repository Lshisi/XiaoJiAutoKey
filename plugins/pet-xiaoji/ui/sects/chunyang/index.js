.pragma library
.import "practice.js" as Practice
.import "tajian.js" as Tajian
.import "zhenshanhe.js" as Zhenshanhe
.import "shengtaiji.js" as Shengtaiji

// 纯阳正常模式招式总装配。
var form = {
    kitId: 'chunyang-xianling',
    period: 5.6,
    grip: [20, 8],
    tip: [91, 8],
    scale: .72,
    auraSignatureWindow: 1.35,
    contact: { kind: 'wave', duration: .24 },
    resting: { sleepDy: 14 },
    practice: Practice.skill,
    specials: [Tajian.skill, Zhenshanhe.skill, Shengtaiji.skill]
}
