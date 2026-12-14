.pragma library
.import "iron.js" as Iron

// 苍云连发演练：擎盾斩刀（贴合官方 practice.png 炽红刀风环斩：左手举盾稳守 -> 右手陌刀斜斩 -> 盾击压进 -> 回身横切）。
var skill = {
    name: '擎盾斩刀',
    ikPoses: [
        { t: 0,    shiftX: -20, tilt: -.04, liftY:  0, squash:  .08, gaze:  .25, left: [-42,  16], right: [ 24,  16], angles: [  -6,  -20] },
        { t: .24,  shiftX: -12, tilt:  .08, liftY:  4, squash:  .04, gaze:  .42, left: [-46,  12], right: [ 28, -16], angles: [ -12,  -58], ease: 'snap' },
        { t: .48,  shiftX:  -6, tilt:  .09, liftY:  0, squash:  .14, gaze:  .45, left: [-44,  16], right: [ 24,  12], angles: [  -4,   34], ease: 'snap' },
        { t: .72,  shiftX: -24, tilt: -.08, liftY: 12, squash: -.04, gaze: -.20, left: [-48,   4], right: [ 24, -24], angles: [ -18,  -96], ease: 'snap' },
        { t: .86,  shiftX: -16, tilt:  .06, liftY:  0, squash:  .14, gaze:  .36, left: [-44,  16], right: [ 26,  12], angles: [  -6,   16], ease: 'snap' },
        { t: 1,    shiftX: -20, tilt: -.04, liftY:  0, squash:  .08, gaze:  .25, left: [-42,  16], right: [ 24,  16], angles: [  -6,  -20], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .22 && p < .36) || (p >= .82 && p < .94) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[1] || ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Iron.ironBloom)
        }
    }
}
