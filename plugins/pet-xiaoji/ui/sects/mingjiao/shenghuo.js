.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "sunmoon.js" as SunMoon

// 明教招牌二：圣火明尊（双弯刀高举礼敬圣火，身后展开波斯烈日圣环与升腾火带，脚下金红炎阵绽放）。
var skill = {
    name: '圣火明尊',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 132,   48] },
        { t: .16,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-44,  18], right: [ 44,  18], angles: [ 156,   24], ease: 'easeIn' },
        { t: .34,  shiftX:   0, tilt: -.04, liftY: 22, squash: -.06, gaze:  .00, left: [-46, -24], right: [ 46, -24], angles: [-118,  -62], ease: 'snap' },
        { t: .66,  shiftX:   0, tilt:  .04, liftY: 26, squash: -.04, gaze:  .00, left: [-48, -22], right: [ 48, -22], angles: [-122,  -58], ease: 'smooth' },
        { t: .82,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-42,  22], right: [ 42,  22], angles: [ 158,   22], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 132,   48], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .32 && p < .78 },
    afterPlan: function(ctx) {
        ctx.plan.gazeAimY = (ctx.phase >= .24 && ctx.phase < .74) ? -.34 : 0
        ctx.plan.gazeFocus = (ctx.phase >= .24 && ctx.phase < .74) ? .70 : 0
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .18 || p > .94) return
        var env = Rig.smooth(.18, .32, p) * (1 - Rig.smooth(.76, .94, p))
        if (env <= .02) return
        var haloY = ctx.feetY - 122
        // 外圈太阳圣环与 8 道太阳耀斑（共 5 槽）
        Kit.pushRing(out, cx, haloY, 96 + env * 22, 96 + env * 22, '#f07b32', '#ffe7a0', 4.0, env * .88)
        Kit.pushStarburst(out, cx, haloY, 134 * env, 94 * env, 8, p * 2.2, '#ff9c3b', 2.4, env * .80)
        // 左右升腾烈焰丝带（4 槽）
        Kit.pushSpiralArc(out, cx, haloY + 26, 132, 34, p * 8.0, p * 8.0 + 3.2, '#f07b32', '#ffe7a0', 6.4, env * .88)
        Kit.pushSpiralArc(out, cx, haloY - 20, 114, 28, p * 8.0 + Math.PI, p * 8.0 + Math.PI + 3.0, '#ff5424', '#ffffff', 5.0, env * .84)
        // 脚下圣火法阵（3 槽）
        Kit.pushRing(out, cx, ground, 58 + env * 62, (58 + env * 62) * .20, '#f07b32', '#ffe7a0', 4.2, env * .88, 'rgba(240,123,50,0.16)')
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, haloY, ctx.time, SunMoon.sunMoonBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .80) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
