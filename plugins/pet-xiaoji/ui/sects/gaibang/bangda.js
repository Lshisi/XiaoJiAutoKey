.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "bamboo.js" as Bamboo

// 丐帮招牌二：棒打狗头（左撤蓄势 -> 轻功腾空高举打狗棒 -> 凌空垂直重砸落点，炸开翠金双层震地环与飞旋竹叶气刃）。
var skill = {
    name: '棒打狗头',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-120] },
        { t: .16,  shiftX: -28, tilt: -.09, liftY:  0, squash:  .16, gaze:  .32, left: [-42,  20], right: [ 24,  18], angles: [ -22], ease: 'easeIn' },
        { t: .34,  shiftX:  -6, tilt: -.06, liftY: 44, squash: -.08, gaze:  .28, left: [-46,  -8], right: [ 18, -36], angles: [-112], ease: 'snap' },
        { t: .46,  shiftX:   6, tilt:  .04, liftY: 28, squash: -.04, gaze:  .38, left: [-48,  10], right: [ 26, -18], angles: [ -12], ease: 'easeIn' },
        { t: .56,  shiftX:  10, tilt:  .10, liftY:  0, squash:  .20, gaze:  .32, left: [-48,  20], right: [ 16,  -6], angles: [  80], ease: 'snap' },
        { t: .76,  shiftX:   8, tilt:  .06, liftY:  0, squash:  .10, gaze:  .20, left: [-44,  24], right: [ 18,  -2], angles: [  78], ease: 'smooth' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .04, left: [-34,  34], right: [ 24,  28], angles: [ -32], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-120], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .58 && p < .84 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        ctx.plan.propBoost = [1 + .08 * Math.sin(Math.PI * Kit.clamp((p - .34) / .24, 0, 1))]
        if (p >= .56 && p < .67) {
            var decay = Math.pow(1 - (p - .56) / .11, 1.4)
            ctx.kin.shiftX += Math.sin((p - .56) * 280) * 7.5 * decay
            ctx.kin.squash += .05 * decay * Math.abs(Math.sin((p - .56) * 180))
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, ground = Anatomy.normalScene.groundY - 6
        var prop = ctx.props[0]
        var hx = (prop && prop.tip) ? Kit.clamp(prop.tip.x, 120, 380) : (ctx.cx + 76)
        // 凌空下砸青竹气柱（2 槽）
        if (p >= .44 && p < .64) {
            var su = (p - .44) / .20
            var sop = Math.sin(Math.PI * su)
            Kit.pushBeam(out, hx, 130, hx, ground, '#6fa83b', '#e9ffaa', 12 * sop, sop * .82)
        }
        // 落点翠金震地环 + 6 片飞旋竹叶气刃（共 7 槽）
        if (p >= .55 && p < .94) {
            var u = (p - .55) / .39
            var burst = 1 - Math.pow(1 - u, 2.6)
            var fade = Rig.smooth(.55, .60, p) * (1 - Rig.smooth(.78, .94, p))
            var r1 = 36 + 106 * burst, r2 = 20 + 62 * burst
            Kit.pushRing(out, hx, ground, r1, r1 * .20, '#6fa83b', '#e9ffaa', 4.6 - 1.6 * u, fade * .92, 'rgba(111,168,59,0.18)')
            Kit.pushRing(out, hx, ground, r2, r2 * .18, '#ffd978', '#ffffff', 2.8, fade * .86)
            var dLeaf = ''
            for (var i = 0; i < 6; ++i) {
                var a = (i / 6) * Math.PI * 2 + u * 2.4
                var lx = hx + Math.cos(a) * (44 + 68 * burst)
                var ly = ground - 16 - 48 * Math.sin(Math.PI * Math.min(1, u * 1.2)) + Math.sin(a) * 14
                dLeaf += 'M' + Kit.round1(lx - 7) + ' ' + Kit.round1(ly)
                       + 'L' + Kit.round1(lx) + ' ' + Kit.round1(ly - 4)
                       + 'L' + Kit.round1(lx + 7) + ' ' + Kit.round1(ly)
                       + 'L' + Kit.round1(lx) + ' ' + Kit.round1(ly + 4) + 'Z'
            }
            out.push({ d: dLeaf, color: '#33591a', width: 1.4, fill: '#9fe053', fillOpacity: .86, opacity: fade * .92 })
            if (!ctx.state.signatureDustDone && p >= .56) {
                ctx.state.signatureDustDone = true
                ctx.state.signatureBloomDone = true
                ctx.state.glintAt = ctx.time
                ctx.state.spawnDust(hx, Anatomy.normalScene.groundY, ctx.time)
                ctx.state.spawnBurst(hx, ground - 18, ctx.time, Bamboo.bambooBloom)
                ctx.state.contactMark = { x: hx, y: ground, time: ctx.time }
            }
        }
    }
}
