.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑演练：啸日换剑（6.0s 问水轻剑扎地疾劈带顿帧 -> 啸日切重剑 -> 高跃蓄势跨身大斜劈砸地）。

var skill = {
    name: '啸日换剑',
    loopCount: 1,
    ikPoses: [
        { t: 0,    shiftX:   6, tilt:  .05, liftY:  0, squash:  .10, gaze: -.15, left: [-24, -44], right: [ 36,  24], angles: [  -72, 128] },
        { t: .09,  shiftX: -14, tilt: -.11, liftY:  0, squash:  .16, gaze: -.35, left: [-38,  22], right: [ 50,  -4], angles: [ -206, 128], ease: 'snap' },
        { t: .17,  shiftX: -13, tilt: -.10, liftY:  0, squash:  .10, gaze: -.30, left: [-38,  22], right: [ 50,  -4], angles: [ -206, 128], ease: 'smooth' },
        { t: .26,  shiftX:  12, tilt:  .09, liftY:  6, squash: -.03, gaze:  .25, left: [-24, -44], right: [ 48, -10], angles: [  -78, 128], ease: 'snap' },
        { t: .34,  shiftX:  11, tilt:  .08, liftY:  4, squash:  .00, gaze:  .20, left: [-26, -42], right: [ 46,  -8], angles: [  -80, 128], ease: 'smooth' },
        { t: .41,  shiftX: -12, tilt: -.09, liftY:  0, squash:  .16, gaze: -.25, left: [-40,  20], right: [ 42,  14], angles: [ -202, 128], ease: 'snap' },
        { t: .49,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .10, left: [-32, -22], right: [ 34, -24], angles: [  -84, 232], ease: 'smooth' },
        { t: .62,  shiftX:   6, tilt: -.08, liftY: 36, squash: -.06, gaze:  .20, left: [-42,  20], right: [ 26, -40], angles: [  -84, 294], ease: 'snap' },
        { t: .74,  shiftX:   8, tilt: -.10, liftY: 40, squash: -.06, gaze:  .25, left: [-44,  18], right: [ 26, -42], angles: [  -84, 298], ease: 'smooth' },
        { t: .80,  shiftX:   0, tilt: -.02, liftY: 18, squash: -.02, gaze:  .05, left: [-46,  14], right: [  8, -38], angles: [  -84, 210], ease: 'easeIn' },
        { t: .85,  shiftX: -10, tilt: -.09, liftY:  0, squash:  .25, gaze: -.25, left: [-48,  12], right: [  4, -30], angles: [  -84, 126], ease: 'snap' },
        { t: .93,  shiftX:  -4, tilt: -.03, liftY:  0, squash:  .10, gaze: -.08, left: [-38,  20], right: [ 14, -30], angles: [  -84, 127], ease: 'smooth' },
        { t: 1,    shiftX:   6, tilt:  .05, liftY:  0, squash:  .10, gaze: -.15, left: [-24, -44], right: [ 36,  24], angles: [  -72, 128], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .44 && p < .53) || (p >= .84 && p < .94) },
    afterPlan: function(ctx) {
        var plan = ctx.plan, kin = ctx.kin, phase = ctx.phase
        plan.mountRef = [-84, 128]
        var swOut = 1 - Rig.smooth(.43, .49, phase)
        var swIn = Rig.smooth(.47, .54, phase)
        var lpIn = Rig.smooth(.95, .995, phase)
        var lpOut = 1 - Rig.smooth(.92, .98, phase)
        plan.propAttach = [Math.max(swOut, lpIn), Math.min(swIn, lpOut)]
        var hBoost = Math.sin(Math.PI * Kit.clamp((phase - .74) / .11, 0, 1))
        plan.propBoost = [1, 1 + .10 * hBoost]
        if (phase >= .09 && phase < .15) kin.shiftX += Math.sin((phase - .09) * 320) * 4.0 * (1 - (phase - .09) / .06)
        if (phase >= .85 && phase < .92) {
            var pDecay = Math.pow(1 - (phase - .85) / .07, 1.3)
            kin.shiftX += Math.sin((phase - .85) * 420) * 7.5 * pDecay
            kin.squash += .07 * pDecay * Math.abs(Math.sin((phase - .85) * 260))
        }
    },
    onStep: function(ctx) {
        var plan = ctx.plan, state = ctx.state, cx = ctx.cx, time = ctx.time
        Slash.drawHeavySlash(plan, cx, plan.phase, .74, .85, .93, true)
        if (plan.phase >= .455 && plan.phase < .55 && state.crossCycle !== plan.cycle) {
            state.crossCycle = plan.cycle
            state.glintAt = time
            state.spawnStar(cx + 42, ctx.feetY - 116, time, '#fff5cc', 0)
        }
        if (plan.phase >= .845 && state.rainCycle !== plan.cycle) {
            state.rainCycle = plan.cycle
            state.spawnDust(cx + 6, Anatomy.normalScene.groundY, time)
            state.spawnBurst(cx + 6, Anatomy.normalScene.groundY - 18, time, Slash.ginkgoBloom)
            state.contactMark = { x: cx + 6, y: Anatomy.normalScene.groundY - 4, time: time }
        }
    }
}
