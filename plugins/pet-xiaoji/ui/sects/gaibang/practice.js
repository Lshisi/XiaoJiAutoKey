.pragma library
.import "bamboo.js" as Bamboo

// 丐帮连发演练：天下无狗（贴合官方 practice.png 脚下翠绿狂风旋环：低扫右挥 -> 高挑回旋 -> 弓步前刺 -> 稳步收势）。
var skill = {
    name: '天下无狗',
    ikPoses: [
        { t: 0,    shiftX: -20, tilt: -.06, liftY:  0, squash:  .08, gaze:  .25, left: [-40,  22], right: [ 22,  20], angles: [  16] },
        { t: .22,  shiftX:  -6, tilt:  .08, liftY:  6, squash: -.02, gaze:  .44, left: [-48,  14], right: [ 26,  14], angles: [ -12], ease: 'snap' },
        { t: .46,  shiftX: -12, tilt: -.06, liftY: 22, squash: -.05, gaze:  .20, left: [-46,  -8], right: [ 22, -30], angles: [-110], ease: 'snap' },
        { t: .68,  shiftX:  -4, tilt:  .08, liftY:  0, squash:  .16, gaze:  .36, left: [-48,  18], right: [ 22,  10], angles: [  32], ease: 'snap' },
        { t: .84,  shiftX: -24, tilt: -.08, liftY:  6, squash:  .04, gaze:  .30, left: [-44,  12], right: [ 26,   4], angles: [ -24], ease: 'smooth' },
        { t: 1,    shiftX: -20, tilt: -.06, liftY:  0, squash:  .08, gaze:  .25, left: [-40,  22], right: [ 22,  20], angles: [  16], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .20 && p < .36) || (p >= .68 && p < .84) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[0]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, Bamboo.bambooBloom)
        }
    }
}
