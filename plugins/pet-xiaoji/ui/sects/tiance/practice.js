.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit
.import "flame.js" as Flame

// 天策演练：枪舞傲血（6.0s 对齐官方 practice.png 96 帧赤焰枪圈：右手平刺(f18) -> 过顶回撩横扫(f42) -> 斜上挑刺(f66) -> 高跃重枪精准顿地(f88)）。

var skill = {
    name: '枪舞傲血',
    loopCount: 1,
    ikPoses: [
        { t: 0,    shiftX: -24, tilt: -.06, liftY:  0, squash:  .12, gaze:  .25, left: [-40,  22], right: [ 10,  18], angles: [ -14] },
        { t: .15,  shiftX:  -4, tilt:  .10, liftY:  0, squash:  .06, gaze:  .52, left: [-48,  14], right: [ 28,  10], angles: [ -12], ease: 'snap' },
        { t: .24,  shiftX:  -6, tilt:  .08, liftY:  0, squash:  .04, gaze:  .45, left: [-46,  16], right: [ 26,  12], angles: [ -12], ease: 'smooth' },
        { t: .34,  shiftX: -14, tilt: -.10, liftY:  6, squash:  .06, gaze: -.25, left: [-44,  16], right: [ 20, -36], angles: [-136], ease: 'snap' },
        { t: .44,  shiftX:  -4, tilt:  .11, liftY:  4, squash: -.02, gaze:  .50, left: [-48,  14], right: [ 28,   4], angles: [ -16], ease: 'snap' },
        { t: .54,  shiftX:  -8, tilt:  .07, liftY:  2, squash:  .04, gaze:  .42, left: [-46,  16], right: [ 26,   8], angles: [ -16], ease: 'smooth' },
        { t: .62,  shiftX: -24, tilt: -.07, liftY:  0, squash:  .14, gaze:  .30, left: [-42,  22], right: [ 10,  20], angles: [ -22], ease: 'easeIn' },
        { t: .69,  shiftX:  -4, tilt:  .11, liftY:  4, squash: -.03, gaze:  .55, left: [-48,  12], right: [ 28,  -8], angles: [ -22], ease: 'snap' },
        { t: .78,  shiftX:  -8, tilt: -.08, liftY: 38, squash: -.06, gaze:  .20, left: [-46,  12], right: [ 18, -40], angles: [-136], ease: 'snap' },
        { t: .83,  shiftX:  -2, tilt:  .02, liftY: 22, squash: -.02, gaze:  .32, left: [-44,  16], right: [ 28, -26], angles: [ -18], ease: 'easeIn' },
        { t: .88,  shiftX:   4, tilt:  .09, liftY:  0, squash:  .24, gaze:  .28, left: [-46,  18], right: [ 16,  -8], angles: [  82], ease: 'snap' },
        { t: .95,  shiftX:  -4, tilt:  .04, liftY:  0, squash:  .10, gaze:  .15, left: [-42,  22], right: [ 16,   4], angles: [  36], ease: 'smooth' },
        { t: 1,    shiftX: -24, tilt: -.06, liftY:  0, squash:  .12, gaze:  .25, left: [-40,  22], right: [ 10,  18], angles: [ -14], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .87 && p < .96 },
    afterPlan: function(ctx) {
        var phase = ctx.phase
        var boost = Math.sin(Math.PI * Kit.clamp((phase - .78) / .10, 0, 1))
        ctx.plan.propBoost = [1 + .09 * boost]
        if (phase >= .15 && phase < .20) ctx.kin.shiftX += Math.sin((phase - .15) * 320) * 3.8 * (1 - (phase - .15) / .05)
        if (phase >= .44 && phase < .49) ctx.kin.shiftX += Math.sin((phase - .44) * 320) * 4.2 * (1 - (phase - .44) / .05)
        if (phase >= .88 && phase < .95) {
            var decay = Math.pow(1 - (phase - .88) / .07, 1.3)
            ctx.kin.shiftX += Math.sin((phase - .88) * 380) * 7.2 * decay
            ctx.kin.squash += .06 * decay * Math.abs(Math.sin((phase - .88) * 240))
        }
    },
    onStep: function(ctx) {
        var plan = ctx.plan, state = ctx.state, cx = ctx.cx, time = ctx.time
        Flame.drawSlamImpact(plan, cx, plan.phase, .88, .96, true, .79)
        if (plan.phase >= .875 && state.rainCycle !== plan.cycle) {
            state.rainCycle = plan.cycle
            state.glintAt = time
            state.spawnDust(cx + 10, Anatomy.normalScene.groundY, time)
            state.spawnBurst(cx + 10, Anatomy.normalScene.groundY - 18, time, Flame.flameBloom)
            state.contactMark = { x: cx + 10, y: Anatomy.normalScene.groundY - 4, time: time }
        }
    }
}
