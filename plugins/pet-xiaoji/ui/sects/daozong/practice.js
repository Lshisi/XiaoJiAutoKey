.pragma library
.import "frost.js" as Frost

// 刀宗连发演练：决云断浪（贴合官方 practice.png 霜蓝双浪斩：沉步平斩 -> 提刀架势 -> 疾步斜削 -> 收刀凛立）。
var skill = {
    name: '决云断浪',
    ikPoses: [
        { t: 0,    shiftX: -24, tilt: -.06, liftY:  0, squash:  .08, gaze:  .32, left: [-40,  20], right: [ 22,  16], angles: [ -12] },
        { t: .22,  shiftX: -12, tilt:  .08, liftY:  6, squash: -.03, gaze:  .46, left: [-46,  14], right: [ 26,  -8], angles: [ -42], ease: 'snap' },
        { t: .46,  shiftX: -18, tilt: -.06, liftY: 20, squash: -.05, gaze:  .22, left: [-44,  -6], right: [ 20, -28], angles: [-114], ease: 'snap' },
        { t: .68,  shiftX: -10, tilt:  .09, liftY:  0, squash:  .14, gaze:  .42, left: [-46,  18], right: [ 24,  10], angles: [  28], ease: 'snap' },
        { t: .84,  shiftX: -28, tilt: -.08, liftY:  4, squash:  .08, gaze:  .36, left: [-42,  16], right: [ 22,   4], angles: [ -18], ease: 'smooth' },
        { t: 1,    shiftX: -24, tilt: -.06, liftY:  0, squash:  .08, gaze:  .32, left: [-40,  20], right: [ 22,  16], angles: [ -12], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .20 && p < .36) || (p >= .68 && p < .84) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Frost.frostBloom)
        }
    }
}
