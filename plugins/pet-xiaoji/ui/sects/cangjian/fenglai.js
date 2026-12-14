.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑招牌二：风来吴山（重剑离手高速绕身大风车，前掠峰值切像素涂抹帧 + 角色随风车左右球面拧腰）。

function whirlwindSword(phase, cx, feetY, back) {
    var cy = feetY - 94, rx = 116, ry = 26
    if (phase < .16) {
        var u0 = Rig.smooth(0, .16, phase)
        return {
            x: Kit.mix(back.x, cx + rx, u0),
            y: Kit.mix(back.y, cy, u0) - 20 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 6, u0),
            scale: Kit.mix(back.scaleX, .84, u0),
            front: u0 > .45, noTrail: u0 < .65
        }
    }
    if (phase < .84) {
        var u1 = (phase - .16) / .68
        var eased = u1 + .05 * Math.sin(Math.PI * u1)
        var th = eased * Math.PI * 7.0
        var depth = Math.sin(th)
        var tang = Math.atan2(Math.cos(th) * ry, -Math.sin(th) * rx) * 180 / Math.PI
        var persp = .82 + depth * .14
        // 重剑贴身高速扫过身前时切为像素涂抹帧，化作贴合旋风外弧的金光飓风。
        var frontRush = depth > .32
        return {
            part: frontRush ? 'zhongjian_smear' : 'zhongjian',
            grip: frontRush ? [10.5, 59.4] : [9.5, 9.0],
            tip: frontRush ? [88, 56] : [68, 9.0],
            x: cx + Math.cos(th) * rx,
            y: cy + depth * ry,
            angleDeg: tang,
            scale: persp,
            scaleX: persp * (frontRush ? 1.06 : 1),
            scaleY: persp * (frontRush ? .46 : 1),
            mirror: 1,
            front: depth >= -.08,
            noTrail: frontRush
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx - rx, back.x, u2),
        y: Kit.mix(cy, back.y, u2) - 24 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(174, back.angleDeg, u2),
        scale: Kit.mix(.82, back.scaleX, u2),
        front: u2 < .35, noTrail: true
    }
}

function drawWhirlwind(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .15 || p > .95) return
    var fade = Rig.smooth(.15, .23, p) * (1 - Rig.smooth(.82, .95, p))
    if (fade <= .02) return
    var spin = (p - .15) * 28
    var cy = ground - 98
    Kit.pushSpiralArc(out, cx, cy + 44, 148, 36, spin, spin + 3.4, '#f5921d', '#fff8d6', 8.6, fade * .86)
    Kit.pushSpiralArc(out, cx, cy - 4, 134, 32, spin + 2.1, spin + 5.6, '#f5be38', '#ffffff', 7.4, fade * .92)
    Kit.pushSpiralArc(out, cx, cy - 52, 110, 26, spin + 4.2, spin + 7.2, '#ffd86b', '#fffdf2', 5.8, fade * .80)
    var bFill = '', bCore = ''
    for (var i = 0; i < 6; ++i) {
        var ang = spin * .85 + i * Math.PI / 3
        var r = 114 + (i % 2) * 22
        var a0 = ang - .34, a1 = ang + .34
        var x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r * .42
        var xm = cx + Math.cos(ang) * (r + 14), ym = cy + Math.sin(ang) * (r + 14) * .42
        var x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r * .42
        var xi = cx + Math.cos(ang) * (r - 4), yi = cy + Math.sin(ang) * (r - 4) * .42
        bFill += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(xm) + ' ' + Kit.round1(ym) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
               + 'Q' + Kit.round1(xi) + ' ' + Kit.round1(yi) + ' ' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Z'
        bCore += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(xm) + ' ' + Kit.round1(ym) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
    }
    out.push({ d: bFill, color: '#d97b0c', width: 1.4, fill: '#ffe078', fillOpacity: .72, opacity: fade * .88 })
    out.push({ d: bCore, color: '#ffffff', width: 2.0, opacity: fade * .90 })
    Kit.pushRing(out, cx, ground, 66 + 68 * fade, (66 + 68 * fade) * .20, '#f5be38', '#fff5cc', 4.6, fade * .84)
    Kit.pushRing(out, cx, ground, 42 + 44 * fade, (42 + 44 * fade) * .18, '#ffd86b', '', 2.2, fade * .74)
    if (!state.signatureBloomDone && p >= .24) {
        state.signatureBloomDone = true
        state.signatureDustDone = true
        state.spawnDust(cx, Anatomy.normalScene.groundY, time)
        state.spawnBurst(cx, cy, time, Slash.ginkgoBloom)
    }
}

var skill = {
    name: '风来吴山',
    customEffect: true,
    propAttach: [0, 1],
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-28,  42,  4], right: [ 24,  52,  4], angles: [51, 51] },
        { t: .14,  shiftX:  -6, tilt: -.06, liftY:  0, squash:  .16, gaze:  .18, turn: -14, left: [-18, -50, -8], right: [ 34,  30,  8], angles: [51, 16], ease: 'easeIn' },
        { t: .26,  shiftX:  12, tilt:  .09, liftY: 10, squash:  .02, gaze:  .30, turn:  20, left: [-38,  18, 18], right: [ 36,  38,  4], angles: [51,  0], ease: 'snap' },
        { t: .39,  shiftX: -12, tilt: -.09, liftY: 12, squash:  .02, gaze: -.30, turn: -20, left: [-34,  34,  4], right: [ 42,  16, 18], angles: [51,  0], ease: 'snap' },
        { t: .52,  shiftX:  12, tilt:  .09, liftY: 12, squash:  .02, gaze:  .30, turn:  20, left: [-38,  18, 18], right: [ 36,  38,  4], angles: [51,  0], ease: 'snap' },
        { t: .65,  shiftX: -12, tilt: -.09, liftY: 10, squash:  .02, gaze: -.30, turn: -20, left: [-34,  34,  4], right: [ 42,  16, 18], angles: [51,  0], ease: 'snap' },
        { t: .78,  shiftX:   8, tilt:  .07, liftY:  4, squash:  .08, gaze:  .20, turn:  14, left: [-36,  24, 14], right: [ 34,  34,  4], angles: [51,  0], ease: 'snap' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .16, gaze:  .00, turn:  -6, left: [-12, -48, -8], right: [ 30,  42,  4], angles: [51, 51], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-28,  42,  4], right: [ 24,  52,  4], angles: [51, 51], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .22 && p < .82 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length >= 2 ? [null, whirlwindSword(phase, cx, feetY, backs[1])] : null
    },
    onStep: function(ctx) {
        drawWhirlwind(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
