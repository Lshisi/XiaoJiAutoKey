.pragma library
.import "thunder.js" as Thunder

// 霸刀连发演练：雪絮刀舞（贴合官方 practice.png 紫电雪絮旋风：长刀左撩 -> 鞘刀右劈 -> 双刀交叉架势 -> 凌空雷斩）。
var skill = {
    name: '雪絮刀舞',
    ikPoses: [
        { t: 0,    shiftX: -10, tilt: -.05, liftY:  0, squash:  .08, gaze:  .20, left: [-38,  20], right: [ 34,  18], angles: [ 156,   22] },
        { t: .22,  shiftX:  10, tilt:  .09, liftY:  6, squash: -.03, gaze:  .38, left: [-40,  22], right: [ 38, -14], angles: [ 142,  -44], ease: 'snap' },
        { t: .46,  shiftX: -12, tilt: -.09, liftY:  8, squash: -.03, gaze: -.38, left: [-38, -14], right: [ 36,  22], angles: [-136,   34], ease: 'snap' },
        { t: .68,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-34,   8], right: [ 34,   8], angles: [-144,  -36], ease: 'easeIn' },
        { t: .84,  shiftX:   0, tilt:  .04, liftY: 20, squash: -.06, gaze:  .18, left: [-38,  14], right: [ 36,  14], angles: [ 154,   24], ease: 'snap' },
        { t: 1,    shiftX: -10, tilt: -.05, liftY:  0, squash:  .08, gaze:  .20, left: [-38,  20], right: [ 34,  18], angles: [ 156,   22], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .20 && p < .36) || (p >= .80 && p < .94) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[beat % 2]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Thunder.thunderBloom)
        }
    }
}
