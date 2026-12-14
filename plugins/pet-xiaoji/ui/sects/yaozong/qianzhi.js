.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "herb.js" as Herb

// 北天药宗招牌一：千枝绽蕊（1:1 对齐官方 signature.png 48 帧：右手托起灵草药匣 -> 轻跃舒臂催生漫天灵叶绽放(f18..f36) -> 落地绽开翡翠药露阵(f39) -> 稳立收匣）。
var skill = {
    name: '千枝绽蕊',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20] },
        { t: .16,  shiftX:  -6, tilt: -.04, liftY:  0, squash:  .12, gaze:  .16, left: [-40,  16], right: [ 28,   8], angles: [   4], ease: 'easeIn' },
        { t: .36,  shiftX:   6, tilt:  .05, liftY: 24, squash: -.05, gaze:  .24, left: [-48, -12], right: [ 30, -12], angles: [  -6], ease: 'smooth' },
        { t: .60,  shiftX:  -6, tilt: -.04, liftY: 32, squash: -.04, gaze: -.20, left: [-48, -16], right: [ 28, -16], angles: [   6], ease: 'smooth' },
        { t: .78,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .16, gaze:  .00, left: [-44,  12], right: [ 28,   6], angles: [   0], ease: 'snap' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-34,  30], right: [ 24,  28], angles: [ -12], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .46 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .76) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 108, ctx.time, Herb.herbBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
