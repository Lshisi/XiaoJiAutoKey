.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "bolts.js" as Bolts

// 唐门招牌三：千机变（抬手展开左右双浮空机关炮台 -> 轻功跃空与双炮台三角合击轰入地面天罗阵 -> 炮台收束落地）。
var skill = {
    name: '千机变',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-130] },
        { t: .15,  shiftX: -16, tilt: -.04, liftY:  0, squash:  .14, gaze:  .20, left: [-46,   2], right: [ 28,   8], angles: [ -12], ease: 'easeIn' },
        { t: .28,  shiftX: -34, tilt:  .06, liftY: 32, squash: -.06, gaze:  .36, left: [-52, -16], right: [ 28,   8], angles: [  48], ease: 'snap' },
        { t: .46,  shiftX: -38, tilt:  .04, liftY: 40, squash: -.02, gaze:  .42, left: [-50, -10], right: [ 26,  10], angles: [  54], ease: 'smooth' },
        { t: .64,  shiftX: -34, tilt:  .06, liftY: 36, squash: -.02, gaze:  .38, left: [-52, -16], right: [ 28,   8], angles: [  50], ease: 'smooth' },
        { t: .78,  shiftX: -10, tilt:  .03, liftY:  0, squash:  .16, gaze:  .12, left: [-42,  18], right: [ 26,  18], angles: [  14], ease: 'snap' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .04, left: [-34,  34], right: [ 24,  34], angles: [ -48], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-130], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .72 && p < .92 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .30 && p < .74) {
            var w = (p - .30) / .44
            var bFrac = (w * 3) - Math.floor(w * 3)
            var kick = Math.sin(Math.PI * Kit.clamp(bFrac / .42, 0, 1))
            ctx.plan.ikHands[1] = [ctx.plan.ikHands[1][0] - kick * 7.5, ctx.plan.ikHands[1][1] - kick * 3.5]
            ctx.plan.angles = [ctx.plan.angles[0] - kick * 10]
        }
        ctx.plan.gazeAimY = (p >= .28 && p < .74) ? .34 : 0
        ctx.plan.gazeFocus = (p >= .28 && p < .74) ? .75 : 0
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, prop = ctx.props[0]
        var ltX = 72, ltY = 178, rtX = 392, rtY = 174
        var trapX = 356, trapY = Anatomy.normalScene.groundY - 12
        // 左右双机关炮台展开旋转（共 6 槽）
        if (p >= .16 && p < .86) {
            var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.74, .86, p))
            var r = 10 + env * 12
            Bolts.pushTurret(out, ltX, ltY, r, p * 7.5, env * .94)
            Bolts.pushTurret(out, rtX, rtY, r, -p * 7.5, env * .94)
        }
        // 3 连拍交叉齐射 + 地面天罗地网阵（最多 11 槽，总计 <= 17）
        if (p >= .30 && p < .78) {
            var bAll = (p - .30) / .48
            var bIdx = Math.min(2, Math.floor(bAll * 3))
            var bFrac = bAll * 3 - bIdx
            var fOp = 1 - Rig.smooth(.46, 1, bFrac)
            var reach = Rig.smooth(0, .28, bFrac)
            var hitX = trapX + (bIdx - 1) * 26, hitY = trapY - 4
            Kit.pushBeam(out, ltX + 10, ltY + 10, Kit.mix(ltX + 10, hitX, reach), Kit.mix(ltY + 10, hitY, reach),
                '#3d998c', '#e8fffb', 5.2, fOp * .92)
            Kit.pushBeam(out, rtX - 10, rtY + 10, Kit.mix(rtX - 10, hitX, reach), Kit.mix(rtY + 10, hitY, reach),
                '#ffd978', '#ffffff', 5.2, fOp * .92)
            if (prop && prop.tip) {
                var tx = prop.tip.x, ty = prop.tip.y
                Kit.pushBeam(out, tx, ty, Kit.mix(tx, hitX, reach), Kit.mix(ty, hitY, reach),
                    '#3d998c', '#c8fff5', 4.6, fOp * .88)
            }
            var ringR = 26 + bFrac * 44
            Kit.pushRing(out, hitX, trapY, ringR, ringR * .28, '#3d998c', '#c8fff5', 3.4, fOp * .88, 'rgba(61, 153, 140, 0.16)')
            Kit.pushStarburst(out, hitX, trapY - 8, 14 + bFrac * 18, 6 + bFrac * 6, 6, bFrac * 1.5, '#ffd978', 2.2, fOp * .86)
            if (!ctx.state.signatureBloomDone && p >= .46) {
                ctx.state.signatureBloomDone = true
                ctx.state.glintAt = ctx.time
                ctx.state.spawnBurst(trapX, trapY - 12, ctx.time, Bolts.boltBloom)
            }
        }
        if (!ctx.state.signatureDustDone && p >= .76) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
