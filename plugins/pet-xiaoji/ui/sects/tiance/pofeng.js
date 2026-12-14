.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "flame.js" as Flame

// 天策招牌三：破风穿云（左踏稳步让出右侧枪尖与气浪空间，右手三连突刺：低刺破风 -> 斜挑穿云 -> 蓄势龙啸贯日三环音爆）。

function drawThrustCone(out, x0, y0, angleDeg, len, spread, fade, col, core) {
    if (fade <= .02) return
    var rad = angleDeg * Math.PI / 180
    var ca = Math.cos(rad), sa = Math.sin(rad)
    var nx = -sa, ny = ca
    var tx = Kit.clX(x0 + ca * len), ty = Kit.clY(y0 + sa * len)
    var bx1 = Kit.clX(x0 + nx * spread), by1 = Kit.clY(y0 + ny * spread)
    var bx2 = Kit.clX(x0 - nx * spread), by2 = Kit.clY(y0 - ny * spread)
    var cone = 'M' + Kit.round1(bx1) + ' ' + Kit.round1(by1) + 'L' + Kit.round1(tx) + ' ' + Kit.round1(ty)
             + 'L' + Kit.round1(bx2) + ' ' + Kit.round1(by2) + 'Z'
    out.push({ d: cone, color: col, width: 1.8, fill: col, fillOpacity: .38, opacity: fade })
    Kit.pushBeam(out, x0, y0, tx, ty, col, core, 6.2 * fade + 1.8, fade * .94)
}

function drawPofeng(state, plan, props, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    var tip = props.length ? props[0].tip : { x: cx + 120, y: ground - 110 }
    // 第一刺：低位平刺破风（p=0.14..0.30，3 槽，以枪尖为中心爆发前冲火锥）
    if (p >= .14 && p <= .30) {
        var u1 = (p - .14) / .16
        var f1 = Math.sin(Math.PI * u1)
        drawThrustCone(out, tip.x - 56, tip.y - 4, 6, 86 + 34 * u1, 18 * (1 - .25 * u1), f1 * .94, '#e64838', '#fff8dc')
    }
    // 第二刺：斜上挑刺穿云（p=0.33..0.49，3 槽）
    if (p >= .33 && p <= .49) {
        var u2 = (p - .33) / .16
        var f2 = Math.sin(Math.PI * u2)
        drawThrustCone(out, tip.x - 50, tip.y + 18, -22, 92 + 38 * u2, 20 * (1 - .25 * u2), f2 * .95, '#ff6d2e', '#ffffff')
    }
    // 第三刺：蓄力龙啸贯日终结（p=0.58..0.92，<= 11 槽，全程完整留在 460px 画面内）
    if (p >= .58 && p <= .92) {
        var u3 = (p - .58) / .34
        var burst = 1 - Math.pow(1 - u3, 3)
        var f3 = Rig.smooth(.58, .62, p) * (1 - Rig.smooth(.78, .92, p))
        if (f3 > .02) {
            var baseX = tip.x - 74, baseY = tip.y + 4
            drawThrustCone(out, baseX, baseY, -4, 96 + 52 * burst, 28 * (1 - .32 * u3), f3 * .96, '#e64838', '#ffffff')
            for (var k = 0; k < 3; ++k) {
                var ku = Kit.clamp((u3 - k * .08) / .75, 0, 1)
                if (ku <= .02) continue
                var rx = 9 + 7 * ku
                var ry = (22 + k * 11) * (.45 + .55 * ku)
                var ox = baseX + 26 + k * 24 + ku * 12
                var oy = baseY - (ox - baseX) * .07
                Kit.pushRing(out, ox, oy, rx, ry, k === 2 ? '#ffd84d' : '#ff6d2e', '#fff8e8', 4.2 - 1.6 * ku, f3 * (1 - .35 * ku))
            }
            var gr = 44 + 86 * burst
            Kit.pushRing(out, cx, ground, gr, gr * .19, '#e64838', '#ffe6a3', 4.4 - 1.8 * u3, f3 * .84)
        }
        if (!state.signatureBloomDone && p >= .60) {
            state.signatureBloomDone = true
            state.signatureDustDone = true
            state.glintAt = time
            state.spawnDust(cx - 10, Anatomy.normalScene.groundY, time)
            state.spawnBurst(Math.min(430, tip.x), tip.y, time, Flame.flameBloom)
        }
    }
}

var skill = {
    name: '破风穿云',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-112] },
        { t: .10,  shiftX: -54, tilt: -.08, liftY:  0, squash:  .14, gaze:  .30, left: [-40,  22], right: [  6,  20], angles: [   6], ease: 'easeIn' },
        { t: .17,  shiftX: -30, tilt:  .10, liftY:  0, squash:  .06, gaze:  .52, left: [-48,  14], right: [ 26,  16], angles: [   6], ease: 'snap' },
        { t: .26,  shiftX: -32, tilt:  .08, liftY:  0, squash:  .04, gaze:  .48, left: [-46,  16], right: [ 24,  16], angles: [   6], ease: 'smooth' },
        { t: .31,  shiftX: -52, tilt: -.06, liftY:  0, squash:  .12, gaze:  .35, left: [-42,  24], right: [  8,  22], angles: [ -22], ease: 'easeIn' },
        { t: .38,  shiftX: -28, tilt:  .11, liftY:  6, squash: -.03, gaze:  .55, left: [-48,  12], right: [ 28,  -6], angles: [ -22], ease: 'snap' },
        { t: .46,  shiftX: -30, tilt:  .09, liftY:  4, squash:  .00, gaze:  .50, left: [-46,  14], right: [ 26,  -4], angles: [ -22], ease: 'smooth' },
        { t: .54,  shiftX: -62, tilt: -.12, liftY:  0, squash:  .22, gaze:  .40, left: [-44,  20], right: [  4,  16], angles: [  -4], ease: 'easeIn' },
        { t: .61,  shiftX: -26, tilt:  .14, liftY:  0, squash:  .16, gaze:  .62, left: [-52,  10], right: [ 32,   8], angles: [  -4], ease: 'snap' },
        { t: .79,  shiftX: -28, tilt:  .11, liftY:  0, squash:  .08, gaze:  .52, left: [-50,  14], right: [ 28,  10], angles: [  -4], ease: 'smooth' },
        { t: .90,  shiftX:  -6, tilt:  .02, liftY:  0, squash:  .04, gaze:  .10, left: [-34,  34], right: [ 24,  26], angles: [ -54], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-112], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .60 && p < .85 },
    afterPlan: function(ctx) {
        var phase = ctx.phase
        if (phase >= .17 && phase < .23) ctx.kin.shiftX += Math.sin((phase - .17) * 320) * 4.0 * (1 - (phase - .17) / .06)
        if (phase >= .38 && phase < .44) ctx.kin.shiftX += Math.sin((phase - .38) * 320) * 4.5 * (1 - (phase - .38) / .06)
        if (phase >= .61 && phase < .72) {
            var decay = Math.pow(1 - (phase - .61) / .11, 1.3)
            ctx.kin.shiftX += Math.sin((phase - .61) * 340) * 7.5 * decay
            ctx.kin.squash += .06 * decay * Math.abs(Math.sin((phase - .61) * 200))
        }
    },
    onStep: function(ctx) {
        drawPofeng(ctx.state, ctx.plan, ctx.props, ctx.cx, ctx.time)
    }
}
