.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "arrow.js" as Arrow

// 万灵山庄招牌一：白羽流星（1:1 对齐官方 signature.png 48 帧：右手推雕花长弓向右立弓(180°)，跃起悬空三连放箭齐发(f14..f34)，轻盈落地收弓）。
var skill = {
    name: '白羽流星',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22] },
        { t: .16,  shiftX: -20, tilt: -.06, liftY:  0, squash:  .14, gaze:  .40, left: [-40,  16], right: [ 30,   8], angles: [ 180], ease: 'easeIn' },
        { t: .32,  shiftX: -24, tilt: -.08, liftY: 26, squash: -.06, gaze:  .52, left: [-48,   6], right: [ 34,   0], angles: [ 168], ease: 'snap' },
        { t: .50,  shiftX: -22, tilt: -.06, liftY: 34, squash: -.04, gaze:  .55, left: [-46,  10], right: [ 34,   4], angles: [ 180], ease: 'smooth' },
        { t: .68,  shiftX: -26, tilt: -.10, liftY: 28, squash: -.05, gaze:  .52, left: [-50,   8], right: [ 30,   2], angles: [ 188], ease: 'snap' },
        { t: .82,  shiftX:  -6, tilt:  .02, liftY:  0, squash:  .15, gaze:  .18, left: [-38,  22], right: [ 28,  18], angles: [ 180], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .70 && p < .90 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .28 && p < .70) {
            var k = Math.max(0, Math.sin(((p - .28) / .42) * Math.PI * 3))
            ctx.kin.shiftX -= k * 4.5
        }
        ctx.plan.gazeAimY = (p >= .22 && p < .72) ? -.14 : 0
        ctx.plan.gazeFocus = (p >= .22 && p < .72) ? .75 : 0
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureBloomDone && p >= .44) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr) ctx.state.spawnBurst(pr.x + 12, pr.y, ctx.time, Arrow.arrowBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .80) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
