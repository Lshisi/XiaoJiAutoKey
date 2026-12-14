.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "frost.js" as Frost

// 刀宗招牌二：沧浪三叠（左撤沉步连出三记沧浪横刀弧斩，三道层叠靛蓝霜浪刀气逐浪破空）。
var skill = {
    name: '沧浪三叠',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-128] },
        { t: .16,  shiftX: -40, tilt: -.08, liftY:  0, squash:  .15, gaze:  .42, left: [-42,  20], right: [ 20,  18], angles: [  16], ease: 'easeIn' },
        { t: .34,  shiftX: -24, tilt:  .08, liftY:  6, squash: -.03, gaze:  .52, left: [-46,  14], right: [ 26,  -8], angles: [ -36], ease: 'snap' },
        { t: .52,  shiftX: -32, tilt: -.04, liftY: 14, squash: -.04, gaze:  .48, left: [-46,   8], right: [ 24,  14], angles: [  24], ease: 'snap' },
        { t: .70,  shiftX: -18, tilt:  .12, liftY:  0, squash:  .16, gaze:  .56, left: [-48,  16], right: [ 26,   2], angles: [ -12], ease: 'snap' },
        { t: .86,  shiftX:  -6, tilt:  .02, liftY:  0, squash:  .06, gaze:  .18, left: [-38,  26], right: [ 24,  18], angles: [  14], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .68 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        var hits = [
            { at: .26, y: ctx.feetY - 146, c: '#4a85e8', s: -1 },
            { at: .44, y: ctx.feetY - 102, c: '#66a8ff', s:  1 },
            { at: .62, y: ctx.feetY - 62,  c: '#8ad0ff', s: -1 }
        ]
        // 3 道层叠沧浪弧形刀芒（每道 2 槽，共 6 槽）+ 脚下沧浪双环（3 槽）
        for (var i = 0; i < hits.length; ++i) {
            var h = hits[i]
            if (p < h.at || p > h.at + .36) continue
            var u = (p - h.at) / .36
            var op = Rig.smooth(0, .14, u) * (1 - Rig.smooth(.54, 1, u))
            var x0 = cx + 64 + u * 54
            var x1 = Math.min(436, x0 + 96)
            var midX = (x0 + x1) * .5, bend = h.s * 24
            var d = 'M' + Kit.round1(x0) + ' ' + Kit.round1(h.y - bend)
                  + 'Q' + Kit.round1(midX + 18) + ' ' + Kit.round1(h.y)
                  + ' ' + Kit.round1(x1) + ' ' + Kit.round1(h.y + bend)
            out.push({ d: d, color: h.c, width: 10.0 * (1 - u * .3), opacity: op * .88 })
            out.push({ d: d, color: '#ffffff', width: 3.4 * (1 - u * .3), opacity: op * .95 })
        }
        if (p >= .24 && p < .92) {
            var env = Rig.smooth(.24, .34, p) * (1 - Rig.smooth(.76, .92, p))
            Kit.pushRing(out, cx + 28, ground, 58 + 56 * env, (58 + 56 * env) * .20, '#4a85e8', '#e3f1ff', 4.0, env * .86, 'rgba(74,133,232,0.14)')
        }
        if (!ctx.state.signatureBloomDone && p >= .62) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(cx + 120, ctx.feetY - 96, ctx.time, Frost.frostBloom)
        }
    }
}
