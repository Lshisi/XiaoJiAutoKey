.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "breeze.js" as Breeze

// 段氏招牌二：一阳指风（左撤摇扇凝气 -> 右手挥扇破出天青一阳指风气束与三重云澜激波环）。
var skill = {
    name: '一阳指风',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38] },
        { t: .18,  shiftX: -50, tilt: -.07, liftY:  0, squash:  .14, gaze:  .56, left: [-42,  18], right: [ 26,   8], angles: [  -8], ease: 'easeIn' },
        { t: .44,  shiftX: -52, tilt: -.09, liftY:  0, squash:  .16, gaze:  .68, left: [-46,  14], right: [ 28,   6], angles: [ -16], ease: 'smooth' },
        { t: .54,  shiftX: -32, tilt:  .10, liftY:  8, squash: -.05, gaze:  .62, left: [-50,  10], right: [ 30,   0], angles: [  46], ease: 'snap' },
        { t: .76,  shiftX: -30, tilt:  .04, liftY:  0, squash:  .10, gaze:  .36, left: [-42,  20], right: [ 28,   8], angles: [  22], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .64 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, pr = ctx.props[0]
        if (!pr) return
        var ox = pr.x + 14, oy = pr.y
        // 凝气环（0.18..0.48，共 4 槽）
        if (p >= .18 && p < .48) {
            var u = (p - .18) / .30
            var op = Rig.smooth(0, .20, u) * (1 - Rig.smooth(.85, 1, u))
            Kit.pushRing(out, ox + 6, oy, 24 - 10 * u, 24 - 10 * u, '#5fb7e6', '#eefaff', 3.2, op * .90)
            Kit.pushStarburst(out, ox + 6, oy, 16 * u, 6 * u, 6, u * 4, '#eefaff', 2.0, op * .92)
        }
        // 一阳指风天青气束 + 三重激波环 + 莲华星（0.46..0.88，共 13 槽）
        if (p >= .46 && p < .88) {
            var f = (p - .46) / .42
            var fOp = 1 - Rig.smooth(.44, 1, f)
            var reach = Rig.smooth(0, .18, f)
            var endX = Kit.mix(ox + 28, 438, reach)
            Kit.pushBeam(out, ox + 4, oy, endX, oy, '#5fb7e6', '#ffffff', 12.0 * (1 - f * .25), fOp * .96)
            Kit.pushBeam(out, ox + 4, oy - 9, endX - 10, oy - 9, '#a3dcff', '#eefaff', 3.8, fOp * .82)
            Kit.pushBeam(out, ox + 4, oy + 9, endX - 10, oy + 9, '#a3dcff', '#eefaff', 3.8, fOp * .82)
            var ts = [.24, .56, .84]
            for (var i = 0; i < ts.length; ++i) {
                var rx = Kit.mix(ox + 16, 430, ts[i])
                var rr = 12 + i * 5 + f * 18
                Kit.pushRing(out, rx, oy, rr * .42, rr, '#5fb7e6', '#eefaff', 2.8, fOp * .86)
            }
            Kit.pushStarburst(out, Math.min(426, endX), oy, 20 + f * 20, 8 + f * 6, 8, f * 1.4, '#eefaff', 2.2, fOp * .92)
            if (!ctx.state.signatureBloomDone && p >= .48) {
                ctx.state.signatureBloomDone = true
                ctx.state.signatureDustDone = true
                ctx.state.glintAt = ctx.time
                ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
                ctx.state.spawnBurst(ox + 12, oy, ctx.time, Breeze.breezeBloom)
            }
        }
    }
}
