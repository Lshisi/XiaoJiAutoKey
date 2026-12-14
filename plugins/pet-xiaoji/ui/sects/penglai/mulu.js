.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "tide.js" as Tide

// 蓬莱招牌二：木落雁归（油纸伞离手盘旋高空化作海雕浪涡，双翼御风俯冲倾泻蔚蓝潮汐光柱与层叠海纹环）。
function hoverUmbrella(phase, cx, feetY, back) {
    var topY = Math.max(58, feetY - 294)
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        return {
            x: Kit.mix(back.x, cx, u0),
            y: Kit.mix(back.y, topY, u0) - 16 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 0, u0),
            scale: Kit.mix(back.scaleX, .92, u0),
            mirror: 1, front: true, noTrail: true
        }
    }
    if (phase < .82) {
        var u1 = (phase - .18) / .64
        var sway = Math.sin(u1 * Math.PI * 3)
        return {
            x: cx + sway * 16,
            y: topY + Math.cos(u1 * Math.PI * 4) * 6,
            angleDeg: sway * 18,
            scale: .92,
            mirror: 1, front: true, noTrail: true
        }
    }
    var u2 = Rig.smooth(.82, 1, phase)
    return {
        x: Kit.mix(cx, back.x, u2),
        y: Kit.mix(topY, back.y, u2) - 14 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(0, back.angleDeg, u2),
        scale: Kit.mix(.92, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '木落雁归',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38] },
        { t: .18,  shiftX:   0, tilt: -.04, liftY: 22, squash: -.06, gaze:  .00, left: [-46, -10], right: [ 46, -10], angles: [   0], ease: 'snap' },
        { t: .46,  shiftX:   8, tilt:  .06, liftY: 36, squash: -.04, gaze:  .25, left: [-50, -16], right: [ 50, -16], angles: [   0], ease: 'smooth' },
        { t: .74,  shiftX:  -6, tilt: -.04, liftY: 24, squash: -.02, gaze: -.20, left: [-46,  -8], right: [ 46,  -8], angles: [   0], ease: 'smooth' },
        { t: .88,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-36,  28], right: [ 34,  28], angles: [ -38], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .24 && p < .82 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [hoverUmbrella(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .94) return
        var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.78, .94, p))
        if (env <= .02) return
        var cy = ctx.feetY - 102, spin = p * 12
        // 双侧海雕羽翼光弧（合批 2 槽，张于躯干外侧）
        var wing = '', core = ''
        for (var s = -1; s <= 1; s += 2) {
            var x0 = cx + s * 66, y0 = cy + 12
            var x1 = cx + s * (132 + 24 * env), y1 = cy - 42 - 12 * Math.sin(p * 12)
            var x2 = cx + s * (114 + 18 * env), y2 = cy + 28
            wing += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(cx + s * 116) + ' ' + Kit.round1(cy - 54) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
                  + 'Q' + Kit.round1(cx + s * 128) + ' ' + Kit.round1(cy + 6) + ' ' + Kit.round1(x2) + ' ' + Kit.round1(y2) + 'Z'
            core += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(cx + s * 112) + ' ' + Kit.round1(cy - 44) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
        }
        out.push({ d: wing, color: '#1d5680', width: 1.8, fill: '#4ea8de', fillOpacity: .42, opacity: env * .92 })
        out.push({ d: core, color: '#e0f6ff', width: 2.6, opacity: env * .95 })
        // 溟海潮涡旋带 + 脚下海浪双环（共 8 槽）
        Kit.pushSpiralArc(out, cx, cy + 26, 128, 28, spin, spin + 3.5, '#4ea8de', '#e0f6ff', 6.0, env * .88)
        Kit.pushRing(out, cx, ground, 58 + 66 * env, (58 + 66 * env) * .20, '#4ea8de', '#e0f6ff', 4.4, env * .90, 'rgba(78,168,222,0.16)')
        Kit.pushRing(out, cx, ground, 34 + 38 * env, (34 + 38 * env) * .18, '#8cd8ff', '', 2.2, env * .80)
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, cy, ctx.time, Tide.tideBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .84) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
