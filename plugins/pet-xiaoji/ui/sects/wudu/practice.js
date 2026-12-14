.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "spirit.js" as Spirit

// 五毒演练：碧蝶引灵（6.0s 对齐官方 practice.png 96 帧双环紫翠蝶带，左手吹笛轻摇、右手交替引蝶并在末段轻跃绽灵）。

var skill = {
    name: '碧蝶引灵',
    loopCount: 1,
    ikPoses: [
        { t: 0,    shiftX: -2, tilt: -.03, liftY:  2, squash:  .03, gaze:  .15, left: [-22, -10], right: [ 38,  16], angles: [-174] },
        { t: .18,  shiftX:  6, tilt:  .06, liftY: 12, squash: -.03, gaze:  .32, left: [-20, -12], right: [ 54, -12], angles: [-168], ease: 'smooth' },
        { t: .36,  shiftX: -6, tilt: -.06, liftY:  6, squash:  .04, gaze: -.20, left: [-24, -10], right: [ 36,  22], angles: [-178], ease: 'smooth' },
        { t: .54,  shiftX:  6, tilt:  .06, liftY: 14, squash: -.03, gaze:  .34, left: [-20, -14], right: [ 56, -14], angles: [-166], ease: 'smooth' },
        { t: .72,  shiftX: -4, tilt: -.04, liftY:  6, squash:  .05, gaze: -.12, left: [-24, -10], right: [ 40,  18], angles: [-176], ease: 'smooth' },
        { t: .84,  shiftX:  0, tilt:  .00, liftY: 20, squash: -.05, gaze:  .00, left: [-38, -22], right: [ 56, -16], angles: [-152], ease: 'snap' },
        { t: .93,  shiftX:  0, tilt:  .00, liftY:  2, squash:  .08, gaze:  .00, left: [-26,  -8], right: [ 42,  14], angles: [-172], ease: 'smooth' },
        { t: 1,    shiftX: -2, tilt: -.03, liftY:  2, squash:  .03, gaze:  .15, left: [-22, -10], right: [ 38,  16], angles: [-174], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .72 && p < .94 },
    onStep: function(ctx) {
        if (ctx.plan.phase >= .83 && ctx.state.rainCycle !== ctx.plan.cycle) {
            ctx.state.rainCycle = ctx.plan.cycle
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(ctx.cx, Anatomy.normalScene.groundY - 40, ctx.time, Spirit.spiritBloom)
        }
    }
}
