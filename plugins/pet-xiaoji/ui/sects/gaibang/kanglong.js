.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit
.import "bamboo.js" as Bamboo

// 丐帮招牌一：亢龙有悔（1:1 对齐官方 signature.png 48 帧：沉身马步挥棒引气 -> 昂首跃起龙腾弧扫(f16..f28) -> 落地贯掌顿棒炸出翠龙劲波(f34) -> 稳立收棒）。
var skill = {
    name: '亢龙有悔',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-120] },
        { t: .15,  shiftX: -18, tilt: -.08, liftY:  0, squash:  .15, gaze:  .30, left: [-40,  18], right: [ 26,  24], angles: [  18], ease: 'easeIn' },
        { t: .32,  shiftX:  -4, tilt:  .08, liftY: 22, squash: -.06, gaze:  .42, left: [-48,  -6], right: [ 26, -24], angles: [ -54], ease: 'snap' },
        { t: .50,  shiftX: -12, tilt: -.06, liftY: 38, squash: -.07, gaze:  .25, left: [-44, -22], right: [ 20, -36], angles: [-118], ease: 'smooth' },
        { t: .66,  shiftX:   2, tilt:  .10, liftY:  0, squash:  .18, gaze:  .45, left: [-50,  16], right: [ 18,  -6], angles: [  74], ease: 'snap' },
        { t: .82,  shiftX:   8, tilt:  .05, liftY:  0, squash:  .08, gaze:  .22, left: [-44,  22], right: [ 24,   8], angles: [  68], ease: 'smooth' },
        { t: .92,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .03, gaze:  .05, left: [-34,  34], right: [ 24,  28], angles: [ -32], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-120], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .66 && p < .88 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .66 && p < .76) {
            var decay = Math.pow(1 - (p - .66) / .10, 1.4)
            ctx.kin.shiftX += Math.sin((p - .66) * 280) * 7.0 * decay
            ctx.kin.squash += .04 * decay
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureDustDone && p >= .65) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx + 12, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx + 12, Anatomy.normalScene.groundY - 24, ctx.time, Bamboo.bambooBloom)
            ctx.state.contactMark = { x: ctx.cx + 12, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
