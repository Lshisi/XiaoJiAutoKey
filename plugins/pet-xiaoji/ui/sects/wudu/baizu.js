.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "spirit.js" as Spirit

// 五毒招牌三：百足枯残（踏地疾点虫笛，脚下炸开三层碧紫毒莲蛊阵 + 外圈 8 道升腾毒晶花刃）。

function drawBaizu(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .34 || p > .96) return
    var u = Kit.clamp((p - .34) / .56, 0, 1)
    var burst = 1 - Math.pow(1 - u, 2.8)
    var fade = Rig.smooth(.34, .40, p) * (1 - Rig.smooth(.78, .96, p))
    if (fade <= .02) return
    // 脚下三层碧紫毒阵光环（4 槽）
    var rOut = 48 + 126 * burst, rIn = 28 + 80 * burst
    Kit.pushRing(out, cx, ground, rOut, rOut * .20, '#8a5de0', '#e3c9ff', 5.2 - 2.0 * u, fade * .92, 'rgba(58,208,196,0.18)')
    Kit.pushRing(out, cx, ground, rIn, rIn * .18, '#3ad0c4', '#ffffff', 3.0 - 1.0 * u, fade * .86)
    // 外圈 8 道毒晶花刺破土而起（合批 2 槽，起于躯干外缘不遮主体）
    var pOuter = '', pCore = ''
    for (var i = 0; i < 8; ++i) {
        var th = (i / 8) * Math.PI * 2 + .24
        var px = cx + Math.cos(th) * (96 + 56 * burst)
        var py = ground - 4 + Math.sin(th) * 20
        var h = (44 + (i % 2) * 24) * Math.sin(Math.PI * Math.min(1, u * 1.15))
        if (h <= 3) continue
        var w = 5.4 + (i % 2) * 1.8
        var topY = py - h - 14 * u
        pOuter += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY)
                + 'L' + Kit.round1(px + w) + ' ' + Kit.round1(py - h * .38)
                + 'L' + Kit.round1(px) + ' ' + Kit.round1(py)
                + 'L' + Kit.round1(px - w) + ' ' + Kit.round1(py - h * .38) + 'Z'
        pCore += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY + 4) + 'L' + Kit.round1(px) + ' ' + Kit.round1(py - 4)
    }
    out.push({ d: pOuter, color: '#4c2185', width: 1.6, fill: '#3ad0c4', fillOpacity: .78, opacity: fade * .92 })
    out.push({ d: pCore, color: '#f2e8ff', width: 2.0, opacity: fade * .95 })
    if (!state.signatureBloomDone && p >= .38) {
        state.signatureBloomDone = true
        state.signatureDustDone = true
        state.glintAt = time
        state.spawnDust(cx, Anatomy.normalScene.groundY, time)
        state.spawnBurst(cx, ground - 48, time, Spirit.spiritBloom)
        state.contactMark = { x: cx, y: ground, time: time }
    }
}

var skill = {
    name: '百足枯残',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-114] },
        { t: .18,  shiftX:  10, tilt:  .07, liftY:  0, squash:  .14, gaze: -.25, left: [-38, -22], right: [ 44,  10], angles: [-136], ease: 'easeIn' },
        { t: .28,  shiftX:  12, tilt:  .08, liftY: 16, squash: -.05, gaze: -.30, left: [-40, -28], right: [ 48,  -8], angles: [-130], ease: 'smooth' },
        { t: .37,  shiftX: -12, tilt: -.09, liftY:  0, squash:  .17, gaze: -.35, left: [-42,  26], right: [ 52,  14], angles: [ 142], ease: 'snap' },
        { t: .62,  shiftX: -10, tilt: -.07, liftY:  0, squash:  .11, gaze: -.25, left: [-42,  26], right: [ 48,  18], angles: [ 144], ease: 'smooth' },
        { t: .84,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-32,  32], right: [ 34,  34], angles: [-156], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-114], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .52 && p < .84 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .37 && p < .47) {
            var decay = Math.pow(1 - (p - .37) / .10, 1.3)
            ctx.kin.shiftX += Math.sin((p - .37) * 300) * 6.5 * decay
            ctx.kin.squash += .04 * decay * Math.abs(Math.sin((p - .37) * 180))
        }
    },
    onStep: function(ctx) {
        drawBaizu(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
