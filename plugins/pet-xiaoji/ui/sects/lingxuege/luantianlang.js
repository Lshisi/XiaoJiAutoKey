.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "crimson.js" as Crimson

// 凌雪阁招牌一：乱天狼（1:1 对齐官方 signature.png 48 帧：沉身反手拔双链刃 -> 绯链疾甩右左连切(f12..f28) -> 跃空交叉断雪斩(f33) -> 落地收刃）。
var skill = {
    name: '乱天狼',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 130,   46] },
        { t: .15,  shiftX: -12, tilt: -.08, liftY:  0, squash:  .14, gaze:  .26, left: [-38,  18], right: [ 36,  18], angles: [ 160,   20], ease: 'easeIn' },
        { t: .30,  shiftX:  14, tilt:  .10, liftY:  8, squash: -.03, gaze:  .42, left: [-40,  22], right: [ 42, -12], angles: [ 146,  -38], ease: 'snap' },
        { t: .48,  shiftX: -14, tilt: -.10, liftY: 14, squash: -.04, gaze: -.42, left: [-42, -12], right: [ 38,  22], angles: [-138,   32], ease: 'snap' },
        { t: .60,  shiftX:   0, tilt:  .00, liftY: 36, squash: -.08, gaze:  .00, left: [-34, -30], right: [ 34, -30], angles: [-112,  -68], ease: 'easeIn' },
        { t: .70,  shiftX:   0, tilt:  .02, liftY:  0, squash:  .18, gaze:  .00, left: [-40,  14], right: [ 40,  14], angles: [ 162,   18], ease: 'snap' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-34,  30], right: [ 34,  30], angles: [ 144,   34], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 130,   46], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .68 && p < .88 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .68 && p < .78) {
            var d = Math.pow(1 - (p - .68) / .10, 1.4)
            ctx.kin.shiftX += Math.sin((p - .68) * 300) * 6.5 * d
            ctx.kin.squash += .04 * d
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .68) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 108, ctx.time, Crimson.crimsonBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
