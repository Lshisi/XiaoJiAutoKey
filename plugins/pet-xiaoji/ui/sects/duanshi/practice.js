.pragma library
.import "breeze.js" as Breeze

// 段氏连发演练：清风折扇（贴合官方 practice.png 扇风羽流：悠然挥扇右扬 -> 轻步回身挑风 -> 优雅旋步 -> 从容收扇）。
var skill = {
    name: '清风折扇',
    ikPoses: [
        { t: 0,    shiftX: -10, tilt: -.04, liftY:  4, squash: -.01, gaze:  .22, left: [-40,  16], right: [ 26,   8], angles: [  12] },
        { t: .26,  shiftX:  10, tilt:  .06, liftY: 16, squash: -.04, gaze:  .36, left: [-46,  -2], right: [ 30,  -8], angles: [ -28], ease: 'snap' },
        { t: .52,  shiftX:   2, tilt: -.05, liftY: 20, squash: -.03, gaze: -.20, left: [-46, -10], right: [ 26,   2], angles: [  32], ease: 'smooth' },
        { t: .76,  shiftX: -12, tilt: -.05, liftY:  8, squash: -.01, gaze:  .26, left: [-42,   8], right: [ 28,   0], angles: [ -16], ease: 'snap' },
        { t: 1,    shiftX: -10, tilt: -.04, liftY:  4, squash: -.01, gaze:  .22, left: [-40,  16], right: [ 26,   8], angles: [  12], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .22 && p < .42) || (p >= .68 && p < .88) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Breeze.breezeBloom)
        }
    }
}
