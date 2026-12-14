.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit
.import "bolts.js" as Bolts

// 唐门招牌一：暴雨梨花针（1:1 对齐官方 signature.png 48 帧：沉身抽弩 -> 跃空悬停高频后坐扫射(f12..f36) -> 轻盈落地收弩）。
var skill = {
    name: '暴雨梨花针',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-130] },
        { t: .14,  shiftX: -14, tilt: -.07, liftY:  0, squash:  .14, gaze:  .25, left: [-40,  22], right: [ 24,  18], angles: [  -8], ease: 'easeIn' },
        { t: .26,  shiftX: -18, tilt: -.05, liftY: 38, squash: -.07, gaze:  .42, left: [-48,  10], right: [ 30,   4], angles: [ -22], ease: 'snap' },
        { t: .40,  shiftX: -20, tilt: -.08, liftY: 46, squash: -.03, gaze:  .48, left: [-50,   4], right: [ 34,  10], angles: [  -2], ease: 'smooth' },
        { t: .54,  shiftX: -18, tilt: -.05, liftY: 44, squash: -.02, gaze:  .45, left: [-48,  12], right: [ 32,  16], angles: [  18], ease: 'smooth' },
        { t: .66,  shiftX: -16, tilt: -.04, liftY: 32, squash:  .00, gaze:  .36, left: [-46,  16], right: [ 28,  12], angles: [   6], ease: 'smooth' },
        { t: .76,  shiftX:  -6, tilt:  .04, liftY:  0, squash:  .16, gaze:  .15, left: [-40,  24], right: [ 24,  20], angles: [  12], ease: 'snap' },
        { t: .88,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .05, left: [-32,  36], right: [ 24,  34], angles: [ -48], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-130], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .74 && p < .92 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .24 && p < .68) {
            // 随官方暴雨梨花针弹幕高频节奏微幅后坐与仰俯点射
            var h = (p - .24) / .44
            var kick = Math.max(0, Math.sin(h * Math.PI * 14))
            ctx.kin.shiftX -= kick * 5.0
            ctx.kin.liftY += Math.sin(h * Math.PI * 14) * 2.5
            ctx.plan.ikHands[1] = [ctx.plan.ikHands[1][0] - kick * 7.5, ctx.plan.ikHands[1][1] - kick * 2.5]
            ctx.plan.angles = [ctx.plan.angles[0] - kick * 6.5]
        }
        ctx.plan.gazeAimY = (p >= .22 && p < .70) ? -.28 : 0
        ctx.plan.gazeFocus = (p >= .22 && p < .70) ? .65 : 0
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, prop = ctx.props[0]
        if (!ctx.state.signatureBloomDone && p >= .34 && prop && prop.tip) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(prop.tip.x, prop.tip.y, ctx.time, Bolts.boltBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .74) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
