.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "tide.js" as Tide

// 蓬莱招牌三：逐波灵游（撑伞轻跃俯身点浪，脚下激起蔚蓝海泉涌柱与三层潮汐飞浪月牙）。
var skill = {
    name: '逐波灵游',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38] },
        { t: .18,  shiftX: -14, tilt: -.06, liftY:  0, squash:  .14, gaze:  .22, left: [-42,  16], right: [ 26,   8], angles: [  16], ease: 'easeIn' },
        { t: .36,  shiftX:   6, tilt:  .05, liftY: 40, squash: -.07, gaze:  .32, left: [-48, -12], right: [ 24, -18], angles: [  -8], ease: 'snap' },
        { t: .56,  shiftX:   4, tilt:  .06, liftY:  0, squash:  .18, gaze:  .26, left: [-46,  14], right: [ 28,   4], angles: [  24], ease: 'snap' },
        { t: .78,  shiftX:   2, tilt:  .02, liftY:  0, squash:  .08, gaze:  .12, left: [-40,  22], right: [ 26,  12], angles: [  12], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -38], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .54 && p < .86 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .50 || p > .96) return
        var u = Kit.clamp((p - .50) / .46, 0, 1)
        var burst = 1 - Math.pow(1 - u, 2.5)
        var fade = Rig.smooth(.50, .56, p) * (1 - Rig.smooth(.78, .96, p))
        if (fade <= .02) return
        // 双层海潮扩散环 + 外圈涌浪水花月牙（共 9 槽）
        var r1 = 44 + 124 * burst, r2 = 24 + 78 * burst
        Kit.pushRing(out, cx, ground, r1, r1 * .20, '#4ea8de', '#e0f6ff', 5.0 - 2.0 * u, fade * .92, 'rgba(78,168,222,0.18)')
        Kit.pushRing(out, cx, ground, r2, r2 * .18, '#8cd8ff', '#ffffff', 3.0, fade * .86)
        var waveOut = '', waveCore = ''
        for (var i = 0; i < 6; ++i) {
            var a = (i / 6) * Math.PI * 2 + .26
            var wx = cx + Math.cos(a) * (92 + 52 * burst)
            var wy = ground - 4 + Math.sin(a) * 18
            var h = (48 + (i % 2) * 24) * Math.sin(Math.PI * Math.min(1, u * 1.15))
            if (h <= 3) continue
            waveOut += 'M' + Kit.round1(wx - 7) + ' ' + Kit.round1(wy)
                     + 'Q' + Kit.round1(wx + (wx >= cx ? 12 : -12)) + ' ' + Kit.round1(wy - h * .6) + ' ' + Kit.round1(wx) + ' ' + Kit.round1(wy - h)
                     + 'Q' + Kit.round1(wx) + ' ' + Kit.round1(wy - h * .35) + ' ' + Kit.round1(wx + 7) + ' ' + Kit.round1(wy) + 'Z'
            waveCore += 'M' + Kit.round1(wx) + ' ' + Kit.round1(wy - 4) + 'L' + Kit.round1(wx) + ' ' + Kit.round1(wy - h + 6)
        }
        out.push({ d: waveOut, color: '#1d5680', width: 1.6, fill: '#6cc8f5', fillOpacity: .70, opacity: fade * .90 })
        out.push({ d: waveCore, color: '#ffffff', width: 2.0, opacity: fade * .92 })
        if (!ctx.state.signatureDustDone && p >= .55) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(cx, ground - 26, ctx.time, Tide.tideBloom)
            ctx.state.contactMark = { x: cx, y: ground, time: ctx.time }
        }
    }
}
