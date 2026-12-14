.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "qin.js" as Qin

// 长歌演练：平沙落雁（6.0s 对齐官方 practice.png 96 帧五线音波流，古琴横悬胸前，双手交替轻拢慢捻与末段扬袖清音）。

var skill = {
    name: '平沙落雁',
    loopCount: 1,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  2, squash:  .03, gaze:  .00, left: [ 14,  40], right: [-12,  38] },
        { t: .14,  shiftX:  5, tilt:  .05, liftY:  6, squash: -.02, gaze:  .18, left: [ 10,  42], right: [-22,  26], ease: 'smooth' },
        { t: .28,  shiftX: -5, tilt: -.05, liftY:  4, squash:  .03, gaze: -.18, left: [ 16,  38], right: [ -8,  42], ease: 'smooth' },
        { t: .42,  shiftX:  6, tilt:  .06, liftY:  8, squash: -.02, gaze:  .22, left: [  8,  42], right: [-22,  24], ease: 'smooth' },
        { t: .56,  shiftX: -6, tilt: -.06, liftY:  6, squash:  .03, gaze: -.22, left: [ 16,  38], right: [ -8,  42], ease: 'smooth' },
        { t: .70,  shiftX:  4, tilt:  .04, liftY: 10, squash: -.03, gaze:  .15, left: [ 10,  40], right: [-20,  26], ease: 'smooth' },
        { t: .83,  shiftX:  0, tilt:  .00, liftY: 18, squash: -.05, gaze:  .00, left: [-46,  18], right: [ 46,  18], ease: 'snap' },
        { t: .92,  shiftX:  0, tilt:  .00, liftY:  4, squash:  .06, gaze:  .00, left: [-34,  34], right: [ 34,  34], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  2, squash:  .03, gaze:  .00, left: [ 14,  40], right: [-12,  38], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .36 && p < .92 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [Qin.hoverGuqin(phase, cx, feetY, backs[0], true, 0, 82, 0)] : null
    },
    onStep: function(ctx) {
        if (ctx.plan.phase >= .82 && ctx.state.rainCycle !== ctx.plan.cycle) {
            ctx.state.rainCycle = ctx.plan.cycle
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 96, ctx.time, Qin.noteBloom)
        }
    }
}
