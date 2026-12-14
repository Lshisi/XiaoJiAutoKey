.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑招牌三：九溪弥烟（问水轻剑踏地顿帧二连斩 + 弥烟剑气阵与八道上浮金杏剑芒）。

function drawJiuxi(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    var cy = ground - 110
    if (p >= .20 && p <= .46) {
        var u1 = (p - .20) / .26
        var a1 = Math.sin(Math.PI * u1)
        Kit.pushSlashArc(out, Kit.crescentArcPts(cx - 28, cy + 10, 146, 102, 2.55, 4.10, 14),
                         '#f5be38', '#fffdf2', 9.2, 2.8, a1 * .92)
    }
    if (p >= .36 && p <= .64) {
        var u2 = (p - .36) / .28
        var a2 = Math.sin(Math.PI * u2)
        Kit.pushSlashArc(out, Kit.crescentArcPts(cx + 28, cy + 10, 146, 102, -.75, .95, 14),
                         '#ffd84d', '#ffffff', 9.2, 2.8, a2 * .92)
    }
    if (p >= .46 && p <= .96) {
        var u3 = (p - .46) / .50
        var burst = 1 - Math.pow(1 - u3, 2.6)
        var fade = Rig.smooth(.46, .54, p) * (1 - Rig.smooth(.82, .96, p))
        var rOut = 58 + 114 * burst, rIn = 34 + 74 * burst
        Kit.pushRing(out, cx, ground, rOut, rOut * .20, '#f5be38', '#fff5cc', 4.6 - 1.8 * u3, fade * .88)
        Kit.pushRing(out, cx, ground, rIn, rIn * .18, '#ffd86b', '', 2.4, fade * .76)
        var pOuter = '', pCore = ''
        for (var i = 0; i < 8; ++i) {
            var th = (i / 8) * Math.PI * 2 + .22
            var px = cx + Math.cos(th) * (96 + 52 * burst)
            var py = ground - 4 + Math.sin(th) * 20
            var h = (38 + (i % 2) * 22) * Math.sin(Math.PI * Math.min(1, u3 * 1.12))
            if (h <= 3) continue
            var w = 4.6 + (i % 2) * 1.6
            var topY = py - h - 18 * u3
            pOuter += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY)
                    + 'L' + Kit.round1(px + w) + ' ' + Kit.round1(py - h * .38)
                    + 'L' + Kit.round1(px) + ' ' + Kit.round1(py)
                    + 'L' + Kit.round1(px - w) + ' ' + Kit.round1(py - h * .38) + 'Z'
            pCore += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY + 4) + 'L' + Kit.round1(px) + ' ' + Kit.round1(py - 4)
        }
        out.push({ d: pOuter, color: '#d98816', width: 1.4, fill: '#ffe27a', fillOpacity: .78, opacity: fade * .90 })
        out.push({ d: pCore, color: '#ffffff', width: 2.0, opacity: fade * .94 })
        if (!state.signatureBloomDone && p >= .52) {
            state.signatureBloomDone = true
            state.signatureDustDone = true
            state.spawnDust(cx, Anatomy.normalScene.groundY, time)
            state.spawnBurst(cx, cy, time, Slash.ginkgoBloom)
        }
    }
}

var skill = {
    name: '九溪弥烟',
    customEffect: true,
    propAttach: [1, 0],
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-30,  34], right: [ 24,  52], angles: [  -84, 128] },
        { t: .14,  shiftX:  10, tilt:  .08, liftY:  0, squash:  .14, gaze: -.20, left: [-22, -46], right: [ 36,  24], angles: [  -66, 128], ease: 'easeIn' },
        { t: .22,  shiftX: -16, tilt: -.12, liftY:  0, squash:  .18, gaze: -.35, left: [-38,  20], right: [ 52,  -6], angles: [ -206, 128], ease: 'snap' },
        { t: .31,  shiftX: -15, tilt: -.11, liftY:  0, squash:  .12, gaze: -.35, left: [-38,  20], right: [ 52,  -6], angles: [ -206, 128], ease: 'smooth' },
        { t: .40,  shiftX:  16, tilt:  .11, liftY:  8, squash: -.04, gaze:  .30, left: [-26, -44], right: [ 52, -16], angles: [  -84, 128], ease: 'snap' },
        { t: .52,  shiftX:  14, tilt:  .09, liftY:  6, squash: -.02, gaze:  .25, left: [-28, -42], right: [ 50, -14], angles: [  -88, 128], ease: 'smooth' },
        { t: .62,  shiftX:  -4, tilt: -.04, liftY:  0, squash:  .20, gaze: -.10, left: [-46,  24], right: [ 44,  22], angles: [ -148, 128], ease: 'snap' },
        { t: .78,  shiftX:  -2, tilt: -.02, liftY:  0, squash:  .09, gaze: -.05, left: [-44,  24], right: [ 40,  22], angles: [ -144, 128], ease: 'smooth' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .03, gaze:  .00, left: [-34, -18], right: [ 30,  36], angles: [  -84, 128], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-30,  34], right: [ 24,  52], angles: [  -84, 128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .56 && p < .84 },
    afterPlan: function(ctx) {
        var phase = ctx.phase
        if (phase >= .22 && phase < .29) ctx.kin.shiftX += Math.sin((phase - .22) * 280) * 4.5 * (1 - (phase - .22) / .07)
        if (phase >= .62 && phase < .70) ctx.kin.shiftX += Math.sin((phase - .62) * 260) * 5.0 * (1 - (phase - .62) / .08)
    },
    onStep: function(ctx) {
        drawJiuxi(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
