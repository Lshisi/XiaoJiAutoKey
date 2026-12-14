.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "herb.js" as Herb

// 北天药宗招牌三：绿野蔓生（轻顿催灵，脚下青蔓破土环结成绿野藤穹，六片银杏灵叶舒展护体）。
var skill = {
    name: '绿野蔓生',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .16, gaze:  .00, left: [-42,  18], right: [ 28,  10], angles: [   6], ease: 'easeIn' },
        { t: .36,  shiftX:   0, tilt:  .00, liftY: 16, squash: -.05, gaze:  .00, left: [-48, -14], right: [ 30, -14], angles: [  -6], ease: 'snap' },
        { t: .68,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .10, gaze:  .00, left: [-44,   8], right: [ 28,   4], angles: [   2], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .34 && p < .84 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .20 || p > .95) return
        var rise = Rig.smooth(.20, .40, p)
        var fade = Rig.smooth(.20, .30, p) * (1 - Rig.smooth(.78, .95, p))
        if (fade <= .02) return
        // 绿野藤蔓穹顶弧 + 6 片升腾碧叶 + 脚下草木双环（共 9 槽）
        var r = 124 * rise + 20
        var dome = 'M' + Kit.round1(cx - r) + ' ' + Kit.round1(ground)
                 + 'C' + Kit.round1(cx - r) + ' ' + Kit.round1(ground - 246 * rise)
                 + ' ' + Kit.round1(cx + r) + ' ' + Kit.round1(ground - 246 * rise)
                 + ' ' + Kit.round1(cx + r) + ' ' + Kit.round1(ground)
        out.push({ d: dome, color: '#248f70', width: 5.0, opacity: fade * .86 })
        out.push({ d: dome, color: '#dcfff0', width: 2.0, opacity: fade * .92 })
        var leaves = ''
        for (var i = 0; i < 6; ++i) {
            var a = (i / 6) * Math.PI * 2 + p * 1.4
            var lx = cx + Math.cos(a) * (104 + 28 * rise)
            var ly = ground - 26 - 84 * rise * (.4 + .6 * Math.abs(Math.cos(a))) + Math.sin(a) * 18
            leaves += 'M' + Kit.round1(lx) + ' ' + Kit.round1(ly - 10)
                    + 'L' + Kit.round1(lx + 7) + ' ' + Kit.round1(ly)
                    + 'L' + Kit.round1(lx) + ' ' + Kit.round1(ly + 10)
                    + 'L' + Kit.round1(lx - 7) + ' ' + Kit.round1(ly) + 'Z'
        }
        out.push({ d: leaves, color: '#18634d', width: 1.5, fill: '#7ee6be', fillOpacity: .84, opacity: fade * .92 })
        Kit.pushRing(out, cx, ground, 64 + 72 * rise, (64 + 72 * rise) * .20, '#3cb896', '#dcfff0', 4.4, fade * .92, 'rgba(60,184,150,0.18)')
        if (!ctx.state.signatureDustDone && p >= .32) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(cx, ground - 40, ctx.time, Herb.herbBloom)
        }
    }
}
