.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "bamboo.js" as Bamboo

// 丐帮招牌三：笑醉狂（打狗棒凌空横旋于头顶护体，角色左右醉步微醺摇晃，琥珀酒雾旋环与金绿酒星升腾）。
function drunkStaff(phase, cx, feetY, back) {
    var topY = Math.max(82, feetY - 266)
    if (phase < .16) {
        var u0 = Rig.smooth(0, .16, phase)
        return {
            x: Kit.mix(back.x, cx, u0),
            y: Kit.mix(back.y, topY, u0) - 14 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 0, u0),
            scale: Kit.mix(back.scaleX, .86, u0),
            mirror: 1, front: true, noTrail: true
        }
    }
    if (phase < .84) {
        var u1 = (phase - .16) / .68
        var sway = Math.sin(u1 * Math.PI * 3)
        return {
            x: cx + sway * 14,
            y: topY + Math.cos(u1 * Math.PI * 4) * 5,
            angleDeg: sway * 16,
            scale: .86,
            mirror: 1, front: true, noTrail: true
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx, back.x, u2),
        y: Kit.mix(topY, back.y, u2) - 14 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(0, back.angleDeg, u2),
        scale: Kit.mix(.86, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '笑醉狂',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-120] },
        { t: .18,  shiftX: -16, tilt: -.12, liftY:  4, squash:  .10, gaze: -.25, left: [-46,  -6], right: [ 44,  16], angles: [   0], ease: 'smooth' },
        { t: .38,  shiftX:  18, tilt:  .12, liftY:  8, squash:  .04, gaze:  .28, left: [-42,  18], right: [ 48,  -8], angles: [   0], ease: 'smooth' },
        { t: .58,  shiftX: -18, tilt: -.12, liftY:  8, squash:  .06, gaze: -.28, left: [-48,  -8], right: [ 42,  18], angles: [   0], ease: 'smooth' },
        { t: .78,  shiftX:  12, tilt:  .08, liftY:  4, squash:  .08, gaze:  .20, left: [-44,  12], right: [ 46,   2], angles: [   0], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-120], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .14 && p < .88 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [drunkStaff(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .14 || p > .92) return
        var env = Rig.smooth(.14, .26, p) * (1 - Rig.smooth(.76, .92, p))
        if (env <= .02) return
        var cy = ctx.feetY - 96
        var spin = p * 12
        // 双层琥珀酒雾旋带 + 脚下暖金酒阵 + 气泡星点（共 9 槽）
        Kit.pushSpiralArc(out, cx, cy + 20, 128, 30, spin, spin + 3.4, '#e6a63c', '#fff3c4', 6.4, env * .88)
        Kit.pushSpiralArc(out, cx, cy - 22, 112, 26, spin + 2.6, spin + 5.8, '#6fa83b', '#e9ffaa', 5.2, env * .84)
        Kit.pushRing(out, cx, ground, 58 + 52 * env, (58 + 52 * env) * .20, '#e6a63c', '#fff3c4', 4.0, env * .86, 'rgba(230,166,60,0.16)')
        Kit.pushStarburst(out, cx - 86, cy - 36 - Math.sin(p * 10) * 10, 12 * env, 5 * env, 4, p * 3, '#ffd978', 2.0, env * .90)
        Kit.pushStarburst(out, cx + 86, cy - 26 + Math.cos(p * 10) * 10, 12 * env, 5 * env, 4, -p * 3, '#e9ffaa', 2.0, env * .90)
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, Bamboo.bambooBloom)
        }
    }
}
