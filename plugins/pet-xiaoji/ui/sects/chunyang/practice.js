.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 纯阳演练：御剑护阵（离手御剑环绕 + 后段召剑雨插落右侧地面）。

function chunyangPracticeSword(phase, plan, pose, cx, feetY, back) {
    var crown = pose.art.crownBounds
    var crownTop = Rig.scene(pose, crown[0] + crown[2] * .5, crown[1]).y
    var orbitRx = 134, orbitRy = 38, orbitY = feetY - 78
    var sideX = cx + 164
    function orbitPose(p) {
        // 与 practice.png 对拍：每 0.25 周期一圈，在 0.147 / 0.397 / 0.647 从右向左低掠脚前。
        var th = (p - .147) * 4 * Math.PI * 2 + Math.PI * .5
        var x = cx + orbitRx * Math.cos(th)
        var y = orbitY + orbitRy * Math.sin(th) - 6 * Math.cos(th)
        var vx = -orbitRx * Math.sin(th)
        var vy = orbitRy * Math.cos(th) + 6 * Math.sin(th)
        return {
            x: x, y: y,
            angleDeg: Math.atan2(vy, vx) * 180 / Math.PI,
            scale: .66 + .06 * Math.sin(th),
            front: Math.sin(th) >= .18
        }
    }
    var target
    if (phase < .69) {
        target = orbitPose(phase)
    } else if (phase < .76) {
        var u1 = Rig.smooth(.69, .76, phase)
        var leave = orbitPose(.69)
        var startAng = Kit.angleApproach(90, leave.angleDeg, 1)
        target = {
            x: Kit.mix(leave.x, sideX, u1),
            y: Kit.mix(leave.y, crownTop + 28, u1) - 18 * Math.sin(Math.PI * u1),
            angleDeg: Kit.mix(startAng, 90, u1),
            scale: Kit.mix(leave.scale, .68, u1),
            front: false,
            noTrail: true
        }
    } else if (phase < .79) {
        target = { x: sideX, y: crownTop + 28, angleDeg: 90, scale: .68, front: true, noTrail: true }
    } else if (phase < .86) {
        var u2 = 1 - Math.pow(1 - Kit.clamp((phase - .79) / .07, 0, 1), 3)
        target = { x: sideX, y: Kit.mix(crownTop + 28, feetY - 102, u2), angleDeg: 90, scale: .68, front: true }
    } else if (phase < .92) {
        target = { x: sideX, y: feetY - 102, angleDeg: 90, scale: .68, front: true, noTrail: true }
    } else {
        var u3 = Rig.smooth(.92, 1, phase)
        var reentry = orbitPose(0)
        var endAng = Kit.angleApproach(90, reentry.angleDeg, 1)
        target = {
            x: Kit.mix(sideX, reentry.x, u3),
            y: Kit.mix(feetY - 102, reentry.y, u3) - 16 * Math.sin(Math.PI * u3),
            angleDeg: Kit.mix(90, endAng, u3),
            scale: Kit.mix(.68, reentry.scale, u3),
            front: false,
            noTrail: true
        }
    }
    var enter = plan.cycle === 0 ? Rig.smooth(0, .09, phase) * plan.weight : 1
    if (back && enter < 1) {
        var refAng = Kit.angleApproach(target.angleDeg, back.angleDeg, 1)
        return {
            x: Kit.mix(back.x, target.x, enter),
            y: Kit.mix(back.y, target.y, enter),
            angleDeg: Kit.mix(refAng, target.angleDeg, enter),
            scale: Kit.mix(back.scaleX, target.scale, enter),
            front: false,
            noTrail: true
        }
    }
    return target
}

var skill = {
    name: '御剑护阵',
    loopCount: 1,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .02, gaze:  .25, left: [-24,  48], right: [ 48,  20] },
        { t: .09,  shiftX:   6, tilt:  .05, liftY:  4, squash: -.02, gaze:  .45, left: [-20,  50], right: [ 54,  18], ease: 'easeIn' },
        { t: .20,  shiftX:  -8, tilt: -.06, liftY:  3, squash:  .03, gaze: -.38, left: [-52,  18], right: [ 22,  48], ease: 'snap' },
        { t: .33,  shiftX:   7, tilt:  .05, liftY:  5, squash: -.02, gaze:  .45, left: [-20,  50], right: [ 54,  18], ease: 'easeIn' },
        { t: .45,  shiftX:  -8, tilt: -.06, liftY:  3, squash:  .03, gaze: -.38, left: [-52,  18], right: [ 22,  48], ease: 'snap' },
        { t: .58,  shiftX:   8, tilt:  .06, liftY:  5, squash: -.02, gaze:  .45, left: [-20,  50], right: [ 54,  18], ease: 'easeIn' },
        { t: .68,  shiftX:  -6, tilt: -.05, liftY:  2, squash:  .03, gaze: -.30, left: [-50,  20], right: [ 24,  48], ease: 'snap' },
        { t: .75,  shiftX:   0, tilt:  .00, liftY: 18, squash: -.05, gaze:  .22, left: [-54,  18], right: [ 36,  20], ease: 'easeIn' },
        { t: .79,  shiftX:   0, tilt:  .00, liftY: 18, squash: -.05, gaze:  .22, left: [-54,  18], right: [ 36,  20], ease: 'smooth' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .25, left: [-40,  42], right: [ 32,  42], ease: 'snap' },
        { t: .92,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .08, gaze:  .20, left: [-40,  42], right: [ 32,  42], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .02, gaze:  .25, left: [-24,  48], right: [ 48,  20], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .83 && p < .93 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return [chunyangPracticeSword(phase, plan, pose, cx, feetY, backs[0])]
    },
    onStep: function(ctx) {
        if (ctx.plan.phase >= .855 && ctx.state.rainCycle !== ctx.plan.cycle) {
            ctx.state.rainCycle = ctx.plan.cycle
            ctx.state.spawnDust(ctx.cx + 164, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.contactMark = { x: ctx.cx + 164, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
