.pragma library
.import "star.js" as Star

// 衍天宗连发演练：衍天星灯（贴合官方 practice.png 旋转紫金星环：右手提灯轻引星辉，左手随节拍画诀占星）。
var skill = {
    name: '衍天星灯',
    ikPoses: [
        { t: 0,    shiftX:  -8, tilt: -.04, liftY:  4, squash: -.01, gaze:  .20, left: [-40,  16], right: [ 28,   2], angles: [   4] },
        { t: .26,  shiftX:  10, tilt:  .05, liftY: 16, squash: -.04, gaze:  .30, left: [-46,  -6], right: [ 30, -14], angles: [  -8], ease: 'smooth' },
        { t: .52,  shiftX:   4, tilt: -.04, liftY: 22, squash: -.03, gaze: -.22, left: [-48, -12], right: [ 24,  -6], angles: [  10], ease: 'smooth' },
        { t: .76,  shiftX: -10, tilt: -.05, liftY: 10, squash: -.02, gaze:  .18, left: [-42,   8], right: [ 28,  -4], angles: [  -4], ease: 'smooth' },
        { t: 1,    shiftX:  -8, tilt: -.04, liftY:  4, squash: -.01, gaze:  .20, left: [-40,  16], right: [ 28,   2], angles: [   4], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .22 && p < .42) || (p >= .68 && p < .88) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Star.starBloom)
        }
    }
}
