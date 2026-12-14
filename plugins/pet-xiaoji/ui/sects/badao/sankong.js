.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "thunder.js" as Thunder

// 霸刀招牌二：散流霞（敛刀化紫霞雾步凌空掠影，左右紫粉霞云轻纱旋舞与星芒残影流转）。
var skill = {
    name: '散流霞',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 124,  128] },
        { t: .18,  shiftX: -16, tilt: -.10, liftY: 20, squash: -.06, gaze: -.36, left: [-32,  14], right: [ 30,  16], angles: [ 156,   24], ease: 'snap' },
        { t: .46,  shiftX:  16, tilt:  .10, liftY: 34, squash: -.06, gaze:  .42, left: [-34,  -4], right: [ 32,  -8], angles: [ 148,  -34], ease: 'smooth' },
        { t: .72,  shiftX:  -8, tilt: -.06, liftY: 22, squash: -.04, gaze: -.20, left: [-34,  10], right: [ 32,  10], angles: [ 156,   24], ease: 'smooth' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .00, left: [-34,  28], right: [ 30,  28], angles: [ 136,   44], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 124,  128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .22 && p < .82 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .14 || p > .92) return
        var env = Rig.smooth(.14, .26, p) * (1 - Rig.smooth(.76, .92, p))
        if (env <= .02) return
        var cy = ctx.feetY - 104, spin = p * 14
        // 紫霞雾带双螺旋 + 霞云折波 + 星屑（共 9 槽）
        Kit.pushSpiralArc(out, cx, cy + 20, 134, 34, spin, spin + 3.6, '#9b6bff', '#efe6ff', 7.4, env * .90)
        Kit.pushSpiralArc(out, cx, cy - 22, 118, 28, spin + 2.4, spin + 5.8, '#d46bff', '#ffffff', 5.8, env * .86)
        Kit.pushRing(out, cx, ground, 60 + 58 * env, (60 + 58 * env) * .20, '#9b6bff', '#efe6ff', 4.0, env * .86, 'rgba(155,107,255,0.16)')
        Kit.pushStarburst(out, cx - 92, cy - 24, 14 * env, 5 * env, 4, p * 4, '#efe6ff', 2.0, env * .90)
        Kit.pushStarburst(out, cx + 92, cy - 12, 14 * env, 5 * env, 4, -p * 4, '#d6b3ff', 2.0, env * .90)
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, Thunder.thunderBloom)
        }
    }
}
