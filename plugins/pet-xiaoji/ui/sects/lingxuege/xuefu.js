.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "crimson.js" as Crimson

// 凌雪阁招牌三：血覆黄泉（轻功凌空高举双刃 -> 瞬闪下劈裂出巨型绯红月牙十字斩与漫天寒梅刃瓣）。
var skill = {
    name: '血覆黄泉',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 130,   46] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .16, gaze:  .00, left: [-38,  18], right: [ 38,  18], angles: [ 156,   24], ease: 'easeIn' },
        { t: .38,  shiftX:   0, tilt: -.04, liftY: 44, squash: -.08, gaze:  .00, left: [-40, -24], right: [ 40, -24], angles: [-146,  -34], ease: 'snap' },
        { t: .54,  shiftX:   0, tilt:  .04, liftY:  0, squash:  .20, gaze:  .00, left: [-42,  14], right: [ 42,  14], angles: [ 162,   18], ease: 'snap' },
        { t: .78,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .08, gaze:  .00, left: [-38,  20], right: [ 38,  20], angles: [ 154,   26], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 130,   46], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .58 && p < .86 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .53 && p < .64) {
            var d = Math.pow(1 - (p - .53) / .11, 1.4)
            ctx.kin.shiftX += Math.sin((p - .53) * 300) * 7.0 * d
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .46 || p > .95) return
        var u = Kit.clamp((p - .46) / .49, 0, 1)
        var reach = Rig.smooth(0, .24, u)
        var fade = Rig.smooth(.46, .52, p) * (1 - Rig.smooth(.74, .95, p))
        if (fade <= .02) return
        var cy = ctx.feetY - 108
        // 绯红月牙双弧 + 交叉斩芒 + 脚下黄泉血印（共 12 槽）
        var d = 122 * reach
        Kit.pushBeam(out, cx - d, cy - d * .58, cx + d, cy + d * .58, '#d63e4a', '#ffeef0', 11 * (1 - u * .25), fade * .95)
        Kit.pushBeam(out, cx - d, cy + d * .58, cx + d, cy - d * .58, '#a61c28', '#ffd6da', 10 * (1 - u * .25), fade * .92)
        Kit.pushSpiralArc(out, cx, cy, 134, 48, .2 + u * 2.0, 2.8 + u * 2.0, '#d63e4a', '#ffd6da', 5.6, fade * .86)
        Kit.pushSpiralArc(out, cx, cy, 134, 48, Math.PI + .2 + u * 2.0, Math.PI + 2.8 + u * 2.0, '#d63e4a', '#ffd6da', 5.6, fade * .86)
        Kit.pushRing(out, cx, ground, 52 + 86 * reach, (52 + 86 * reach) * .20, '#d63e4a', '#ffd6da', 4.6, fade * .90, 'rgba(214,62,74,0.18)')
        if (!ctx.state.signatureDustDone && p >= .53) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(cx, cy, ctx.time, Crimson.crimsonBloom)
            ctx.state.contactMark = { x: cx, y: ground, time: ctx.time }
        }
    }
}
