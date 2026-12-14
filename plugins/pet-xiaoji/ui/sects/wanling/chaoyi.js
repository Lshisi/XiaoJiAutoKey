.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "arrow.js" as Arrow

// 万灵山庄招牌二：朝仪万汇（左撤满弓蓄灵 -> 三箭齐发扇形金羽光束穿透长空与音爆灵环）。
var skill = {
    name: '朝仪万汇',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22] },
        { t: .18,  shiftX: -54, tilt: -.08, liftY:  0, squash:  .14, gaze:  .65, left: [-44,  18], right: [ 32,   8], angles: [ 174], ease: 'easeIn' },
        { t: .48,  shiftX: -56, tilt: -.10, liftY:  0, squash:  .18, gaze:  .75, left: [-48,  14], right: [ 34,   6], angles: [ 174], ease: 'smooth' },
        { t: .56,  shiftX: -72, tilt: -.16, liftY: 12, squash: -.06, gaze:  .68, left: [-52,   6], right: [ 24,   0], angles: [ 164], ease: 'snap' },
        { t: .76,  shiftX: -48, tilt: -.06, liftY:  0, squash:  .12, gaze:  .40, left: [-42,  20], right: [ 30,  10], angles: [ 176], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .66 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, pr = ctx.props[0]
        if (!pr) return
        var ox = pr.x + 12, oy = pr.y
        // 蓄灵阶段：弓前金绿聚灵环（0.18..0.52，共 4 槽）
        if (p >= .18 && p < .52) {
            var u = (p - .18) / .34
            var op = Rig.smooth(0, .20, u) * (1 - Rig.smooth(.85, 1, u))
            Kit.pushRing(out, ox + 10, oy, 26 - 12 * u, 32 - 14 * u, '#e0a938', '#fff3c9', 3.4, op * .90)
            Kit.pushStarburst(out, ox + 10, oy, 18 * u, 6 * u, 6, u * 4, '#fff3c9', 2.0, op * .92)
        }
        // 三箭扇形金羽破空（0.49..0.86，共 13 槽）
        if (p >= .49 && p < .88) {
            var f = (p - .49) / .39
            var fOp = 1 - Rig.smooth(.44, 1, f)
            var reach = Rig.smooth(0, .18, f)
            var fan = [-16, 0, 16]
            for (var i = 0; i < fan.length; ++i) {
                var rad = fan[i] * Math.PI / 180
                var len = 215 * reach
                var ex = Math.min(442, ox + Math.cos(rad) * len)
                var ey = Kit.clamp(oy + Math.sin(rad) * len, 64, 392)
                Kit.pushBeam(out, ox + 6, oy, ex, ey, i === 1 ? '#e0a938' : '#a6e6b8', '#ffffff', i === 1 ? 10.5 : 6.2, fOp * .94)
            }
            var rS = 14 + f * 28
            Kit.pushRing(out, ox + 68, oy, rS * .42, rS, '#e0a938', '#fff3c9', 3.2, fOp * .88)
            Kit.pushRing(out, ox + 148, oy, (rS + 6) * .42, rS + 6, '#a6e6b8', '#ffffff', 2.8, fOp * .82)
            Kit.pushStarburst(out, Math.min(426, ox + 195), oy, 20 + f * 20, 8 + f * 6, 8, f * 1.4, '#fff3c9', 2.2, fOp * .92)
            if (!ctx.state.signatureBloomDone && p >= .50) {
                ctx.state.signatureBloomDone = true
                ctx.state.signatureDustDone = true
                ctx.state.glintAt = ctx.time
                ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
                ctx.state.spawnBurst(ox + 16, oy, ctx.time, Arrow.arrowBloom)
            }
        }
    }
}
