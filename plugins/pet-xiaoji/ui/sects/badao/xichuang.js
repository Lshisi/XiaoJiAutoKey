.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "thunder.js" as Thunder

// 霸刀招牌三：西楚悲歌（双刀交错震地，周身破土升起 8 道高耸绛紫雷光刀墙与雷霆禁域环）。
var skill = {
    name: '西楚悲歌',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 124,  128] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY: 16, squash: -.05, gaze:  .00, left: [-38, -22], right: [ 38, -22], angles: [-118,  -62], ease: 'easeIn' },
        { t: .32,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .20, gaze:  .00, left: [-36,  14], right: [ 36,  14], angles: [ 134,   46], ease: 'snap' },
        { t: .68,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .10, gaze:  .00, left: [-40,  10], right: [ 40,  10], angles: [ 142,   38], ease: 'smooth' },
        { t: .86,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-34,  30], right: [ 30,  30], angles: [ 132,   56], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 124,  128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .46 && p < .84 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .31 && p < .42) {
            var d = Math.pow(1 - (p - .31) / .11, 1.4)
            ctx.kin.shiftX += Math.sin((p - .31) * 300) * 6.5 * d
        }
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .28 || p > .95) return
        var u = Kit.clamp((p - .28) / .52, 0, 1)
        var rise = Rig.smooth(.28, .44, p)
        var fade = Rig.smooth(.28, .35, p) * (1 - Rig.smooth(.78, .95, p))
        if (fade <= .02) return
        // 脚下西楚刀墙禁域环（4 槽）
        Kit.pushRing(out, cx, ground, 132 * rise + 24, (132 * rise + 24) * .20, '#9b6bff', '#efe6ff', 4.8, fade * .92, 'rgba(155,107,255,0.16)')
        Kit.pushRing(out, cx, ground, 92 * rise + 16, (92 * rise + 16) * .18, '#d6b3ff', '', 2.4, fade * .82)
        // 外圈 8 道垂直紫电刀气墙柱（合批 2 槽，立于躯干外侧不遮脸）
        var wallOut = '', wallCore = ''
        for (var i = 0; i < 8; ++i) {
            var th = (i / 8) * Math.PI * 2 + .32
            var wx = cx + Math.cos(th) * 134
            var wy = ground + Math.sin(th) * 24
            var h = (92 + (i % 2) * 36) * rise
            if (h <= 4) continue
            wallOut += 'M' + Kit.round1(wx - 5) + ' ' + Kit.round1(wy)
                     + 'L' + Kit.round1(wx) + ' ' + Kit.round1(wy - h)
                     + 'L' + Kit.round1(wx + 5) + ' ' + Kit.round1(wy) + 'Z'
            wallCore += 'M' + Kit.round1(wx) + ' ' + Kit.round1(wy - 4) + 'L' + Kit.round1(wx) + ' ' + Kit.round1(wy - h + 6)
        }
        out.push({ d: wallOut, color: '#4a2b82', width: 1.8, fill: '#9b6bff', fillOpacity: .66, opacity: fade * .90 })
        out.push({ d: wallCore, color: '#ffffff', width: 2.2, opacity: fade * .94 })
        if (!ctx.state.signatureDustDone && p >= .32) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(cx, ground - 40, ctx.time, Thunder.thunderBloom)
        }
    }
}
