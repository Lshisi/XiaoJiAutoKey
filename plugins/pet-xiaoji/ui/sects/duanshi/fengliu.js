.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "breeze.js" as Breeze

// 段氏招牌一：风流云散（1:1 对齐官方 signature.png 48 帧：右手轻展云纹折扇 -> 踏风旋扇卷云(f14..f34) -> 落步清风环散(f38) -> 从容收扇）。
var skill = {
    name: '风流云散',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38] },
        { t: .16,  shiftX: -10, tilt: -.05, liftY:  0, squash:  .12, gaze:  .22, left: [-40,  18], right: [ 26,   8], angles: [  14], ease: 'easeIn' },
        { t: .34,  shiftX:  10, tilt:  .06, liftY: 26, squash: -.06, gaze:  .32, left: [-46,  -8], right: [ 30, -14], angles: [ -22], ease: 'snap' },
        { t: .56,  shiftX:  -8, tilt: -.06, liftY: 32, squash: -.04, gaze: -.24, left: [-48, -12], right: [ 26,  -6], angles: [  28], ease: 'smooth' },
        { t: .76,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .10, left: [-42,  16], right: [ 28,   6], angles: [  -8], ease: 'snap' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-34,  30], right: [ 24,  28], angles: [ -20], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .42 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .74) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 104, ctx.time, Breeze.breezeBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
