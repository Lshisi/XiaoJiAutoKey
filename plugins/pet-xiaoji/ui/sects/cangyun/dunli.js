.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "iron.js" as Iron

// 苍云招牌二：盾立玄甲（左手擎铁狮盾扎步顿立，右手横刀戒备，周身撑开赤铁玄甲六角壁垒罩与反伤震波环）。
var skill = {
    name: '盾立玄甲',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -14,  128] },
        { t: .18,  shiftX:  -6, tilt: -.04, liftY:  0, squash:  .16, gaze: -.20, left: [-46,  14], right: [ 34,  16], angles: [  -4,  -22], ease: 'snap' },
        { t: .52,  shiftX:  -8, tilt: -.06, liftY:  0, squash:  .18, gaze: -.24, left: [-50,   8], right: [ 36,  12], angles: [   0,  -28], ease: 'smooth' },
        { t: .78,  shiftX:  -4, tilt: -.02, liftY:  0, squash:  .12, gaze: -.12, left: [-46,  14], right: [ 34,  16], angles: [  -4,  -18], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -14,  128], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .46 && p < .82 },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .94) return
        var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.78, .94, p))
        if (env <= .02) return
        var cy = ctx.feetY - 104
        // 六角玄甲护盾穹顶（2 槽）
        var r = 104 + env * 18
        var hex = ''
        for (var i = 0; i < 6; ++i) {
            var a = -Math.PI * .5 + i * Math.PI / 3
            hex += (i === 0 ? 'M' : 'L') + Kit.round1(cx + Math.cos(a) * r) + ' ' + Kit.round1(cy + Math.sin(a) * r * .92)
        }
        hex += 'Z'
        out.push({ d: hex, color: '#d9534f', width: 4.0, fill: '#7a201d', fillOpacity: .14, opacity: env * .90 })
        out.push({ d: hex, color: '#ffd6c2', width: 1.6, opacity: env * .86 })
        // 两次反伤震波脉动环 + 脚下玄铁阵环（6 槽）
        var pulse = (p * 3.2) % 1
        var pr = 70 + pulse * 86
        Kit.pushRing(out, cx, cy, pr, pr * .92, '#d9534f', '#ffd6c2', 3.4 * (1 - pulse * .5), env * (1 - pulse) * .88)
        Kit.pushRing(out, cx, ground, 66 + 60 * env, (66 + 60 * env) * .20, '#d9534f', '#ffd6c2', 4.4, env * .90, 'rgba(217,83,79,0.16)')
        if (!ctx.state.signatureDustDone && p >= .24) {
            ctx.state.signatureDustDone = true
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
            ctx.state.spawnBurst(cx - 56, cy, ctx.time, Iron.ironBloom)
        }
    }
}
