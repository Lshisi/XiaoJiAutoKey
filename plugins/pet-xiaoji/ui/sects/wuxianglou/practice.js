.pragma library
.import "silk.js" as Silk

// 无相楼连发演练：千机幻戏（贴合官方 practice.png 垂落悬丝星光：提丝偶左右欢跃摇摆，戏影灵动）。
var skill = {
    name: '千机幻戏',
    ikPoses: [
        { t: 0,    shiftX: -10, tilt: -.05, liftY:  4, squash: -.01, gaze:  .20, left: [-40,  14], right: [ 28,   0], angles: [   6] },
        { t: .26,  shiftX:  12, tilt:  .06, liftY: 18, squash: -.05, gaze:  .30, left: [-48,  -8], right: [ 30, -14], angles: [ -14], ease: 'smooth' },
        { t: .52,  shiftX:   2, tilt: -.05, liftY: 22, squash: -.04, gaze: -.22, left: [-46, -10], right: [ 26,  -6], angles: [  16], ease: 'smooth' },
        { t: .76,  shiftX: -12, tilt: -.06, liftY: 10, squash: -.02, gaze:  .18, left: [-42,   6], right: [ 28,  -4], angles: [  -8], ease: 'smooth' },
        { t: 1,    shiftX: -10, tilt: -.05, liftY:  4, squash: -.01, gaze:  .20, left: [-40,  14], right: [ 28,   0], angles: [   6], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .20 && p < .42) || (p >= .66 && p < .88) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Silk.silkBloom)
        }
    }
}
