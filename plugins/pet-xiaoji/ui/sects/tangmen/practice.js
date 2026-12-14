.pragma library
.import "../../normal/NormalStrokeKit.js" as Kit
.import "bolts.js" as Bolts

// 唐门连发演练：千机连射（4 拍循环战术弩操：低姿平射 -> 轻跃仰射 -> 落地扫射 -> 蓄势双连发，贴合官方 practice.png）。
var skill = {
    name: '千机连射',
    ikPoses: [
        { t: 0,    shiftX: -14, tilt: -.06, liftY:  0, squash:  .08, gaze:  .32, left: [-42,  22], right: [ 28,  14], angles: [  -4] },
        { t: .14,  shiftX: -20, tilt: -.09, liftY:  0, squash:  .12, gaze:  .42, left: [-46,  20], right: [ 22,  12], angles: [ -10], ease: 'snap' },
        { t: .26,  shiftX:  -8, tilt:  .00, liftY: 14, squash: -.04, gaze:  .36, left: [-46,  14], right: [ 28,   4], angles: [ -24], ease: 'smooth' },
        { t: .38,  shiftX:  10, tilt:  .06, liftY: 22, squash: -.06, gaze:  .44, left: [-50,   8], right: [ 26,  -2], angles: [ -32], ease: 'snap' },
        { t: .52,  shiftX:   2, tilt:  .04, liftY:  0, squash:  .14, gaze:  .30, left: [-44,  20], right: [ 30,  16], angles: [  16], ease: 'snap' },
        { t: .68,  shiftX: -18, tilt: -.06, liftY:  0, squash:  .10, gaze:  .38, left: [-46,  18], right: [ 30,  12], angles: [  -8], ease: 'smooth' },
        { t: .82,  shiftX: -30, tilt: -.12, liftY:  8, squash: -.04, gaze:  .48, left: [-50,  12], right: [ 18,   6], angles: [ -16], ease: 'snap' },
        { t: 1,    shiftX: -14, tilt: -.06, liftY:  0, squash:  .08, gaze:  .32, left: [-42,  22], right: [ 28,  14], angles: [  -4], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .34 && p < .48) || (p >= .80 && p < .94) },
    afterPlan: function(ctx) {
        var p = ctx.phase
        ctx.plan.gazeAimY = (p >= .26 && p < .48) ? -.30 : -.08
        ctx.plan.gazeFocus = .65
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, prop = ctx.props[0]
        if (!prop || !prop.tip) return
        var beatIdx = Math.floor(p * 4)
        var beatFrac = p * 4 - beatIdx
        var key = ctx.plan.cycle * 8 + beatIdx
        if (beatFrac >= .16 && beatFrac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(prop.tip.x, prop.tip.y, ctx.time, Bolts.boltBloom)
        }
    }
}
