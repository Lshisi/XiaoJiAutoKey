.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "iron.js" as Iron

// 苍云招牌一：盾飞斩绝（1:1 对齐官方 signature.png 48 帧：左手甩出玄甲铁狮盾环飞破阵(f12..f30)，右手执陌刀高跃接重斩砸地(f33)，盾牌旋返收背）。
function flyingShield(phase, cx, feetY, back) {
    var cy = feetY - 110, rx = 122, ry = 32
    if (phase < .14) {
        var u0 = Rig.smooth(0, .14, phase)
        return {
            x: Kit.mix(back.x, cx - rx, u0),
            y: Kit.mix(back.y, cy + 12, u0) - 10 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, -24, u0),
            scale: Kit.mix(back.scaleX, .88, u0),
            mirror: 1, front: u0 > .35, noTrail: true
        }
    }
    if (phase < .76) {
        var u1 = (phase - .14) / .62
        var th = Math.PI + u1 * Math.PI * 3.0
        var depth = Math.sin(th)
        return {
            x: cx + Math.cos(th) * rx,
            y: cy + depth * ry - 12 * Math.sin(Math.PI * u1),
            angleDeg: u1 * 1080,
            scale: .88 + depth * .10,
            mirror: 1, front: depth >= -.15, noTrail: false
        }
    }
    var u2 = Rig.smooth(.76, 1, phase)
    return {
        x: Kit.mix(cx - rx, back.x, u2),
        y: Kit.mix(cy, back.y, u2) - 16 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(-12, back.angleDeg, u2),
        scale: Kit.mix(.88, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '盾飞斩绝',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -14,  128] },
        { t: .16,  shiftX: -14, tilt: -.08, liftY:  0, squash:  .14, gaze: -.28, left: [-50,   6], right: [ 36,  14], angles: [ -24,  -18], ease: 'snap' },
        { t: .36,  shiftX:   8, tilt:  .06, liftY: 16, squash: -.04, gaze:  .32, left: [-46,  16], right: [ 42, -16], angles: [   0,  -64], ease: 'smooth' },
        { t: .54,  shiftX:  -8, tilt: -.08, liftY: 38, squash: -.07, gaze:  .24, left: [-44,  12], right: [ 20, -36], angles: [   0, -124], ease: 'easeIn' },
        { t: .66,  shiftX:   2, tilt:  .09, liftY:  0, squash:  .18, gaze:  .36, left: [-46,  20], right: [ 20, -10], angles: [   0,   68], ease: 'snap' },
        { t: .82,  shiftX:   0, tilt:  .04, liftY:  0, squash:  .08, gaze:  .16, left: [-40,  26], right: [ 22,  -2], angles: [   0,   60], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -14,  128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .66 && p < .86 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [flyingShield(phase, cx, feetY, backs[0]), null] : null
    },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .66 && p < .77) {
            var decay = Math.pow(1 - (p - .66) / .11, 1.4)
            ctx.kin.shiftX += Math.sin((p - .66) * 280) * 7.5 * decay
            ctx.kin.squash += .04 * decay
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase
        if (!ctx.state.signatureDustDone && p >= .655) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(ctx.cx + 12, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(ctx.cx + 12, Anatomy.normalScene.groundY - 24, ctx.time, Iron.ironBloom)
            ctx.state.contactMark = { x: ctx.cx + 12, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
