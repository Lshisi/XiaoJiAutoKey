.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 纯阳招牌一：踏剑乘风（离手飞剑始终位于脚下，双脚踏剑凌空乘风，与 signature.png 48 帧对齐）。

function chunyangRideSword(phase, plan, pose, cx, feetY, back) {
    var profile = pose.art.profile
    var foot = Rig.scene(pose, profile[0], profile[2])
    var plateTilt = pose.plate ? pose.plate.angle * 20 : 0
    var rideY = Math.min(Anatomy.normalScene.groundY - 4, foot.y + 3)
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        var rot0 = Rig.smooth(0, .13, phase)
        var backAng = back ? Kit.angleApproach(-4, back.angleDeg, 1) : 134
        return {
            x: Kit.mix(back ? back.x : cx, foot.x, u0) + 14 * Math.sin(Math.PI * u0),
            y: Math.min(Anatomy.normalScene.groundY - 8, Kit.mix(back ? back.y : feetY - 90, rideY, u0 * u0) - 24 * Math.sin(Math.PI * u0)),
            angleDeg: Kit.mix(backAng, -4, rot0),
            scale: Kit.mix(back ? back.scaleX : 1, .80, u0),
            front: false,
            noTrail: true
        }
    }
    if (phase < .86) {
        return {
            x: foot.x,
            y: rideY,
            angleDeg: -4 + plateTilt,
            scale: .82,
            front: false
        }
    }
    var u1 = Rig.smooth(.86, 1, phase)
    var rot1 = Rig.smooth(.90, 1, phase)
    var lift1 = Rig.smooth(.86, .95, phase)
    var retAng = back ? Kit.angleApproach(-4, back.angleDeg, 1) : 134
    return {
        x: Kit.mix(foot.x, back ? back.x : cx, u1) + 12 * Math.sin(Math.PI * u1),
        y: Kit.mix(rideY, back ? back.y : feetY - 90, lift1) - 28 * Math.sin(Math.PI * u1),
        angleDeg: Kit.mix(-4, retAng, rot1),
        scale: Kit.mix(.82, back ? back.scaleX : 1, u1),
        front: false,
        noTrail: true
    }
}

var skill = {
    name: '踏剑乘风',
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .20, left: [-28,  45], right: [ 28,  45] },
        { t: .11,  shiftX:  -6, tilt: -.04, liftY:  0, squash:  .09, gaze:  .42, left: [-22,  50], right: [ 48,  20], ease: 'easeIn' },
        { t: .20,  shiftX:   4, tilt:  .03, liftY: 14, squash: -.04, gaze:  .48, left: [-48,  22], right: [ 54,  18], ease: 'snap' },
        { t: .36,  shiftX:  20, tilt:  .08, liftY: 74, squash: -.05, gaze:  .36, left: [-56,  18], right: [ 56,  18], ease: 'smooth' },
        { t: .56,  shiftX: -12, tilt: -.07, liftY: 78, squash: -.04, gaze: -.28, left: [-56,  18], right: [ 54,  22], ease: 'smooth' },
        { t: .72,  shiftX:   0, tilt:  .00, liftY: 74, squash: -.03, gaze:  .00, left: [-54,  19], right: [ 54,  19], ease: 'smooth' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .00, left: [-40,  42], right: [ 40,  42], ease: 'snap' },
        { t: .93,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .08, gaze:  .00, left: [-38,  43], right: [ 38,  43], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .83 && p < .93 },
    afterPlan: function(ctx) {
        ctx.plan.flight = Rig.smooth(.20, .34, ctx.phase) * (1 - Rig.smooth(.74, .84, ctx.phase))
        ctx.kin.sigRide = ctx.plan.flight
    },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return [chunyangRideSword(phase, plan, pose, cx, feetY, backs[0])]
    },
    onStep: function(ctx) {
        if (!ctx.state.signatureDustDone && ctx.plan.phase >= .855) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 6, time: ctx.time }
        }
        if (ctx.plan.weight >= .97 && ctx.plan.flight > 0) {
            Kit.flightWind(ctx.plan, ctx.props[0], ctx.kit)
            var palm = Kit.handPalmScene(ctx.pose, ctx.pose.hands.rightHand)
            Kit.pushStarburst(ctx.plan.strokes, palm.x, palm.y, 12, 3, 4, 0, ctx.kit.accentLight, 1.8, ctx.plan.flight, ctx.kit.accent)
        }
    }
}
