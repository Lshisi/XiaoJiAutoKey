.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "silk.js" as Silk

// 无相楼招牌三：百戏落幕（左右两道粉紫霓裳戏幕缓缓拉开，桃花星芒自台顶垂落，角色踏聚光灯圈优雅谢幕）。
var skill = {
    name: '百戏落幕',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-42,  14], right: [ 28,   2], angles: [   8], ease: 'easeIn' },
        { t: .38,  shiftX:   0, tilt:  .06, liftY: 28, squash: -.06, gaze:  .22, left: [-50, -14], right: [ 30, -14], angles: [ -12], ease: 'snap' },
        { t: .66,  shiftX:   0, tilt: -.06, liftY: 16, squash: -.02, gaze: -.20, left: [-48,  -8], right: [ 28,  -6], angles: [  12], ease: 'smooth' },
        { t: .82,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-40,  18], right: [ 26,  10], angles: [   0], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .22 && p < .88 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .14 || p > .95) return
        var open = Rig.smooth(.14, .34, p)
        var fade = Rig.smooth(.14, .24, p) * (1 - Rig.smooth(.78, .95, p))
        if (fade <= .02) return
        // 左右拉开的双层戏台霓幕弧（共 4 槽）
        var topY = 56, spread = 96 + 52 * open
        for (var s = -1; s <= 1; s += 2) {
            var c1 = 'M' + Kit.round1(cx + s * 16) + ' ' + topY
                   + 'Q' + Kit.round1(cx + s * spread * .92) + ' ' + 150
                   + ' ' + Kit.round1(cx + s * spread) + ' ' + ground
            out.push({ d: c1, color: '#c474e8', width: 5.4, opacity: fade * .86 })
            out.push({ d: c1, color: '#fce8ff', width: 2.0, opacity: fade * .92 })
        }
        // 台顶垂星 + 脚下聚光戏台双环（共 7 槽）
        Kit.pushStarburst(out, cx, 78, 16 * open, 6 * open, 6, p * 3, '#ffe8b8', 2.2, fade * .94)
        Kit.pushStarburst(out, cx - 104, 154, 12 * open, 5 * open, 4, -p * 4, '#ff99c2', 1.8, fade * .90)
        Kit.pushStarburst(out, cx + 104, 154, 12 * open, 5 * open, 4, p * 4, '#ff99c2', 1.8, fade * .90)
        Kit.pushRing(out, cx, ground, 66 + 66 * open, (66 + 66 * open) * .20, '#c474e8', '#fce8ff', 4.4, fade * .92, 'rgba(196,116,232,0.18)')
        Kit.pushRing(out, cx, ground, 40 + 38 * open, (40 + 38 * open) * .18, '#ff99c2', '', 2.2, fade * .84)
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, ctx.feetY - 120, ctx.time, Silk.silkBloom)
        }
    }
}
