.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "flame.js" as Flame

// 天策招牌二：战八方（扎稳马步甩枪大风车，长枪绕身三周半 360° 烈焰狂扫 + 三层赤金火带与外圈枪焰刃）。

function whirlwindSpear(phase, cx, feetY, back) {
    var cy = feetY - 92, rx = 116, ry = 24
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        var startAng = Kit.angleApproach(8, back.angleDeg, 1)
        return {
            x: Kit.mix(back.x, cx + rx, u0),
            y: Kit.mix(back.y, cy, u0) - 18 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(startAng, 8, u0),
            scale: Kit.mix(back.scaleX, .88, u0),
            front: u0 > .45, noTrail: u0 < .65
        }
    }
    if (phase < .84) {
        var u1 = (phase - .18) / .66
        var eased = u1 + .05 * Math.sin(Math.PI * u1)
        var th = eased * Math.PI * 7.0
        var depth = Math.sin(th)
        var tang = Math.atan2(Math.cos(th) * ry, -Math.sin(th) * rx) * 180 / Math.PI
        var persp = .89 + depth * .11
        return {
            x: cx + Math.cos(th) * rx,
            y: cy + depth * ry,
            angleDeg: tang,
            scale: persp,
            front: depth >= -.08, noTrail: false
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    var endAng = Kit.angleApproach(172, back.angleDeg, 1)
    return {
        x: Kit.mix(cx - rx, back.x, u2),
        y: Kit.mix(cy, back.y, u2) - 22 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(172, endAng, u2),
        scale: Kit.mix(.88, back.scaleX, u2),
        front: u2 < .35, noTrail: true
    }
}

function drawZhanbafang(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .16 || p > .95) return
    var fade = Rig.smooth(.16, .24, p) * (1 - Rig.smooth(.82, .95, p))
    if (fade <= .02) return
    var spin = (p - .16) * 29
    var cy = ground - 96
    // 3 层赤焰枪风旋带（6 槽）
    Kit.pushSpiralArc(out, cx, cy + 42, 148, 34, spin, spin + 3.5, '#c92e22', '#ffe6a3', 8.6, fade * .88)
    Kit.pushSpiralArc(out, cx, cy - 6, 134, 30, spin + 2.1, spin + 5.7, '#ff6d2e', '#ffffff', 7.4, fade * .94)
    Kit.pushSpiralArc(out, cx, cy - 54, 110, 25, spin + 4.2, spin + 7.2, '#ffb84d', '#fff8de', 5.6, fade * .82)
    // 外圈 6 道烈焰枪锋月牙（合批 2 槽，始终位于躯干外侧不遮面部）
    var fOuter = '', fCore = ''
    for (var i = 0; i < 6; ++i) {
        var ang = spin * .88 + i * Math.PI / 3
        var r = 114 + (i % 2) * 22
        var a0 = ang - .32, a1 = ang + .32
        var x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r * .40
        var xm = cx + Math.cos(ang) * (r + 16), ym = cy + Math.sin(ang) * (r + 16) * .40
        var x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r * .40
        var xi = cx + Math.cos(ang) * (r - 4), yi = cy + Math.sin(ang) * (r - 4) * .40
        fOuter += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(xm) + ' ' + Kit.round1(ym) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
                + 'Q' + Kit.round1(xi) + ' ' + Kit.round1(yi) + ' ' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Z'
        fCore += 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(xm) + ' ' + Kit.round1(ym) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
    }
    out.push({ d: fOuter, color: '#9e1c14', width: 1.5, fill: '#ff7034', fillOpacity: .76, opacity: fade * .90 })
    out.push({ d: fCore, color: '#fff8db', width: 2.0, opacity: fade * .92 })
    // 脚下赤金气旋双环（3 槽）
    Kit.pushRing(out, cx, ground, 66 + 68 * fade, (66 + 68 * fade) * .20, '#e64838', '#ffe6a3', 4.8, fade * .86)
    Kit.pushRing(out, cx, ground, 42 + 44 * fade, (42 + 44 * fade) * .18, '#ff9944', '', 2.2, fade * .76)
    if (!state.signatureBloomDone && p >= .26) {
        state.signatureBloomDone = true
        state.signatureDustDone = true
        state.spawnDust(cx, Anatomy.normalScene.groundY, time)
        state.spawnBurst(cx, cy, time, Flame.flameBloom)
    }
}

var skill = {
    name: '战八方',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 26,  52], angles: [-112] },
        { t: .15,  shiftX:  -6, tilt: -.06, liftY:  0, squash:  .18, gaze:  .20, left: [-46,  14], right: [ 42,  24], angles: [   8], ease: 'easeIn' },
        { t: .26,  shiftX:  14, tilt:  .10, liftY:  6, squash:  .04, gaze:  .32, left: [-54, -18], right: [ 40,  28], angles: [   0], ease: 'snap' },
        { t: .39,  shiftX: -14, tilt: -.10, liftY:  8, squash:  .04, gaze: -.32, left: [-38,  28], right: [ 54, -18], angles: [   0], ease: 'snap' },
        { t: .52,  shiftX:  14, tilt:  .10, liftY:  8, squash:  .04, gaze:  .32, left: [-54, -18], right: [ 40,  28], angles: [   0], ease: 'snap' },
        { t: .65,  shiftX: -14, tilt: -.10, liftY:  6, squash:  .04, gaze: -.32, left: [-38,  28], right: [ 54, -18], angles: [   0], ease: 'snap' },
        { t: .78,  shiftX:  10, tilt:  .08, liftY:  2, squash:  .08, gaze:  .20, left: [-50,  -8], right: [ 44,  20], angles: [   0], ease: 'snap' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .18, gaze:  .00, left: [-38,  30], right: [ 36,  28], angles: [-112], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 26,  52], angles: [-112], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .22 && p < .82 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [whirlwindSpear(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        drawZhanbafang(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
