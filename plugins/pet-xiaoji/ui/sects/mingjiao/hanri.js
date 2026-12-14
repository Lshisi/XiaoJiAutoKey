.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "sunmoon.js" as SunMoon

// 明教招牌三：寒月耀日（双弯刀脱手分立烈日与寒月双轨环身疾旋，双臂轻展御刀，日月合壁绽光）。
function orbitSaber(idx, phase, cx, feetY, back) {
    var cy = feetY - 102, rx = 114, ry = 30
    var side = idx === 0 ? -1 : 1
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        var tx = cx + side * rx
        return {
            x: Kit.mix(back.x, tx, u0),
            y: Kit.mix(back.y, cy, u0) - 18 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, idx === 0 ? 180 : 0, u0),
            scale: Kit.mix(back.scaleX, .86, u0),
            mirror: idx === 0 ? -1 : 1,
            front: u0 > .4, noTrail: u0 < .6
        }
    }
    if (phase < .84) {
        var u1 = (phase - .18) / .66
        var th = u1 * Math.PI * 5.0 + (idx === 0 ? Math.PI : 0)
        var depth = Math.sin(th)
        var tang = Math.atan2(Math.cos(th) * ry, -Math.sin(th) * rx) * 180 / Math.PI
        return {
            x: cx + Math.cos(th) * rx,
            y: cy + depth * ry + (idx === 0 ? -14 : 14) * Math.cos(u1 * Math.PI * 2),
            angleDeg: tang,
            scale: .84 + depth * .10,
            mirror: idx === 0 ? -1 : 1,
            front: depth >= -.08, noTrail: false
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx - side * rx, back.x, u2),
        y: Kit.mix(cy, back.y, u2) - 18 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(idx === 0 ? 0 : 180, back.angleDeg, u2),
        scale: Kit.mix(.86, back.scaleX, u2),
        mirror: back.scaleY < 0 ? -1 : 1,
        front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '寒月耀日',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 132,   48] },
        { t: .16,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-46,  14], right: [ 46,  14], angles: [ 180,    0], ease: 'easeIn' },
        { t: .34,  shiftX:   8, tilt:  .06, liftY: 28, squash: -.06, gaze:  .25, left: [-52,  -8], right: [ 52,  10], angles: [ 180,    0], ease: 'smooth' },
        { t: .62,  shiftX:  -8, tilt: -.06, liftY: 32, squash: -.04, gaze: -.25, left: [-52,  10], right: [ 52,  -8], angles: [ 180,    0], ease: 'smooth' },
        { t: .82,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-40,  24], right: [ 40,  24], angles: [ 132,   48], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 132,   48], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .28 && p < .80 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        if (backs.length < 2) return null
        return [orbitSaber(0, phase, cx, feetY, backs[0]), orbitSaber(1, phase, cx, feetY, backs[1])]
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, cy = ctx.feetY - 102
        var ground = Anatomy.normalScene.groundY - 6
        if (p < .18 || p > .92) return
        var fade = Rig.smooth(.18, .28, p) * (1 - Rig.smooth(.78, .92, p))
        if (fade <= .02) return
        var spin = (p - .18) * 16
        // 烈日橙轨 + 寒月银蓝轨（共 4 槽）
        Kit.pushSpiralArc(out, cx, cy + 12, 134, 34, spin, spin + 3.6, '#f07b32', '#ffe7a0', 7.2, fade * .92)
        Kit.pushSpiralArc(out, cx, cy - 12, 134, 34, spin + Math.PI, spin + Math.PI + 3.6, '#64c8f0', '#eefcff', 7.2, fade * .92)
        // 脚下日月交辉环（3 槽）
        Kit.pushRing(out, cx, ground, 54 + 54 * fade, (54 + 54 * fade) * .20, '#f07b32', '#8fe8ff', 4.0, fade * .86)
        Kit.pushStarburst(out, cx, Math.max(54, cy - 154), 16 + 14 * fade, 6 + 4 * fade, 6, spin * .3, '#ffe7a0', 2.2, fade * .90)
        if (!ctx.state.signatureBloomDone && p >= .36) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, SunMoon.sunMoonBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .80) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
