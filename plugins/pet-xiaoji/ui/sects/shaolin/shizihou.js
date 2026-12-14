.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 少林招牌三：狮子吼（负杖空掌群控，深蹲聚气 -> 猛然推掌爆开三层炽金声波震环与十二道金刺）。

var zenBloom = {
    count: 10, phase: 0.12, rx: 14, ry: 9, speed: 44, speedAlt: 22, vyScale: 0.52, vyBias: -14,
    colors: ['#ffd86b', '#fff4cf', '#f5b841', '#ffe89a'], accent: '#fffdf2',
    life: 0.72, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6
}

function drawLionRoar(state, plan, left, right, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    var cx = Anatomy.normalScene.centerX, cy = ground - 148
    if (p < .30) {
        var g = Rig.smooth(.06, .26, p)
        if (g <= .02) return
        var gr = 128 - 64 * g
        Kit.pushRing(out, cx, ground, gr, gr * .20, '#f5b841', '#fff4cf', 4.0, g * .78)
        Kit.pushStarburst(out, left.x, left.y, 10 + 5 * g, 3.2, 4, p * 4, '#ffe694', 1.8, g * .90, '#ffffff')
        Kit.pushStarburst(out, right.x, right.y, 10 + 5 * g, 3.2, 4, -p * 4, '#ffe694', 1.8, g * .90, '#ffffff')
        return
    }
    var u = Kit.clamp((p - .30) / .64, 0, 1)
    var fade = 1 - Rig.smooth(.66, 1, u)
    if (fade <= .01) return
    var waves = [0, .14, .28]
    for (var wi = 0; wi < waves.length; ++wi) {
        var wu = Kit.clamp((u - waves[wi]) / .62, 0, 1)
        if (wu <= .01 || wu >= 1) continue
        var wFade = (1 - Rig.smooth(.45, 1, wu)) * fade
        var r = 88 + 114 * (1 - Math.pow(1 - wu, 2.3))
        var d = ''
        var segs = 32
        for (var s = 0; s <= segs; ++s) {
            var a = s * Math.PI * 2 / segs + wi * .4
            var jag = (s % 2 === 0 ? 1 : .93 - .03 * wi)
            var px = cx + Math.cos(a) * r * jag
            var py = cy + Math.sin(a) * r * .92 * jag
            d += (s === 0 ? 'M' : 'L') + Kit.round1(px) + ' ' + Kit.round1(py)
        }
        d += 'Z'
        out.push({ d: d, color: '#f5b841', width: 7.5 - 3.6 * wu, opacity: wFade * .64 })
        out.push({ d: d, color: '#fff8db', width: 2.6 - 1.0 * wu, opacity: wFade * .95 })
    }
    var spikeFade = fade * (1 - Rig.smooth(.45, .95, u))
    if (spikeFade > .02) {
        var spOuter = '', spCore = ''
        var r0 = 104 + 34 * u, r1 = 152 + 64 * (1 - Math.pow(1 - u, 2.2))
        for (var k = 0; k < 12; ++k) {
            var ka = k * Math.PI / 6 + .13
            var ca = Math.cos(ka), sa = Math.sin(ka)
            var len = (k % 2 === 0 ? 1 : .78)
            var sx0 = cx + ca * r0, sy0 = cy + sa * r0 * .92
            var sx1 = cx + ca * (r0 + (r1 - r0) * len), sy1 = cy + sa * (r0 + (r1 - r0) * len) * .92
            var nx = -sa * 5.8, ny = ca * 5.8
            spOuter += 'M' + Kit.round1(sx0 + nx) + ' ' + Kit.round1(sy0 + ny) + 'L' + Kit.round1(sx1) + ' ' + Kit.round1(sy1)
                + 'L' + Kit.round1(sx0 - nx) + ' ' + Kit.round1(sy0 - ny) + 'Z'
            spCore += 'M' + Kit.round1(sx0) + ' ' + Kit.round1(sy0) + 'L' + Kit.round1(sx1) + ' ' + Kit.round1(sy1)
        }
        out.push({ d: spOuter, color: '#d98916', width: 1.5, fill: '#ffd86b', fillOpacity: .76, opacity: spikeFade })
        out.push({ d: spCore, color: '#ffffff', width: 2.2, opacity: spikeFade * .94 })
    }
    var gBurst = 1 - Math.pow(1 - u, 2.5)
    Kit.pushRing(out, cx, ground, 52 + 128 * gBurst, (52 + 128 * gBurst) * .20, '#f5b841', '#fff4cf', 4.8 - 2.0 * u, fade * .86)
    Kit.pushRing(out, cx, ground, 30 + 82 * gBurst, (30 + 82 * gBurst) * .18, '#ffd86b', '', 2.4, fade * .76)
    if (!state.signatureBloomDone) {
        state.signatureBloomDone = true
        state.signatureDustDone = true
        state.spawnDust(cx, Anatomy.normalScene.groundY, time)
        state.spawnBurst(cx, cy, time, zenBloom)
    }
}

var skill = {
    name: '狮子吼',
    palms: true,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 28,  46] },
        { t: .18,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-20,  50], right: [  4,  34], ease: 'easeIn' },
        { t: .26,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .13, gaze:  .00, left: [-20,  50], right: [  4,  34], ease: 'smooth' },
        { t: .36,  shiftX: -5, tilt: -.03, liftY: 22, squash: -.07, gaze:  .00, left: [-54,  18], right: [ 62,  -2], ease: 'snap' },
        { t: .46,  shiftX:  5, tilt:  .03, liftY: 24, squash: -.05, gaze:  .00, left: [-56,  18], right: [ 64,  -4], ease: 'linear' },
        { t: .56,  shiftX: -4, tilt: -.02, liftY: 20, squash: -.04, gaze:  .00, left: [-54,  18], right: [ 62,  -2], ease: 'linear' },
        { t: .66,  shiftX:  3, tilt:  .02, liftY: 14, squash: -.02, gaze:  .00, left: [-52,  20], right: [ 58,   4], ease: 'linear' },
        { t: .78,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .00, left: [-46,  34], right: [ 52,  18], ease: 'snap' },
        { t: .90,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .05, gaze:  .00, left: [-38,  40], right: [ 38,  34], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 28,  46], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .74 && p < .93 },
    onStep: function(ctx) {
        var left = Kit.handPalmScene(ctx.pose, ctx.pose.hands.leftHand)
        var right = Kit.handPalmScene(ctx.pose, ctx.pose.hands.rightHand)
        drawLionRoar(ctx.state, ctx.plan, left, right, ctx.time)
    }
}
