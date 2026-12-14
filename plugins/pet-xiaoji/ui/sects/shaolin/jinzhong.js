.pragma library
.import "../../PetAnatomy.js" as Anatomy

// 少林招牌一：金钟佛光（左手竖杖拄地稳如钟，右手自袈裟折口立掌施无畏佛印，末段顿杖冲天金柱）。

var zenBloom = {
    count: 10, phase: 0.12, rx: 14, ry: 9, speed: 44, speedAlt: 22, vyScale: 0.52, vyBias: -14,
    colors: ['#ffd86b', '#fff4cf', '#f5b841', '#ffe89a'], accent: '#fffdf2',
    life: 0.72, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6
}

var skill = {
    name: '金钟佛光',
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 28,  46], angles: [ 72] },
        { t: .14,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .08, gaze:  .00, left: [-40,  28], right: [ 20,  26], angles: [ 90], ease: 'easeIn' },
        { t: .28,  shiftX:  0, tilt:  .00, liftY: 12, squash: -.03, gaze:  .00, left: [-44,  22], right: [  8,   2], angles: [ 90], ease: 'smooth' },
        { t: .48,  shiftX:  0, tilt:  .01, liftY: 15, squash: -.03, gaze:  .00, left: [-44,  22], right: [  6,  -2], angles: [ 90], ease: 'smooth' },
        { t: .62,  shiftX:  0, tilt:  .00, liftY: 12, squash: -.02, gaze:  .00, left: [-44,  22], right: [  8,   2], angles: [ 90], ease: 'smooth' },
        { t: .69,  shiftX:  0, tilt: -.02, liftY:  0, squash:  .13, gaze:  .00, left: [-42,  32], right: [ 16,  14], angles: [ 90], ease: 'snap' },
        { t: .83,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .06, gaze:  .00, left: [-40,  34], right: [ 22,  26], angles: [ 90], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 28,  46], angles: [ 72], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .20 && p < .78 },
    onStep: function(ctx) {
        if (!ctx.state.signatureDustDone && ctx.plan.phase >= .67) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx, Anatomy.normalScene.groundY - 14, ctx.time, zenBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
