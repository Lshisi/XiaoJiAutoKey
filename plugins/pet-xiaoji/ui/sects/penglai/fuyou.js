.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "tide.js" as Tide

// 蓬莱招牌一：浮游天地（1:1 对齐官方 signature.png 48 帧：右手撑开海浪油纸伞 -> 踏潮凌空浮游于双侧水翼之间(f16..f36) -> 乘风轻盈落潮收伞）。
var skill = {
    name: '浮游天地',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38] },
        { t: .16,  shiftX:  -6, tilt: -.04, liftY:  0, squash:  .13, gaze:  .15, left: [-40,  18], right: [ 24,   6], angles: [  10], ease: 'easeIn' },
        { t: .34,  shiftX:   0, tilt: -.05, liftY: 42, squash: -.06, gaze:  .20, left: [-48,  -8], right: [ 22, -16], angles: [  -6], ease: 'snap' },
        { t: .54,  shiftX:   8, tilt:  .05, liftY: 48, squash: -.04, gaze: -.18, left: [-46,  -4], right: [ 26, -18], angles: [   8], ease: 'smooth' },
        { t: .72,  shiftX:  -4, tilt: -.04, liftY: 36, squash: -.02, gaze:  .12, left: [-44,   4], right: [ 22, -12], angles: [  -4], ease: 'smooth' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-36,  24], right: [ 24,  18], angles: [  12], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .32 && p < .84 },
    afterPlan: function(ctx) {
        ctx.plan.gazeAimY = (ctx.phase >= .24 && ctx.phase < .76) ? -.26 : 0
        ctx.plan.gazeFocus = (ctx.phase >= .24 && ctx.phase < .76) ? .65 : 0
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .38) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 120, ctx.time, Tide.tideBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .84) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
