.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "frost.js" as Frost

// 刀宗招牌一：孤锋破浪（1:1 对齐官方 signature.png 48 帧：左撤蓄势居合 -> 疾闪横拔一刀破浪(f16..f22) -> 凌空过顶斜斩斩霜(f28..f34) -> 沉稳收刀）。
var skill = {
    name: '孤锋破浪',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-128] },
        { t: .18,  shiftX: -38, tilt: -.10, liftY:  0, squash:  .16, gaze:  .42, left: [-42,  20], right: [ 18,  18], angles: [ -12], ease: 'easeIn' },
        { t: .34,  shiftX: -28, tilt:  .12, liftY:  4, squash: -.03, gaze:  .56, left: [-46,  14], right: [ 22,  10], angles: [  -8], ease: 'snap' },
        { t: .52,  shiftX: -20, tilt: -.08, liftY: 36, squash: -.07, gaze:  .28, left: [-44,  -6], right: [ 18, -32], angles: [-124], ease: 'snap' },
        { t: .66,  shiftX: -12, tilt:  .10, liftY:  0, squash:  .18, gaze:  .44, left: [-46,  18], right: [ 20, -10], angles: [  66], ease: 'snap' },
        { t: .84,  shiftX:  -4, tilt:  .04, liftY:  0, squash:  .07, gaze:  .18, left: [-40,  24], right: [ 22,  10], angles: [  52], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .66 && p < .88 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .65 && p < .76) {
            var d = Math.pow(1 - (p - .65) / .11, 1.4)
            ctx.kin.shiftX += Math.sin((p - .65) * 290) * 6.5 * d
            ctx.kin.squash += .04 * d
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureDustDone && p >= .65) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx + 8, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx + 18, Anatomy.normalScene.groundY - 26, ctx.time, Frost.frostBloom)
            ctx.state.contactMark = { x: ctx.cx + 8, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
