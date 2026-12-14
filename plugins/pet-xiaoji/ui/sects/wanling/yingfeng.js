.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "arrow.js" as Arrow

// 万灵山庄招牌三：引风聚灵（雕花长弓悬于冠顶化作灵鸟光翼，苍金风带与双侧灵羽护体凌空）。
function crownBow(phase, cx, feetY, back) {
    var topY = Math.max(66, feetY - 278)
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        return {
            x: Kit.mix(back.x, cx, u0),
            y: Kit.mix(back.y, topY, u0) - 14 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 90, u0),
            scale: Kit.mix(back.scaleX, .88, u0),
            mirror: 1, front: true, noTrail: true
        }
    }
    if (phase < .84) {
        var u1 = (phase - .18) / .66
        return {
            x: cx,
            y: topY + Math.sin(u1 * Math.PI * 4) * 5,
            angleDeg: 90 + Math.sin(u1 * Math.PI * 2) * 8,
            scale: .88,
            mirror: 1, front: true, noTrail: true
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx, back.x, u2),
        y: Kit.mix(topY, back.y, u2) - 14 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(90, back.angleDeg, u2),
        scale: Kit.mix(.88, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '引风聚灵',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY: 18, squash: -.05, gaze:  .00, left: [-46,  -8], right: [ 46,  -8], angles: [  90], ease: 'snap' },
        { t: .52,  shiftX:   0, tilt:  .04, liftY: 28, squash: -.04, gaze:  .00, left: [-50, -14], right: [ 50, -14], angles: [  90], ease: 'smooth' },
        { t: .80,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-38,  20], right: [ 38,  20], angles: [  90], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .24 && p < .84 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [crownBow(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .94) return
        var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.78, .94, p))
        if (env <= .02) return
        var cy = ctx.feetY - 104, spin = p * 12
        // 双侧苍金灵羽光翼（合批 2 槽）+ 风旋带 + 脚下灵兽金环（共 9 槽）
        var wing = '', core = ''
        for (var s = -1; s <= 1; s += 2) {
            var x0 = cx + s * 64, y0 = cy + 14
            var x1 = cx + s * (134 + 22 * env), y1 = cy - 46 - 10 * Math.sin(p * 12)
            var x2 = cx + s * (112 + 18 * env), y2 = cy + 30
            wing += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(cx + s * 116) + ' ' + Kit.round1(cy - 54) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
                  + 'Q' + Kit.round1(cx + s * 128) + ' ' + Kit.round1(cy + 8) + ' ' + Kit.round1(x2) + ' ' + Kit.round1(y2) + 'Z'
            core += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(cx + s * 112) + ' ' + Kit.round1(cy - 44) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
        }
        out.push({ d: wing, color: '#7d5412', width: 1.8, fill: '#e0a938', fillOpacity: .44, opacity: env * .92 })
        out.push({ d: core, color: '#fff3c9', width: 2.4, opacity: env * .95 })
        Kit.pushSpiralArc(out, cx, cy + 20, 128, 30, spin, spin + 3.5, '#e0a938', '#fff3c9', 5.8, env * .88)
        Kit.pushRing(out, cx, ground, 62 + 62 * env, (62 + 62 * env) * .20, '#e0a938', '#fff3c9', 4.4, env * .90, 'rgba(224,169,56,0.16)')
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, Arrow.arrowBloom)
        }
    }
}
