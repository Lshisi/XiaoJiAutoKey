.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "thunder.js" as Thunder

// 霸刀招牌一：项王击鼎（1:1 对齐官方 signature.png 48 帧：沉身拔双刀 -> 旋风双斩蓄雷(f12..f26) -> 跃空击鼎引落紫雷风暴(f30..f40) -> 稳立收刀）。
var skill = {
    name: '项王击鼎',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 124,  128] },
        { t: .15,  shiftX: -12, tilt: -.08, liftY:  0, squash:  .14, gaze: -.25, left: [-38,  18], right: [ 34,  20], angles: [ 160,   20], ease: 'easeIn' },
        { t: .30,  shiftX:  12, tilt:  .10, liftY:  8, squash: -.03, gaze:  .36, left: [-40,  16], right: [ 38, -14], angles: [ 146,  -38], ease: 'snap' },
        { t: .46,  shiftX: -12, tilt: -.10, liftY: 16, squash: -.04, gaze: -.36, left: [-40, -16], right: [ 36,  20], angles: [-138,   30], ease: 'snap' },
        { t: .60,  shiftX:   0, tilt:  .00, liftY: 36, squash: -.07, gaze:  .00, left: [-34, -30], right: [ 34, -30], angles: [-110,  -70], ease: 'easeIn' },
        { t: .70,  shiftX:   0, tilt:  .02, liftY:  0, squash:  .18, gaze:  .00, left: [-38,  14], right: [ 36,  14], angles: [ 152,   28], ease: 'snap' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .05, gaze:  .00, left: [-34,  30], right: [ 32,  30], angles: [ 136,   44], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 124,  128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .68 && p < .88 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .68 && p < .79) {
            var d = Math.pow(1 - (p - .68) / .11, 1.4)
            ctx.kin.shiftX += Math.sin((p - .68) * 300) * 7.0 * d
            ctx.kin.squash += .04 * d
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureDustDone && p >= .68) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 106, ctx.time, Thunder.thunderBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
