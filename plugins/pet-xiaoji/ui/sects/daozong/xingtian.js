.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "frost.js" as Frost

// 刀宗招牌三：行云势（沉身敛息流云聚势 -> 极速拔刀一闪贯屏青白银霜斩线与爆裂刀芒星）。
var skill = {
    name: '行云势',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-128] },
        { t: .18,  shiftX: -48, tilt: -.08, liftY:  0, squash:  .16, gaze:  .52, left: [-40,  20], right: [ 16,  18], angles: [  -6], ease: 'easeIn' },
        { t: .46,  shiftX: -52, tilt: -.10, liftY:  0, squash:  .18, gaze:  .64, left: [-42,  18], right: [ 14,  16], angles: [  -6], ease: 'smooth' },
        { t: .56,  shiftX:  -4, tilt:  .14, liftY:  8, squash: -.05, gaze:  .48, left: [-48,  10], right: [ 20, -16], angles: [ -52], ease: 'snap' },
        { t: .76,  shiftX:  -4, tilt:  .06, liftY:  0, squash:  .10, gaze:  .28, left: [-42,  20], right: [ 20,  -4], angles: [ -28], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .62 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        // 行云聚势环（0.16..0.50，共 4 槽）
        if (p >= .16 && p < .52) {
            var u = (p - .16) / .36
            var op = Rig.smooth(0, .20, u) * (1 - Rig.smooth(.82, 1, u))
            Kit.pushSpiralArc(out, cx, ctx.feetY - 96, 118 - 30 * u, 28, u * 7, u * 7 + 3.4, '#4a85e8', '#e3f1ff', 5.2, op * .86)
            Kit.pushRing(out, cx, ground, 66 - 20 * u, (66 - 20 * u) * .20, '#8ad0ff', '#ffffff', 3.2, op * .82)
        }
        // 拔刀一闪贯屏斩线 + 斩击星爆（0.50..0.90，共 10 槽）
        if (p >= .50 && p < .92) {
            var f = (p - .50) / .42
            var fOp = 1 - Rig.smooth(.44, 1, f)
            var reach = Rig.smooth(0, .18, f)
            var x0 = 36, y0 = 324, x1 = Kit.mix(120, 434, reach), y1 = Kit.mix(298, 174, reach)
            Kit.pushBeam(out, x0, y0, x1, y1, '#4a85e8', '#ffffff', 14.0 * (1 - f * .3), fOp)
            Kit.pushBeam(out, x0 + 18, y0 + 14, x1 - 12, y1 + 14, '#8ad0ff', '#e3f1ff', 4.4, fOp * .82)
            Kit.pushStarburst(out, 266, 238, 28 + f * 26, 9 + f * 8, 8, f * 1.6, '#e3f1ff', 2.4, fOp * .94)
            Kit.pushRing(out, cx, ground, 56 + 74 * f, (56 + 74 * f) * .20, '#4a85e8', '#e3f1ff', 4.0, fOp * .86)
            if (!ctx.state.signatureBloomDone && p >= .54) {
                ctx.state.signatureBloomDone = true
                ctx.state.signatureDustDone = true
                ctx.state.glintAt = ctx.time
                ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
                ctx.state.spawnBurst(266, 238, ctx.time, Frost.frostBloom)
            }
        }
    }
}
