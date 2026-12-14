.pragma library
.import "../../PetAnatomy.js" as Anatomy

// 少林演练：罗汉舞棍（6.0s 对齐 practice.png 96 帧金光旋风，末段跃起竖杖顿地激荡佛光）。

var zenBloom = {
    count: 10, phase: 0.12, rx: 14, ry: 9, speed: 44, speedAlt: 22, vyScale: 0.52, vyBias: -14,
    colors: ['#ffd86b', '#fff4cf', '#f5b841', '#ffe89a'], accent: '#fffdf2',
    life: 0.72, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6
}

var skill = {
    name: '罗汉舞棍',
    loopCount: 1,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .02, gaze: -.15, left: [-36,  32], right: [ 46,  18], angles: [  84] },
        { t: .10,  shiftX:  10, tilt:  .06, liftY:  2, squash:  .06, gaze:  .10, left: [-34,  34], right: [ 50,  14], angles: [  36], ease: 'easeIn' },
        { t: .22,  shiftX: -12, tilt: -.08, liftY: 12, squash: -.04, gaze: -.40, left: [-48,  20], right: [ 60,  -4], angles: [ -56], ease: 'snap' },
        { t: .34,  shiftX:  -6, tilt: -.04, liftY:  4, squash:  .04, gaze: -.25, left: [-42,  28], right: [ 46,  14], angles: [ -30], ease: 'smooth' },
        { t: .46,  shiftX:  10, tilt:  .07, liftY: 18, squash: -.05, gaze:  .20, left: [-44,  18], right: [ 60,  -6], angles: [ 108], ease: 'snap' },
        { t: .60,  shiftX: -12, tilt: -.08, liftY: 10, squash: -.03, gaze: -.40, left: [-48,  22], right: [ 58,   0], angles: [ -50], ease: 'snap' },
        { t: .72,  shiftX:  -2, tilt: -.02, liftY: 24, squash: -.06, gaze: -.20, left: [-44,  18], right: [ 60,  -6], angles: [  94], ease: 'easeIn' },
        { t: .82,  shiftX:  -4, tilt: -.03, liftY:  0, squash:  .14, gaze: -.15, left: [-42,  32], right: [ 14,   8], angles: [  90], ease: 'snap' },
        { t: .91,  shiftX:  -2, tilt: -.01, liftY:  0, squash:  .07, gaze: -.15, left: [-40,  34], right: [ 22,  14], angles: [  88], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .02, gaze: -.15, left: [-36,  32], right: [ 46,  18], angles: [  84], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .81 && p < .94 },
    onStep: function(ctx) {
        if (ctx.plan.phase >= .815 && ctx.state.rainCycle !== ctx.plan.cycle) {
            ctx.state.rainCycle = ctx.plan.cycle
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx - 72, Anatomy.normalScene.groundY - 12, ctx.time, zenBloom)
            ctx.state.contactMark = { x: ctx.cx - 72, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
