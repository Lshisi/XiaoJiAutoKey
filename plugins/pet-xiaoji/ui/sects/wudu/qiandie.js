.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "spirit.js" as Spirit

// 五毒招牌一：千蝶吐瑞（1:1 对齐官方 signature.png 48 帧紫翠蝶环、f28/f34 灵光柱与 f40 碧环绽放：左手横执虫笛于嘴侧吹奏，右手翩然扬袖引蝶）。

var skill = {
    name: '千蝶吐瑞',
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-114] },
        { t: .14,  shiftX: -4, tilt: -.04, liftY:  4, squash:  .06, gaze:  .20, left: [-22, -10], right: [ 36,  14], angles: [-174], ease: 'easeIn' },
        { t: .30,  shiftX:  4, tilt:  .05, liftY: 12, squash: -.03, gaze:  .32, left: [-20, -12], right: [ 52, -10], angles: [-168], ease: 'smooth' },
        { t: .48,  shiftX: -4, tilt: -.05, liftY: 16, squash: -.03, gaze: -.20, left: [-24, -10], right: [ 44,  12], angles: [-178], ease: 'smooth' },
        { t: .66,  shiftX:  4, tilt:  .06, liftY: 22, squash: -.04, gaze:  .35, left: [-20, -14], right: [ 56, -16], angles: [-166], ease: 'smooth' },
        { t: .80,  shiftX:  0, tilt:  .00, liftY:  6, squash:  .08, gaze:  .00, left: [-28,   8], right: [ 52,  -4], angles: [-144], ease: 'snap' },
        { t: .90,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-30,  26], right: [ 36,  28], angles: [-126], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-114], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .52 && p < .88 },
    onStep: function(ctx) {
        if (!ctx.state.signatureBloomDone && ctx.plan.phase >= .74) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(ctx.cx, Anatomy.normalScene.groundY - 22, ctx.time, Spirit.spiritBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
