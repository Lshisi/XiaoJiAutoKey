.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 天策共用的烈焰粒子配置与重枪顿地冲击闪线特效。

var flameBloom = {
    count: 10, phase: 0.2, rx: 14, ry: 10, speed: 46, speedAlt: 22, vyScale: 0.55, vyBias: -16,
    colors: ['#e64838', '#ff8c38', '#ffd84d', '#fff6d6'], accent: '#fff8e8',
    life: 0.74, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6
}

// 重枪顿地破阵冲击：横贯炽白闪线 + 地面赤金震坑环（<= 4 槽，避免与官方图集弧线重叠）。
function drawSlamImpact(plan, cx, phase, tPeak, tEnd, withArc, arcStart) {
    var out = plan.strokes, ground = Anatomy.normalScene.groundY - 4
    if (withArc && phase >= arcStart && phase <= tEnd) {
        var uArc = Kit.clamp((phase - arcStart) / (tPeak - arcStart), 0, 1)
        var aFade = Rig.smooth(arcStart, arcStart + .025, phase) * (1 - Rig.smooth(tPeak + .03, tEnd, phase))
        if (aFade > .02) {
            var a0 = -2.35, a1 = Kit.mix(-2.35, 0.55, Math.pow(uArc, .88))
            var pts = Kit.crescentArcPts(cx + 6, ground - 116, 132, 128, a0, a1, 14)
            if (pts.length >= 2) {
                Kit.pushSlashArc(out, pts, '#e04838', '#fff5cc', 13.5 * (1 - .25 * (1 - aFade)), 4.2, aFade * .92)
            }
        }
    }
    if (phase < tPeak - .012 || phase > tEnd) return
    var age = Kit.clamp((phase - (tPeak - .012)) / (tEnd - (tPeak - .012)), 0, 1)
    var burst = 1 - Math.pow(1 - age, 3)
    var fade = 1 - Rig.smooth(.28, 1, age)
    if (fade <= .02) return
    var impX = cx + 10
    if (age < .45) {
        var fOp = 1 - age / .45
        var span = 82 + 94 * burst
        out.push({ d: 'M' + Kit.round1(impX - span) + ' ' + Kit.round1(ground - 2) + 'L' + Kit.round1(impX + span) + ' ' + Kit.round1(ground - 2),
                   width: 5.6 * fOp + 1.5, color: '#fff8e8', opacity: fOp * .96 })
    }
    var r = 30 + 114 * burst
    Kit.pushRing(out, impX, ground, r, r * .20, '#e64838', '#ffe6a3', 5.0 - 2.2 * age, fade * .92)
}
