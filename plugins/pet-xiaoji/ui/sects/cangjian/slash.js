.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 藏剑共用的重剑大斜劈打击特效与银杏金叶粒子配置。

var ginkgoBloom = {
    count: 10, phase: 0.16, rx: 14, ry: 10, speed: 48, speedAlt: 22, vyScale: 0.56, vyBias: -16,
    colors: ['#ffd84d', '#f5a623', '#ffe87a', '#fff5cc'], accent: '#fffdf2',
    life: 0.80, lifeAlt: 0.14, kindA: 'ginkgo', kindB: 'star', sizeA: 3.2, sizeB: 2.8
}

// 藏剑重剑大斜劈打击特效（<= 5 槽）：沿右上过顶逆时针斜劈左下，触地引爆横贯刺白冲击闪线与震坑光环。
function drawHeavySlash(plan, cx, phase, tStart, tPeak, tEnd, withArc) {
    if (phase < tStart || phase > tEnd) return
    var out = plan.strokes, ground = Anatomy.normalScene.groundY - 4
    var u = Kit.clamp((phase - tStart) / (tPeak - tStart), 0, 1)
    var fade = Rig.smooth(tStart, tStart + .025, phase) * (1 - Rig.smooth(tPeak + .03, tEnd, phase))
    if (fade <= .02) return
    if (withArc) {
        var a0 = -1.05, a1 = Kit.mix(-1.05, -4.15, Math.pow(u, .88))
        var arc = Kit.crescentArcPts(cx - 10, ground - 118, 128, 134, a0, a1, 14)
        if (arc.length >= 2) {
            Kit.pushSlashArc(out, arc, '#f5921d', '#fffdf2', 14.5 * (1 - .25 * (1 - fade)), 4.6, fade * .94)
        }
    }
    if (phase >= tPeak - .012) {
        var impAge = Kit.clamp((phase - (tPeak - .012)) / (tEnd - (tPeak - .012)), 0, 1)
        var impBurst = 1 - Math.pow(1 - impAge, 3)
        var impFade = 1 - Rig.smooth(.25, 1, impAge)
        var impX = cx + 6
        if (impAge < .45) {
            var flashOp = 1 - impAge / .45
            var span = 84 + 92 * impBurst
            out.push({ d: 'M' + Kit.round1(impX - span) + ' ' + Kit.round1(ground - 2) + 'L' + Kit.round1(impX + span) + ' ' + Kit.round1(ground - 2),
                       width: 5.8 * flashOp + 1.6, color: '#ffffff', opacity: flashOp * .96 })
        }
        var r = 30 + 116 * impBurst
        Kit.pushRing(out, impX, ground, r, r * .21, '#f5921d', '#fffdf2', 5.2 - 2.4 * impAge, impFade * .92)
    }
}
