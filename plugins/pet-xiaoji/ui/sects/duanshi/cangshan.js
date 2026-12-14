.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "breeze.js" as Breeze

// 段氏招牌三：苍山洱海（云纹折扇悬于冠顶舒展，周身银蓝云涛舒卷与月影水环层叠漾开）。
function crownFan(phase, cx, feetY, back) {
    var topY = Math.max(66, feetY - 278)
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        return {
            x: Kit.mix(back.x, cx, u0),
            y: Kit.mix(back.y, topY, u0) - 14 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 0, u0),
            scale: Kit.mix(back.scaleX, .94, u0),
            mirror: 1, front: true, noTrail: true
        }
    }
    if (phase < .84) {
        var u1 = (phase - .18) / .66
        return {
            x: cx + Math.sin(u1 * Math.PI * 2) * 10,
            y: topY + Math.sin(u1 * Math.PI * 4) * 5,
            angleDeg: Math.sin(u1 * Math.PI * 3) * 16,
            scale: .94,
            mirror: 1, front: true, noTrail: true
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx, back.x, u2),
        y: Kit.mix(topY, back.y, u2) - 14 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(0, back.angleDeg, u2),
        scale: Kit.mix(.94, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '苍山洱海',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY: 18, squash: -.05, gaze:  .00, left: [-46,  -8], right: [ 46,  -8], angles: [   0], ease: 'snap' },
        { t: .52,  shiftX:   0, tilt:  .04, liftY: 26, squash: -.04, gaze:  .00, left: [-50, -14], right: [ 50, -14], angles: [   0], ease: 'smooth' },
        { t: .80,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-38,  20], right: [ 38,  20], angles: [   0], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .24 && p < .84 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [crownFan(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .94) return
        var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.78, .94, p))
        if (env <= .02) return
        var cy = ctx.feetY - 102, spin = p * 11
        // 银蓝双云旋带 + 双层洱海月波环 + 云星（共 10 槽）
        Kit.pushSpiralArc(out, cx, cy + 20, 134, 30, spin, spin + 3.6, '#5fb7e6', '#eefaff', 6.4, env * .90)
        Kit.pushSpiralArc(out, cx, cy - 22, 116, 26, spin + 2.6, spin + 6.0, '#a3dcff', '#ffffff', 5.0, env * .86)
        Kit.pushRing(out, cx, ground, 66 + 64 * env, (66 + 64 * env) * .20, '#5fb7e6', '#eefaff', 4.4, env * .90, 'rgba(95,183,230,0.16)')
        Kit.pushRing(out, cx, ground, 38 + 38 * env, (38 + 38 * env) * .18, '#a3dcff', '', 2.2, env * .80)
        Kit.pushStarburst(out, cx - 104, cy - 24, 13 * env, 5 * env, 4, p * 3, '#eefaff', 2.0, env * .90)
        Kit.pushStarburst(out, cx + 104, cy - 16, 13 * env, 5 * env, 4, -p * 3, '#a3dcff', 2.0, env * .90)
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, Breeze.breezeBloom)
        }
    }
}
