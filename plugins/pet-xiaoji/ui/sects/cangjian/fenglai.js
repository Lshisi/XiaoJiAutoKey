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

var TWO_PI = Math.PI * 2

function appendWrapArc(backArr, frontArr, cx, cy, rx, ry, a0, span) {
    var base = ((a0 % TWO_PI) + TWO_PI) % TWO_PI
    var end = base + span
    var intervals = [
        { lo: 0, hi: Math.PI, front: true },
        { lo: Math.PI, hi: TWO_PI, front: false },
        { lo: TWO_PI, hi: TWO_PI + Math.PI, front: true },
        { lo: TWO_PI + Math.PI, hi: TWO_PI * 2, front: false }
    ]
    for (var k = 0; k < intervals.length; ++k) {
        var iv = intervals[k]
        var s0 = Math.max(base, iv.lo), s1 = Math.min(end, iv.hi)
        if (s1 - s0 < .08) continue
        var steps = Math.max(4, Math.ceil((s1 - s0) * 5))
        var pts = Kit.crescentArcPts(cx, cy, rx, ry, s0, s1, steps)
        for (var i = 0; i < pts.length; ++i) {
            pts[i][0] = Kit.clX(pts[i][0])
            pts[i][1] = Kit.clY(pts[i][1])
        }
        var d = Kit.pointsToSmoothPath(pts)
        if (!d) continue
        if (iv.front) frontArr.push(d)
        else backArr.push(d)
    }
}

function drawWhirlwind(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .15 || p > .95) return
    var fade = Rig.smooth(.15, .23, p) * (1 - Rig.smooth(.82, .95, p))
    if (fade <= .02) return
    var spin = (p - .15) * 28
    var cy = ground - 98

    // 1) 地面金旋风气环（宽边外发光 + 锐利双环）
    var rMain = 70 + 70 * fade
    Kit.pushRing(out, cx, ground, rMain + 6, (rMain + 6) * .21, '#ff9514', '', 12.0, fade * .28, 'rgba(255,214,102,0.16)')
    Kit.pushRing(out, cx, ground, rMain, rMain * .20, '#f5be38', '#fff8d6', 4.8, fade * .88)
    Kit.pushRing(out, cx, ground, 42 + 46 * fade, (42 + 46 * fade) * .18, '#ffd86b', '', 2.4, fade * .76)

    // 2) 四层 3D 包身大风车旋风带：按前后半周拆分，前弧掠过胸腹与冠顶、避让双眼
    var backArcs = [], frontArcs = []
    appendWrapArc(backArcs, frontArcs, cx, ground - 32, 152, 34, spin, 3.6)
    appendWrapArc(backArcs, frontArcs, cx, ground - 88, 148, 32, spin + 2.1, 3.8)
    appendWrapArc(backArcs, frontArcs, cx, ground - 64, 122, 24, spin + 4.4, 3.1)
    appendWrapArc(backArcs, frontArcs, cx, ground - 166, 108, 22, spin + 1.0, 3.2)

    if (backArcs.length) {
        var bd = backArcs.join('')
        out.push({ d: bd, color: '#ff9514', width: 17.0, opacity: fade * .30 })
        out.push({ d: bd, color: '#f5b82e', width: 7.8, opacity: fade * .88 })
        out.push({ d: bd, color: '#fffef2', width: 2.6, opacity: fade * .95 })
    }

    // 3) 绕身金风刃（按 sin(ang) 拆分为身后与身前两组月牙风刃）
    var bbFill = '', bbCore = '', fbFill = '', fbCore = ''
    for (var i = 0; i < 6; ++i) {
        var ang = spin * .88 + i * Math.PI / 3
        var r = 118 + (i % 2) * 24
        var a0 = ang - .36, a1 = ang + .36
        var yBase = ground - 78 + (i % 3 - 1) * 22
        var x0 = Kit.clX(cx + Math.cos(a0) * r), y0 = Kit.clY(yBase + Math.sin(a0) * r * .34)
        var xm = Kit.clX(cx + Math.cos(ang) * (r + 16)), ym = Kit.clY(yBase + Math.sin(ang) * (r + 16) * .34)
        var x1 = Kit.clX(cx + Math.cos(a1) * r), y1 = Kit.clY(yBase + Math.sin(a1) * r * .34)
        var xi = Kit.clX(cx + Math.cos(ang) * (r - 5)), yi = Kit.clY(yBase + Math.sin(ang) * (r - 5) * .34)
        var segFill = 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(xm) + ' ' + Kit.round1(ym) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
                    + 'Q' + Kit.round1(xi) + ' ' + Kit.round1(yi) + ' ' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Z'
        var segCore = 'M' + Kit.round1(x0) + ' ' + Kit.round1(y0) + 'Q' + Kit.round1(xm) + ' ' + Kit.round1(ym) + ' ' + Kit.round1(x1) + ' ' + Kit.round1(y1)
        if (Math.sin(ang) >= 0) {
            fbFill += segFill; fbCore += segCore
        } else {
            bbFill += segFill; bbCore += segCore
        }
    }
    if (bbFill) {
        out.push({ d: bbFill, color: '#d97b0c', width: 1.5, fill: '#ffe078', fillOpacity: .74, opacity: fade * .88 })
        out.push({ d: bbCore, color: '#ffffff', width: 2.0, opacity: fade * .90 })
    }

    // 4) 前景层（front: true）：身前包身旋风 + 前景风刃外发光 + 重剑前掠高光星芒
    if (frontArcs.length) {
        var fd = frontArcs.join('')
        out.push({ d: fd, color: '#ff9d1c', width: 18.0, opacity: fade * .36, front: true })
        out.push({ d: fd, color: '#ffc840', width: 8.6, opacity: fade * .92, front: true })
        out.push({ d: fd, color: '#ffffff', width: 3.0, opacity: fade * .96, front: true })
    }
    if (fbFill) {
        out.push({ d: fbCore, color: '#ff9d1c', width: 9.0, opacity: fade * .32, front: true })
        out.push({ d: fbFill, color: '#d97b0c', width: 1.6, fill: '#ffe885', fillOpacity: .80, opacity: fade * .92, front: true })
        out.push({ d: fbCore, color: '#ffffff', width: 2.2, opacity: fade * .96, front: true })
    }
    if (p >= .18 && p <= .82) {
        var u1 = (p - .16) / .68
        var th = (u1 + .05 * Math.sin(Math.PI * u1)) * Math.PI * 7.0
        var depth = Math.sin(th)
        if (depth > .28) {
            var gx = cx + Math.cos(th) * 124
            var gy = ground - 88 + depth * 28
            var glintOp = fade * Rig.smooth(.28, .85, depth)
            var before = out.length
            Kit.pushStarburst(out, gx, gy, 14 + 14 * glintOp, 4.2, 4, th * .5, '#ffd862', 1.6, glintOp * .92, '#ffffff')
            Kit.tagFront(out, before)
        }
    }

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
