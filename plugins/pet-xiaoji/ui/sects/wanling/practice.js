.pragma library
.import "arrow.js" as Arrow

// 万灵山庄连发演练：引弓逐影（贴合官方 practice.png 金羽流矢：平射蓄劲 -> 轻跃仰射 -> 落地低扫 -> 收弓步稳）。
var skill = {
    name: '引弓逐影',
    ikPoses: [
        { t: 0,    shiftX: -20, tilt: -.06, liftY:  0, squash:  .08, gaze:  .42, left: [-40,  16], right: [ 30,   8], angles: [ 180] },
        { t: .26,  shiftX: -14, tilt: -.04, liftY: 20, squash: -.06, gaze:  .48, left: [-46,   6], right: [ 32,  -4], angles: [ 156], ease: 'snap' },
        { t: .52,  shiftX: -22, tilt: -.08, liftY:  0, squash:  .14, gaze:  .46, left: [-44,  14], right: [ 30,  10], angles: [ 194], ease: 'snap' },
        { t: .78,  shiftX: -28, tilt: -.10, liftY: 10, squash: -.04, gaze:  .52, left: [-48,  10], right: [ 26,   4], angles: [ 174], ease: 'snap' },
        { t: 1,    shiftX: -20, tilt: -.06, liftY:  0, squash:  .08, gaze:  .42, left: [-40,  16], right: [ 30,   8], angles: [ 180], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .24 && p < .40) || (p >= .74 && p < .90) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr) ctx.state.spawnBurst(pr.x + 12, pr.y, ctx.time, Arrow.arrowBloom)
        }
    }
}
