.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "herb.js" as Herb

// 北天药宗招牌二：银光照雪（竹木药匣悬于冠顶倾洒灵素银雪，周身银青治愈光环与四瓣春雪星华飘舞）。
function crownBox(phase, cx, feetY, back) {
    var topY = Math.max(66, feetY - 282)
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        return {
            x: Kit.mix(back.x, cx, u0),
            y: Kit.mix(back.y, topY, u0) - 14 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 0, u0),
            scale: Kit.mix(back.scaleX, .92, u0),
            mirror: 1, front: true, noTrail: true
        }
    }
    if (phase < .84) {
        var u1 = (phase - .18) / .66
        return {
            x: cx + Math.sin(u1 * Math.PI * 2) * 8,
            y: topY + Math.sin(u1 * Math.PI * 4) * 5,
            angleDeg: Math.sin(u1 * Math.PI * 2) * 6,
            scale: .92,
            mirror: 1, front: true, noTrail: true
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx, back.x, u2),
        y: Kit.mix(topY, back.y, u2) - 14 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(0, back.angleDeg, u2),
        scale: Kit.mix(.92, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '银光照雪',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY: 16, squash: -.05, gaze:  .00, left: [-46,  -8], right: [ 46,  -8], angles: [   0], ease: 'snap' },
        { t: .52,  shiftX:   0, tilt:  .04, liftY: 26, squash: -.04, gaze:  .00, left: [-50, -14], right: [ 50, -14], angles: [   0], ease: 'smooth' },
        { t: .80,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-38,  20], right: [ 38,  20], angles: [   0], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .24 && p < .84 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [crownBox(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .94) return
        var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.78, .94, p))
        if (env <= .02) return
        var cy = ctx.feetY - 102, spin = p * 10
        // 银青雪雾双旋带 + 4 朵银杏雪星 + 脚下治愈翠环（共 12 槽）
        Kit.pushSpiralArc(out, cx, cy + 16, 130, 30, spin, spin + 3.5, '#3cb896', '#dcfff0', 6.0, env * .88)
        Kit.pushSpiralArc(out, cx, cy - 20, 114, 26, spin + 2.5, spin + 5.9, '#b8f0e2', '#ffffff', 4.8, env * .86)
        Kit.pushStarburst(out, cx - 108, cy - 34 + Math.sin(p * 8) * 14, 14 * env, 5 * env, 4, p * 3, '#dcfff0', 2.0, env * .92)
        Kit.pushStarburst(out, cx + 108, cy - 22 - Math.sin(p * 8) * 14, 14 * env, 5 * env, 4, -p * 3, '#f6dfc0', 2.0, env * .92)
        Kit.pushStarburst(out, cx - 88, cy + 36, 11 * env, 4 * env, 4, -p * 3.5, '#3cb896', 1.8, env * .86)
        Kit.pushStarburst(out, cx + 88, cy + 36, 11 * env, 4 * env, 4, p * 3.5, '#3cb896', 1.8, env * .86)
        Kit.pushRing(out, cx, ground, 64 + 62 * env, (64 + 62 * env) * .20, '#3cb896', '#dcfff0', 4.2, env * .90, 'rgba(60,184,150,0.16)')
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, Herb.herbBloom)
        }
    }
}
