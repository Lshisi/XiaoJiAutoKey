.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit
.import "flame.js" as Flame

// 天策招牌一：龙牙破阵（1:1 对齐官方 signature.png 48 帧：沉身拔枪 -> 右手平刺破敌(f10/f16) -> 高跃过顶巨弧斜劈(f22/f26) -> 重枪顿地精准触地(f30) -> 枪阵冲天稳立(f36/f42)）。

var skill = {
    name: '龙牙破阵',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-112] },
        { t: .12,  shiftX: -24, tilt: -.08, liftY:  0, squash:  .16, gaze:  .30, left: [-40,  18], right: [ 10,  18], angles: [ -16], ease: 'easeIn' },
        { t: .22,  shiftX:  -2, tilt:  .10, liftY:  0, squash: -.03, gaze:  .52, left: [-46,  14], right: [ 28,  10], angles: [ -16], ease: 'snap' },
        { t: .33,  shiftX:  -4, tilt:  .08, liftY:  0, squash:  .02, gaze:  .48, left: [-44,  16], right: [ 26,  12], angles: [ -16], ease: 'smooth' },
        { t: .43,  shiftX:  -8, tilt: -.08, liftY: 42, squash: -.06, gaze:  .20, left: [-46,  10], right: [ 18, -40], angles: [-138], ease: 'snap' },
        { t: .52,  shiftX:  -2, tilt:  .02, liftY: 26, squash: -.03, gaze:  .35, left: [-44,  16], right: [ 28, -26], angles: [ -18], ease: 'easeIn' },
        { t: .62,  shiftX:   4, tilt:  .09, liftY:  0, squash:  .24, gaze:  .28, left: [-46,  18], right: [ 16,  -8], angles: [  82], ease: 'snap' },
        { t: .78,  shiftX:   2, tilt:  .06, liftY:  0, squash:  .12, gaze:  .20, left: [-44,  22], right: [ 16,  -4], angles: [  80], ease: 'smooth' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .05, left: [-34,  34], right: [ 22,  24], angles: [ -28], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-112], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .62 && p < .86 },
    afterPlan: function(ctx) {
        var phase = ctx.phase
        var boost = Math.sin(Math.PI * Kit.clamp((phase - .44) / .18, 0, 1))
        ctx.plan.propBoost = [1 + .10 * boost]
        if (phase >= .22 && phase < .29) {
            ctx.kin.shiftX += Math.sin((phase - .22) * 320) * 4.5 * (1 - (phase - .22) / .07)
        }
        if (phase >= .62 && phase < .73) {
            var decay = Math.pow(1 - (phase - .62) / .11, 1.4)
            ctx.kin.shiftX += Math.sin((phase - .62) * 260) * 8.0 * decay
            ctx.kin.squash += .07 * decay * Math.abs(Math.sin((phase - .62) * 180))
        }
    },
    onStep: function(ctx) {
        Flame.drawSlamImpact(ctx.plan, ctx.cx, ctx.plan.phase, .62, .75, false, 0)
        if (!ctx.state.signatureDustDone && ctx.plan.phase >= .615) {
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx + 10, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx + 10, Anatomy.normalScene.groundY - 22, ctx.time, Flame.flameBloom)
            ctx.state.contactMark = { x: ctx.cx + 10, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
