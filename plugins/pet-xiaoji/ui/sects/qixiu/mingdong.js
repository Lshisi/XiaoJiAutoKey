.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit

// 七秀招牌一：名动四方（左右大弧挑剑 + 落步双翼展剑绽蝶）。

var butterflyBloom = {
    count: 8, phase: 0.25, rx: 14, ry: 10, speed: 46, speedAlt: 20, vyScale: 0.65, vyBias: -12,
    colors: ['#f8a6be', '#fde49c', '#f4c8f0', '#ffeef5'], accent: '#fff7fb',
    life: 0.78, lifeAlt: 0.14,
    kind: function(i) { return i % 3 === 0 ? 'butterfly' : (i % 2 === 0 ? 'star' : 'mote') },
    size: function(i) { return i % 3 === 0 ? 3.2 : 2.8 }
}

var skill = {
    name: '名动四方',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45], angles: [ 118,   64] },
        { t: .12,  shiftX:  -6, tilt: -.04, liftY:  0, squash:  .10, gaze:  .28, left: [-32,  46], right: [ 28,  44], angles: [ 124,   64], ease: 'easeIn' },
        { t: .28,  shiftX:  -2, tilt:  .07, liftY: 22, squash: -.05, gaze:  .50, left: [-32,  46], right: [ 34,  20], angles: [ 132,  -56], ease: 'snap' },
        { t: .40,  shiftX:   0, tilt:  .08, liftY: 26, squash: -.04, gaze:  .46, left: [-34,  44], right: [ 36,  18], angles: [ 120,  -82], ease: 'smooth' },
        { t: .56,  shiftX: -10, tilt: -.08, liftY: 34, squash: -.05, gaze: -.50, left: [-46,  18], right: [ 30,  46], angles: [ 262,   68], ease: 'snap' },
        { t: .68,  shiftX:  -8, tilt: -.07, liftY: 28, squash: -.03, gaze: -.44, left: [-44,  20], right: [ 32,  44], angles: [ 236,   60], ease: 'smooth' },
        { t: .80,  shiftX:  -2, tilt:  .00, liftY:  0, squash:  .11, gaze:  .00, left: [-50,  18], right: [ 42,  18], angles: [ 236,  -56], ease: 'snap' },
        { t: .88,  shiftX:  -2, tilt:  .00, liftY:  0, squash:  .06, gaze:  .00, left: [-50,  18], right: [ 42,  18], angles: [ 236,  -56], ease: 'smooth' },
        { t: .95,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .02, gaze:  .00, left: [-30,  42], right: [ 28,  42], angles: [ 124,   64], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45], angles: [ 118,   64], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .78 && p < .91 },
    onStep: function(ctx) {
        if (!ctx.state.signatureDustDone && ctx.plan.phase >= .795) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
        }
        if (ctx.plan.weight < .97 || ctx.props.length !== 2) return
        var cross = Kit.bladeCross(ctx.props[0], ctx.props[1])
        var bloomBeat = ctx.plan.phase >= .795 && ctx.plan.phase < .89
        var beatIndex = ctx.plan.cycle * 2 + (ctx.plan.phase < .43 ? 0 : 1)
        var fxPoint = cross || (bloomBeat ? { x: ctx.cx, y: Anatomy.normalScene.groundY - 120 } : null)
        if (fxPoint && !ctx.state.bladesTogether && ctx.state.crossCycle !== beatIndex) {
            ctx.state.crossCycle = beatIndex
            ctx.state.contactMark = { x: fxPoint.x, y: fxPoint.y, time: ctx.time }
            ctx.state.spawnBurst(ctx.cx, Anatomy.normalScene.groundY - 10, ctx.time, butterflyBloom)
        }
        ctx.state.bladesTogether = !!fxPoint
    }
}
