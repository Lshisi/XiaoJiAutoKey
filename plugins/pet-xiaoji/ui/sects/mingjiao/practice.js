.pragma library
.import "sunmoon.js" as SunMoon

// 明教连发演练：日月连斩（贴合官方 practice.png 烈日银月环切节奏：右刀烈日横斩 -> 左刀寒月回切 -> 双刀架势蓄力 -> 跃斩破阵）。
var skill = {
    name: '日月连斩',
    ikPoses: [
        { t: 0,    shiftX: -10, tilt: -.06, liftY:  0, squash:  .08, gaze:  .25, left: [-38,  22], right: [ 34,  18], angles: [ 156,   22] },
        { t: .22,  shiftX:  10, tilt:  .09, liftY:  6, squash: -.03, gaze:  .42, left: [-40,  24], right: [ 38, -14], angles: [ 142,  -44], ease: 'snap' },
        { t: .46,  shiftX: -12, tilt: -.09, liftY:  8, squash: -.03, gaze: -.42, left: [-38, -14], right: [ 38,  24], angles: [-136,   34], ease: 'snap' },
        { t: .68,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-36,   8], right: [ 36,   8], angles: [-144,  -36], ease: 'easeIn' },
        { t: .82,  shiftX:   0, tilt:  .03, liftY: 22, squash: -.06, gaze:  .20, left: [-38,  14], right: [ 38,  14], angles: [ 160,   20], ease: 'snap' },
        { t: 1,    shiftX: -10, tilt: -.06, liftY:  0, squash:  .08, gaze:  .25, left: [-38,  22], right: [ 34,  18], angles: [ 156,   22], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .20 && p < .36) || (p >= .78 && p < .94) },
    onStep: function(ctx) {
        var p = ctx.plan.phase, beat = Math.floor(p * 3), frac = p * 3 - beat
        var key = ctx.plan.cycle * 6 + beat
        if (frac >= .16 && frac < .28 && ctx.state.practiceShotKey !== key) {
            ctx.state.practiceShotKey = key
            ctx.state.glintAt = ctx.time
            var pr = ctx.props[beat % 2]
            if (pr && pr.tip) ctx.state.spawnBurst(pr.tip.x, pr.tip.y, ctx.time, SunMoon.sunMoonBloom)
        }
    }
}
