.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑招牌一：鹤归孤山（山居重剑跨身大斜劈，1:1 对齐官方 signature.png 右上→左下金芒 + 砸地顿帧震屏）。

var skill = {
    name: '鹤归孤山',
    propAttach: [0, 1],
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  42], right: [ 24,  52], angles: [ 52, 128] },
        { t: .15,  shiftX:   4, tilt:  .04, liftY:  0, squash:  .18, gaze:  .15, left: [-38,  28], right: [ 34, -24], angles: [ 52, 232], ease: 'easeIn' },
        { t: .30,  shiftX:   8, tilt: -.09, liftY: 38, squash: -.06, gaze:  .25, left: [-44,  18], right: [ 26, -40], angles: [ 52, 294], ease: 'snap' },
        { t: .40,  shiftX:   8, tilt: -.10, liftY: 42, squash: -.06, gaze:  .25, left: [-46,  16], right: [ 26, -42], angles: [ 52, 298], ease: 'smooth' },
        { t: .47,  shiftX:   0, tilt: -.02, liftY: 18, squash: -.02, gaze:  .05, left: [-46,  14], right: [  8, -38], angles: [ 52, 210], ease: 'easeIn' },
        { t: .55,  shiftX: -10, tilt: -.09, liftY:  0, squash:  .26, gaze: -.25, left: [-48,  10], right: [  4, -30], angles: [ 52, 126], ease: 'snap' },
        { t: .76,  shiftX:  -8, tilt: -.07, liftY:  0, squash:  .14, gaze: -.20, left: [-46,  14], right: [  6, -30], angles: [ 52, 126], ease: 'smooth' },
        { t: .88,  shiftX:  -2, tilt: -.02, liftY:  0, squash:  .04, gaze: -.05, left: [-34,  32], right: [ 16, -30], angles: [ 52, 127], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  42], right: [ 24,  52], angles: [ 52, 128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .56 && p < .84 },
    afterPlan: function(ctx) {
        var phase = ctx.phase
        var hgBoost = Math.sin(Math.PI * Kit.clamp((phase - .40) / .15, 0, 1))
        ctx.plan.propBoost = [1, 1 + .11 * hgBoost]
        if (phase >= .55 && phase < .67) {
            var hDecay = Math.pow(1 - (phase - .55) / .12, 1.4)
            ctx.kin.shiftX += Math.sin((phase - .55) * 240) * 8.5 * hDecay
            ctx.kin.squash += .08 * hDecay * Math.abs(Math.sin((phase - .55) * 160))
        }
    },
    onStep: function(ctx) {
        // 鹤归孤山由官方 signature.png 自带金芒斜劈，这里只补触地横闪与震坑环避免刀光重叠。
        Slash.drawHeavySlash(ctx.plan, ctx.cx, ctx.plan.phase, .41, .55, .67, false)
        if (!ctx.state.signatureDustDone && ctx.plan.phase >= .545) {
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx + 6, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx + 6, Anatomy.normalScene.groundY - 22, ctx.time, Slash.ginkgoBloom)
            ctx.state.contactMark = { x: ctx.cx + 6, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
