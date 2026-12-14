.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "iron.js" as Iron

// 苍云招牌三：血怒斩刀（双臂展开爆发猩红血怒气柱 -> 踏步跃起右刀陌刀劈出双道赤金十字裂地刀芒）。
var skill = {
    name: '血怒斩刀',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -14,  128] },
        { t: .18,  shiftX: -24, tilt: -.08, liftY:  0, squash:  .18, gaze:  .25, left: [-46,  14], right: [ 34,  18], angles: [ -12,  -16], ease: 'easeIn' },
        { t: .36,  shiftX: -28, tilt: -.06, liftY: 16, squash: -.06, gaze:  .40, left: [-52,  -8], right: [ 26, -34], angles: [ -28, -124], ease: 'snap' },
        { t: .52,  shiftX: -18, tilt:  .10, liftY:  0, squash:  .18, gaze:  .55, left: [-46,  18], right: [ 26,  10], angles: [  -8,   34], ease: 'snap' },
        { t: .68,  shiftX: -14, tilt:  .06, liftY: 12, squash: -.04, gaze:  .52, left: [-44,  16], right: [ 26, -14], angles: [ -10,  -40], ease: 'snap' },
        { t: .84,  shiftX:  -6, tilt:  .00, liftY:  0, squash:  .08, gaze:  .20, left: [-38,  28], right: [ 30,  22], angles: [ -12,   12], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -14,  128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .68 && p < .88 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .50 && p < .60) {
            var d = Math.pow(1 - (p - .50) / .10, 1.4)
            ctx.kin.shiftX += Math.sin((p - .50) * 300) * 7.0 * d
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        // 血怒爆发双侧赤柱（0.16..0.48，共 6 槽）
        if (p >= .16 && p < .52) {
            var u = (p - .16) / .36
            var op = Rig.smooth(0, .25, u) * (1 - Rig.smooth(.70, 1, u))
            Kit.pushBeam(out, cx - 78, ground, cx - 78, ground - 180 * op, '#d9534f', '#ffd6c2', 11, op * .82)
            Kit.pushBeam(out, cx + 78, ground, cx + 78, ground - 180 * op, '#d9534f', '#ffd6c2', 11, op * .82)
            Kit.pushRing(out, cx, ground, 52 + 64 * u, (52 + 64 * u) * .20, '#d9534f', '#ffd6c2', 3.8, op * .86)
        }
        // 双道赤金十字斩裂刀芒（0.48..0.90，共 10 槽）
        if (p >= .48 && p < .92) {
            var s = (p - .48) / .44
            var op2 = Rig.smooth(0, .14, s) * (1 - Rig.smooth(.58, 1, s))
            var x0 = Math.min(352, cx + 108), y0 = ctx.feetY - 96
            var reach = Rig.smooth(0, .26, s)
            var d1 = 76 * reach
            Kit.pushBeam(out, x0 - d1, y0 - d1 * .72, x0 + d1, y0 + d1 * .72, '#d9534f', '#fff3de', 11 * (1 - s * .25), op2 * .95)
            if (p >= .62) {
                var s2 = (p - .62) / .30
                var r2 = Rig.smooth(0, .28, s2)
                var d2 = 76 * r2
                Kit.pushBeam(out, x0 - d2, y0 + d2 * .72, x0 + d2, y0 - d2 * .72, '#ffb84d', '#ffffff', 10 * (1 - s2 * .25), op2 * .95)
            }
            Kit.pushStarburst(out, x0, y0, 22 + s * 22, 8 + s * 6, 6, s * 1.4, '#ffd6c2', 2.4, op2 * .90)
            Kit.pushRing(out, x0, ground, 34 + 62 * s, (34 + 62 * s) * .20, '#d9534f', '#ffd6c2', 3.6, op2 * .86)
            if (!ctx.state.signatureBloomDone && p >= .52) {
                ctx.state.signatureBloomDone = true
                ctx.state.signatureDustDone = true
                ctx.state.glintAt = ctx.time
                ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
                ctx.state.spawnBurst(x0, y0, ctx.time, Iron.ironBloom)
            }
        }
    }
}
