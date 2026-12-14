.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit
.import "sunmoon.js" as SunMoon

// 明教招牌一：净世破魔击（1:1 对齐官方 signature.png 48 帧：沉身反手抽双弯刀 -> 烈日右挥(f12) -> 银月左扫(f24) -> 腾空日月十字爆斩(f33) -> 稳立收刀）。
var skill = {
    name: '净世破魔击',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 132,   48] },
        { t: .14,  shiftX: -12, tilt: -.08, liftY:  0, squash:  .14, gaze:  .25, left: [-40,  18], right: [ 36,  20], angles: [ 162,   18], ease: 'easeIn' },
        { t: .28,  shiftX:  16, tilt:  .10, liftY:  6, squash: -.03, gaze:  .42, left: [-44,  24], right: [ 48, -10], angles: [ 146,  -36], ease: 'snap' },
        { t: .46,  shiftX: -16, tilt: -.10, liftY: 12, squash: -.04, gaze: -.42, left: [-48, -12], right: [ 42,  24], angles: [-144,   32], ease: 'snap' },
        { t: .60,  shiftX:   0, tilt:  .00, liftY: 36, squash: -.08, gaze:  .00, left: [-38, -32], right: [ 38, -32], angles: [-112,  -68], ease: 'easeIn' },
        { t: .70,  shiftX:   0, tilt:  .02, liftY:  0, squash:  .18, gaze:  .00, left: [-38,  14], right: [ 38,  14], angles: [ 162,   18], ease: 'snap' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .05, gaze:  .00, left: [-36,  32], right: [ 36,  32], angles: [ 148,   32], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 132,   48], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .68 && p < .88 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .68 && p < .78) {
            var decay = Math.pow(1 - (p - .68) / .10, 1.4)
            ctx.kin.shiftX += Math.sin((p - .68) * 290) * 6.5 * decay
            ctx.kin.squash += .04 * decay
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .68) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 110, ctx.time, SunMoon.sunMoonBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
