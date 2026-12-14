.pragma library
.import "crimson.js" as Crimson

// 凌雪阁连发演练：斩无常（贴合官方 practice.png 绯雪铁链旋风：双刃疾掠右切 -> 旋身左削 -> 低伏交叉蓄势 -> 跃斩破雪）。
var skill = {
    name: '斩无常',
    ikPoses: [
        { t: 0,    shiftX: -10, tilt: -.06, liftY:  0, squash:  .08, gaze:  .25, left: [-38,  20], right: [ 36,  18], angles: [ 158,   22] },
        { t: .22,  shiftX:  12, tilt:  .09, liftY:  6, squash: -.03, gaze:  .42, left: [-40,  22], right: [ 40, -14], angles: [ 142,  -44], ease: 'snap' },
        { t: .46,  shiftX: -12, tilt: -.09, liftY:  8, squash: -.03, gaze: -.42, left: [-40, -14], right: [ 38,  22], angles: [-136,   34], ease: 'snap' },
        { t: .68,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-36,   8], right: [ 36,   8], angles: [-144,  -36], ease: 'easeIn' },
        { t: .84,  shiftX:   0, tilt:  .04, liftY: 20, squash: -.06, gaze:  .20, left: [-40,  14], right: [ 40,  14], angles: [ 160,   20], ease: 'snap' },
        { t: 1,    shiftX: -10, tilt: -.06, liftY:  0, squash:  .08, gaze:  .25, left: [-38,  20], right: [ 36,  18], angles: [ 158,   22], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .20 && p < .36) || (p >= .80 && p < .94) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[beat % 2]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Crimson.crimsonBloom)
        }
    }
}
