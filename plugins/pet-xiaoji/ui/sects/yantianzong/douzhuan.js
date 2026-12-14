.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "star.js" as Star

// 衍天宗招牌三：斗转星移（魂灯离手沿斜倾黄道星轨绕身疾旋，双层紫金星带与游走星辰辉映）。
function orbitLantern(phase, cx, feetY, back) {
    var cy = feetY - 110, rx = 122, ry = 36
    if (phase < .16) {
        var u0 = Rig.smooth(0, .16, phase)
        return {
            x: Kit.mix(back.x, cx + rx, u0),
            y: Kit.mix(back.y, cy, u0) - 14 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 0, u0),
            scale: Kit.mix(back.scaleX, .90, u0),
            mirror: 1, front: u0 > .4, noTrail: true
        }
    }
    if (phase < .84) {
        var u1 = (phase - .16) / .68
        var th = u1 * Math.PI * 4.5
        var depth = Math.sin(th)
        return {
            x: cx + Math.cos(th) * rx,
            y: cy + depth * ry - Math.cos(th) * 20,
            angleDeg: Math.cos(th) * 14,
            scale: .88 + depth * .12,
            mirror: 1, front: depth >= -.10, noTrail: false
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx, back.x, u2),
        y: Kit.mix(cy, back.y, u2) - 16 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(0, back.angleDeg, u2),
        scale: Kit.mix(.90, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '斗转星移',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22] },
        { t: .18,  shiftX:  -8, tilt: -.06, liftY: 16, squash: -.04, gaze: -.25, left: [-46,  10], right: [ 46, -10], angles: [   0], ease: 'smooth' },
        { t: .50,  shiftX:   8, tilt:  .06, liftY: 26, squash: -.05, gaze:  .28, left: [-48, -12], right: [ 48,  10], angles: [   0], ease: 'smooth' },
        { t: .80,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-38,  22], right: [ 38,  22], angles: [ -12], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .24 && p < .82 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [orbitLantern(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .92) return
        var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.78, .92, p))
        if (env <= .02) return
        var cy = ctx.feetY - 110, spin = p * 14
        Kit.pushSpiralArc(out, cx, cy + 16, 136, 36, spin, spin + 3.6, '#a97cff', '#fff3c4', 6.4, env * .90)
        Kit.pushSpiralArc(out, cx, cy - 18, 120, 30, spin + Math.PI, spin + Math.PI + 3.4, '#d8b8ff', '#ffffff', 4.8, env * .84)
        Kit.pushRing(out, cx, ground, 58 + 56 * env, (58 + 56 * env) * .20, '#a97cff', '#fff3c4', 4.0, env * .86, 'rgba(169,124,255,0.14)')
        if (!ctx.state.signatureBloomDone && p >= .36) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, Star.starBloom)
        }
    }
}
