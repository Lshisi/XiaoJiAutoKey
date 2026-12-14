.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "silk.js" as Silk

// 无相楼招牌一：悬丝戏影（1:1 对齐官方 signature.png 48 帧：右手提金轮丝偶登台 -> 随满屏悬丝霓幕轻跃摇舞(f16..f36) -> 优雅谢幕收偶）。
var skill = {
    name: '悬丝戏影',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20] },
        { t: .16,  shiftX:  -8, tilt: -.05, liftY:  0, squash:  .12, gaze:  .20, left: [-40,  16], right: [ 28,   0], angles: [   6], ease: 'easeIn' },
        { t: .34,  shiftX:  10, tilt:  .06, liftY: 26, squash: -.06, gaze:  .28, left: [-48, -12], right: [ 30, -16], angles: [ -12], ease: 'smooth' },
        { t: .56,  shiftX: -10, tilt: -.06, liftY: 32, squash: -.04, gaze: -.24, left: [-46,  -8], right: [ 26, -12], angles: [  14], ease: 'smooth' },
        { t: .76,  shiftX:   4, tilt:  .04, liftY:  0, squash:  .14, gaze:  .12, left: [-44,  12], right: [ 28,   4], angles: [  -4], ease: 'snap' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-34,  30], right: [ 24,  28], angles: [ -12], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .32 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .52) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 110, ctx.time, Silk.silkBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .74) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
