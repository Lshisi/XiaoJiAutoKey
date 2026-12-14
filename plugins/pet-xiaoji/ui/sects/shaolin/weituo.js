.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 少林招牌二：韦陀献杵（易筋经爆发，凌空高跃抡杖过顶 -> 雷霆重杖劈地金莲双柱降魔）。

var zenBloom = {
    count: 10, phase: 0.12, rx: 14, ry: 9, speed: 44, speedAlt: 22, vyScale: 0.52, vyBias: -14,
    colors: ['#ffd86b', '#fff4cf', '#f5b841', '#ffe89a'], accent: '#fffdf2',
    life: 0.72, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6
}

function drawWeituo(state, plan, cx, time, kit) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .50) {
        var ch = Rig.smooth(.16, .42, p)
        if (ch <= .02) return
        var topY = ground - 266 - 48 * ch
        var r = 34 + 26 * (1 - ch * .35)
        Kit.pushRing(out, cx - 10, topY, r, r * .28, kit.accent, kit.accentLight, 4.2, ch * .82)
        Kit.pushStarburst(out, cx - 10, topY, 16 + 10 * ch, 4.5, 8, p * 2.8, '#ffe694', 1.8, ch * .90, '#fff9de')
        return
    }
    var u = Kit.clamp((p - .50) / .42, 0, 1)
    var fade = 1 - Rig.smooth(.54, 1, u)
    if (fade <= .01) return
    var burst = 1 - Math.pow(1 - u, 3)
    var rOut = 46 + 144 * burst
    var rIn = 26 + 92 * burst
    Kit.pushRing(out, cx, ground, rOut, rOut * .20, '#f5b841', '#fff8d6', 5.8 - 2.6 * u, fade * .92, 'rgba(245,184,65,0.22)')
    Kit.pushRing(out, cx, ground, rIn, rIn * .18, '#ffd86b', '', 2.8 - 1.2 * u, fade * .84)
    var lotus = ''
    for (var f = 0; f < 8; ++f) {
        var fa = f * Math.PI * .25 + u * .35
        var lx = Math.cos(fa) * rIn * 1.15, ly = Math.sin(fa) * rIn * .23
        var px = -Math.sin(fa) * rIn * .20, py = Math.cos(fa) * rIn * .045
        lotus += 'M' + Kit.round1(cx) + ' ' + Kit.round1(ground)
            + 'Q' + Kit.round1(cx + lx * .55 + px) + ' ' + Kit.round1(ground + ly * .55 + py)
            + ' ' + Kit.round1(cx + lx) + ' ' + Kit.round1(ground + ly)
            + 'Q' + Kit.round1(cx + lx * .55 - px) + ' ' + Kit.round1(ground + ly * .55 - py)
            + ' ' + Kit.round1(cx) + ' ' + Kit.round1(ground) + 'Z'
    }
    out.push({ d: lotus, color: '#fff2bd', width: 1.7, fill: '#f5b841', fillOpacity: .38, opacity: fade })
    var beamFade = fade * (1 - Rig.smooth(.44, .92, u))
    if (beamFade > .02) {
        var h1 = 156 + 134 * burst, h2 = 132 + 116 * burst
        var w1 = 22 * (1 - .42 * u), w2 = 16 * (1 - .42 * u)
        var lx0 = cx - 126, rx0 = cx + 126
        var bFill = 'M' + Kit.round1(lx0 - w1) + ' ' + Kit.round1(ground)
            + 'Q' + Kit.round1(lx0 - w1 * .55) + ' ' + Kit.round1(ground - h1 * .55) + ' ' + Kit.round1(lx0) + ' ' + Kit.round1(Math.max(24, ground - h1))
            + 'Q' + Kit.round1(lx0 + w1 * .55) + ' ' + Kit.round1(ground - h1 * .55) + ' ' + Kit.round1(lx0 + w1) + ' ' + Kit.round1(ground) + 'Z'
            + 'M' + Kit.round1(rx0 - w2) + ' ' + Kit.round1(ground)
            + 'Q' + Kit.round1(rx0 - w2 * .55) + ' ' + Kit.round1(ground - h2 * .55) + ' ' + Kit.round1(rx0) + ' ' + Kit.round1(Math.max(42, ground - h2))
            + 'Q' + Kit.round1(rx0 + w2 * .55) + ' ' + Kit.round1(ground - h2 * .55) + ' ' + Kit.round1(rx0 + w2) + ' ' + Kit.round1(ground) + 'Z'
        var bCore = 'M' + Kit.round1(lx0) + ' ' + Kit.round1(ground) + 'L' + Kit.round1(lx0) + ' ' + Kit.round1(Math.max(32, ground - h1 * .90))
            + 'M' + Kit.round1(rx0) + ' ' + Kit.round1(ground) + 'L' + Kit.round1(rx0) + ' ' + Kit.round1(Math.max(50, ground - h2 * .88))
        out.push({ d: bFill, color: '#f5b841', width: 2.0, fill: '#ffd86b', fillOpacity: .48, opacity: beamFade })
        out.push({ d: bCore, color: '#fffbe6', width: 3.6 - 1.6 * u, opacity: beamFade * .94 })
    }
    var haloY = ground - 318
    var hr = 32 + 34 * burst
    Kit.pushRing(out, cx, haloY, hr, hr * .30, '#ffd86b', '#ffffff', 3.6 - 1.2 * u, fade * .88)
    Kit.pushStarburst(out, cx, haloY, 24 + 28 * burst, 8 + 6 * burst, 8, u * 1.3, '#ffe48a', 2.4, fade * .94, 'rgba(255,224,120,0.34)')
    Kit.pushStarburst(out, cx - 126, ground - 10, 20 + 24 * (1 - u * .4), 6.5, 6, u * 1.6, '#fff8db', 2.2, beamFade, '#ffd86b')
    if (!state.signatureBloomDone) {
        state.signatureBloomDone = true
        state.signatureDustDone = true
        state.spawnDust(cx, Anatomy.normalScene.groundY, time)
        state.spawnBurst(cx - 122, ground - 14, time, zenBloom)
        state.spawnBurst(cx, haloY, time, zenBloom)
    }
}

var skill = {
    name: '韦陀献杵',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 28,  46], angles: [  72] },
        { t: .15,  shiftX:  18, tilt:  .09, liftY:  0, squash:  .11, gaze: -.25, left: [-38,  34], right: [ 26,  28], angles: [  44], ease: 'easeIn' },
        { t: .34,  shiftX:  -6, tilt: -.05, liftY: 54, squash: -.07, gaze: -.35, left: [-44,  18], right: [ 58,  -6], angles: [ 116], ease: 'snap' },
        { t: .42,  shiftX:  -8, tilt: -.06, liftY: 56, squash: -.05, gaze: -.35, left: [-46,  18], right: [ 60,  -8], angles: [ 122], ease: 'smooth' },
        { t: .52,  shiftX: -12, tilt: -.10, liftY:  0, squash:  .18, gaze: -.40, left: [-48,  22], right: [ 56,  12], angles: [ -62], ease: 'snap' },
        { t: .68,  shiftX: -10, tilt: -.07, liftY:  0, squash:  .10, gaze: -.30, left: [-46,  24], right: [ 52,  18], angles: [ -56], ease: 'smooth' },
        { t: .83,  shiftX:   2, tilt:  .02, liftY: 10, squash: -.02, gaze:  .00, left: [-38,  26], right: [ 44,  18], angles: [  26], ease: 'smooth' },
        { t: .93,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-32,  40], right: [ 34,  38], angles: [  60], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 28,  46], angles: [  72], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .74 && p < .93 },
    onStep: function(ctx) {
        drawWeituo(ctx.state, ctx.plan, ctx.cx, ctx.time, ctx.kit)
        if (ctx.plan.weight >= .97 && ctx.plan.phase >= .505 && !ctx.state.contactMark) {
            ctx.state.contactMark = { x: ctx.cx - 122, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
