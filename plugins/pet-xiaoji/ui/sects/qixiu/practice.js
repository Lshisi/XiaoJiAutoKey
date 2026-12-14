.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../normal/NormalStrokeKit.js" as Kit

// 七秀演练：云裳蝶舞（2 秒一圈，共三圈，双剑交汇或双翼定格绽放蝶星）。

function qixiuPracticeCycle(u, cycleIndex) {
    var flourish = cycleIndex === 1 ? -10 : cycleIndex === 2 ? 10 : 0
    return Kit.sampleTimeline([
        { t: 0,    shiftX:  -2, tilt:  .00, liftY:  2, squash:  .03, gaze:  .15, left: [-34,  42], right: [ 30,  42], angles: [ 120,   64] },
        { t: .17,  shiftX:   0, tilt:  .07, liftY: 16, squash: -.03, gaze:  .48, left: [-30,  48], right: [ 32,  20], angles: [ 132,  -52 + flourish], ease: 'snap' },
        { t: .30,  shiftX:   2, tilt:  .08, liftY: 20, squash: -.02, gaze:  .52, left: [-32,  46], right: [ 34,  18], angles: [ 118,  -78], ease: 'smooth' },
        { t: .43,  shiftX:  -2, tilt:  .00, liftY:  8, squash: -.02, gaze:  .00, left: [-50,  18], right: [ 42,  18], angles: [ 236,  -56], ease: 'snap' },
        { t: .51,  shiftX:  -2, tilt:  .00, liftY:  7, squash: -.01, gaze:  .00, left: [-50,  18], right: [ 42,  18], angles: [ 236,  -56], ease: 'smooth' },
        { t: .67,  shiftX: -10, tilt: -.08, liftY: 20, squash: -.03, gaze: -.52, left: [-46,  18], right: [ 30,  46], angles: [ 258,   68], ease: 'snap' },
        { t: .78,  shiftX:  -8, tilt: -.07, liftY: 16, squash: -.02, gaze: -.46, left: [-44,  20], right: [ 32,  44], angles: [ 232 - flourish,   60], ease: 'smooth' },
        { t: .91,  shiftX:  -4, tilt: -.02, liftY:  4, squash:  .04, gaze: -.10, left: [-36,  40], right: [ 32,  40], angles: [ 132,   68], ease: 'smooth' },
        { t: 1,    shiftX:  -2, tilt:  .00, liftY:  2, squash:  .03, gaze:  .15, left: [-34,  42], right: [ 30,  42], angles: [ 120,   64], ease: 'smooth' }
    ], u)
}

var skill = {
    name: '云裳蝶舞',
    loopCount: 1,
    sample: function(phase, cycle, plan) {
        var subIndex = Math.floor(phase * 3) % 3
        var subU = (phase * 3) % 1
        plan.mountRef = [118, 62]
        return qixiuPracticeCycle(subU, subIndex)
    },
    happyEye: function(p) {
        var u = (p * 3) % 1
        return u >= .42 && u < .54
    },
    onStep: function(ctx) {
        if (ctx.plan.weight < .97 || ctx.props.length !== 2) return
        var cross = Kit.bladeCross(ctx.props[0], ctx.props[1])
        var subPhase = (ctx.plan.phase * 3) % 1
        var bloomBeat = subPhase >= .43 && subPhase < .51
        var beatIndex = ctx.plan.cycle * 3 + Math.min(2, Math.floor(ctx.plan.phase * 3))
        var fxPoint = cross || (bloomBeat ? { x: ctx.cx, y: Anatomy.normalScene.groundY - 120 } : null)
        if (fxPoint && !ctx.state.bladesTogether && ctx.state.crossCycle !== beatIndex) {
            ctx.state.crossCycle = beatIndex
            ctx.state.contactMark = { x: fxPoint.x, y: fxPoint.y, time: ctx.time }
            ctx.state.spawnStar(fxPoint.x, fxPoint.y, ctx.time, '#ffe6ae', 0)
        }
        ctx.state.bladesTogether = !!fxPoint
    }
}
