.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "star.js" as Star

// 衍天宗招牌一：鬼星开穴（1:1 对齐官方 signature.png 48 帧：右手提紫晶魂灯悬空起卦 -> 顺星轨引连星宿(f14..f34) -> 顿落星阵引爆星光柱(f38) -> 收灯稳立）。
var skill = {
    name: '鬼星开穴',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22] },
        { t: .16,  shiftX:  -6, tilt: -.04, liftY:  0, squash:  .12, gaze:  .18, left: [-40,  16], right: [ 28,   4], angles: [   4], ease: 'easeIn' },
        { t: .36,  shiftX:   6, tilt:  .05, liftY: 26, squash: -.05, gaze:  .28, left: [-46, -12], right: [ 30, -18], angles: [  -6], ease: 'smooth' },
        { t: .58,  shiftX:  -8, tilt: -.05, liftY: 32, squash: -.04, gaze: -.24, left: [-48, -16], right: [ 26, -14], angles: [   8], ease: 'smooth' },
        { t: .78,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .16, gaze:  .00, left: [-44,  12], right: [ 28,   6], angles: [   0], ease: 'snap' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-34,  30], right: [ 24,  28], angles: [ -12], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .64 && p < .88 },
    afterPlan: function(ctx) {
        ctx.plan.gazeAimY = (ctx.phase >= .22 && ctx.phase < .74) ? -.28 : 0
        ctx.plan.gazeFocus = (ctx.phase >= .22 && ctx.phase < .74) ? .68 : 0
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .76) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 120, ctx.time, Star.starBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
