.pragma library
.import "herb.js" as Herb

// 北天药宗连发演练：本草济世（贴合官方 practice.png 翠波药雾：右手托药匣随步轻摆，左手施针挥洒灵草清芬）。
var skill = {
    name: '本草济世',
    ikPoses: [
        { t: 0,    shiftX:  -8, tilt: -.04, liftY:  4, squash: -.01, gaze:  .18, left: [-40,  16], right: [ 28,   8], angles: [   4] },
        { t: .26,  shiftX:  10, tilt:  .05, liftY: 14, squash: -.04, gaze:  .28, left: [-48,  -8], right: [ 30,  -6], angles: [  -8], ease: 'smooth' },
        { t: .52,  shiftX:   4, tilt: -.04, liftY: 18, squash: -.03, gaze: -.20, left: [-46, -12], right: [ 26,   2], angles: [   8], ease: 'smooth' },
        { t: .76,  shiftX: -10, tilt: -.05, liftY:  8, squash: -.01, gaze:  .16, left: [-42,   8], right: [ 28,   4], angles: [  -4], ease: 'smooth' },
        { t: 1,    shiftX:  -8, tilt: -.04, liftY:  4, squash: -.01, gaze:  .18, left: [-40,  16], right: [ 28,   8], angles: [   4], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .22 && p < .42) || (p >= .68 && p < .88) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Herb.herbBloom)
        }
    }
}
