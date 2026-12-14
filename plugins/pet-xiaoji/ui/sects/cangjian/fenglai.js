.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑招牌二：风来吴山（山居重剑大风车，绕身三周半 360° 狂风横扫 + 三层黄金旋带与银杏风刃）。

function whirlwindSword(phase, cx, feetY, back) {
    var cy = feetY - 94, rx = 114, ry = 25
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        return {
            x: Kit.mix(back.x, cx + rx, u0),
            y: Kit.mix(back.y, cy, u0) - 20 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 6, u0),
            scale: Kit.mix(back.scaleX, .82, u0),
            front: u0 > .45, noTrail: u0 < .65
        }
    }
    if (phase < .84) {
        var u1 = (phase - .18) / .66
        var eased = u1 + .05 * Math.sin(Math.PI * u1)
        var th = eased * Math.PI * 7.0
        var depth = Math.sin(th)
        var tang = Math.atan2(Math.cos(th) * ry, -Math.sin(th) * rx) * 180 / Math.PI
        var persp = .83 + depth * .11
        return {
            x: cx + Math.cos(th) * rx,
            y: cy + depth * ry,
            angleDeg: tang,
            scale: persp,
            front: depth >= -.08, noTrail: false
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx - rx, back.x, u2),
        y: Kit.mix(cy, back.y, u2) - 24 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(174, back.angleDeg, u2),
        scale: Kit.mix(.80, back.scaleX, u2),
        front: u2 < .35, noTrail: true
    }
}

function drawWhirlwind(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .16 || p > .95) return
    var fade = Rig.smooth(.16, .24, p) * (1 - Rig.smooth(.82, .95, p))
    if (fade <= .02) return
    var spin = (p - .16) * 28
    var cy = ground - 98
    Kit.pushSpiralArc(out, cx, cy + 44, 146, 36, spin, spin + 3.4, '#f5921d', '#fff8d6', 8.4, fade * .86)
    Kit.pushSpiralArc(out, cx, cy - 4, 132, 32, spin + 2.1, spin + 5.6, '#f5be38', '#ffffff', 7.2, fade * .92)
    Kit.pushSpiralArc(out, cx, cy - 52, 108, 26, spin + 4.2, spin + 7.2, '#ffd86b', '#fffdf2', 5.6, fade * .80)
    var bFill = '', bCore = ''
    for (var i = 0; i < 6; ++i) {
        var ang = spin * .85 + i * Math.PI / 3
        var r = 112 + (i % 2) * 22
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
    if (!state.signatureBloomDone && p >= .26) {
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
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  42], right: [ 24,  52], angles: [ 52, 128] },
        { t: .15,  shiftX:   0, tilt: -.06, liftY:  0, squash:  .18, gaze:  .15, left: [-34,  34], right: [ 52,  14], angles: [ 52,  16], ease: 'easeIn' },
        { t: .26,  shiftX:  14, tilt:  .10, liftY:  8, squash:  .04, gaze:  .30, left: [-54, -22], right: [ 38,  32], angles: [ 52,   0], ease: 'snap' },
        { t: .39,  shiftX: -14, tilt: -.10, liftY: 10, squash:  .04, gaze: -.30, left: [-36,  32], right: [ 54, -22], angles: [ 52,   0], ease: 'snap' },
        { t: .52,  shiftX:  14, tilt:  .10, liftY: 10, squash:  .04, gaze:  .30, left: [-54, -22], right: [ 38,  32], angles: [ 52,   0], ease: 'snap' },
        { t: .65,  shiftX: -14, tilt: -.10, liftY:  8, squash:  .04, gaze: -.30, left: [-36,  32], right: [ 54, -22], angles: [ 52,   0], ease: 'snap' },
        { t: .78,  shiftX:  10, tilt:  .08, liftY:  4, squash:  .08, gaze:  .20, left: [-52, -12], right: [ 44,  24], angles: [ 52,   0], ease: 'snap' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .18, gaze:  .00, left: [-36,  34], right: [ 36,  30], angles: [ 52, 124], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  42], right: [ 24,  52], angles: [ 52, 128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .22 && p < .82 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length >= 2 ? [null, whirlwindSword(phase, cx, feetY, backs[1])] : null
    },
    onStep: function(ctx) {
        drawWhirlwind(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
