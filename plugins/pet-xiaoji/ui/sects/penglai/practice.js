.pragma library
.import "tide.js" as Tide

// 蓬莱连发演练：蓬莱伞舞（贴合官方 practice.png 溟海旋涡：撑伞踏潮摇曳 -> 凌空轻跃转伞 -> 顺浪滑翔 -> 优雅落势）。
var skill = {
    name: '蓬莱伞舞',
    ikPoses: [
        { t: 0,    shiftX: -10, tilt: -.05, liftY:  6, squash: -.02, gaze:  .18, left: [-40,  16], right: [ 24,  -2], angles: [  -8] },
        { t: .26,  shiftX:  12, tilt:  .06, liftY: 20, squash: -.05, gaze:  .28, left: [-46,  -2], right: [ 26, -12], angles: [  16], ease: 'smooth' },
        { t: .52,  shiftX:   4, tilt: -.04, liftY: 28, squash: -.04, gaze: -.20, left: [-46, -10], right: [ 22, -16], angles: [ -16], ease: 'smooth' },
        { t: .76,  shiftX: -14, tilt: -.06, liftY: 14, squash: -.02, gaze:  .16, left: [-42,   8], right: [ 26,  -6], angles: [  12], ease: 'smooth' },
        { t: 1,    shiftX: -10, tilt: -.05, liftY:  6, squash: -.02, gaze:  .18, left: [-40,  16], right: [ 24,  -2], angles: [  -8], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .22 && p < .42) || (p >= .68 && p < .88) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Tide.tideBloom)
        }
    }
}
