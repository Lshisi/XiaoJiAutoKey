.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "bolts.js" as Bolts

// 唐门招牌二：追命箭（左撤俯身稳架臂弩 -> 追命青金准星收缩锁定 -> 贯日金白狙击光束轰出与重后坐 -> 稳步回位收弩）。
var skill = {
    name: '追命箭',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-130] },
        { t: .18,  shiftX: -64, tilt: -.07, liftY:  0, squash:  .14, gaze:  .65, left: [-46,  24], right: [ 28,  14], angles: [  -5], ease: 'easeIn' },
        { t: .50,  shiftX: -64, tilt: -.09, liftY:  0, squash:  .17, gaze:  .75, left: [-48,  20], right: [ 30,  14], angles: [  -5], ease: 'smooth' },
        { t: .57,  shiftX: -80, tilt: -.18, liftY: 10, squash: -.06, gaze:  .68, left: [-54,  10], right: [ 12,   4], angles: [ -20], ease: 'snap' },
        { t: .72,  shiftX: -56, tilt: -.08, liftY:  0, squash:  .12, gaze:  .42, left: [-44,  22], right: [ 26,  14], angles: [  -6], ease: 'smooth' },
        { t: .88,  shiftX: -12, tilt: -.02, liftY:  0, squash:  .04, gaze:  .12, left: [-34,  34], right: [ 24,  34], angles: [ -52], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-130], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .68 && p < .88 },
    afterPlan: function(ctx) {
        var p = ctx.phase
        if (p >= .36 && p < .51) {
            var ch = (p - .36) / .15
            ctx.kin.shiftX += Math.sin(ch * Math.PI * 18) * 1.4
            ctx.plan.propBoost = [1 + .06 * ch]
        } else if (p >= .51 && p < .68) {
            ctx.plan.propBoost = [1.06]
        }
        ctx.plan.gazeAimY = (p >= .16 && p < .74) ? -.14 : 0
        ctx.plan.gazeFocus = (p >= .16 && p < .74) ? .85 : 0
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, prop = ctx.props[0]
        if (!prop || !prop.tip) return
        var tipX = prop.tip.x, tipY = prop.tip.y
        var lockX = 424, lockY = Math.max(96, tipY - 10)
        // 锁定充能阶段：激光瞄准线 + 收缩追命准星 + 弩口聚能环（共 10 槽）
        if (p >= .18 && p < .53) {
            var u = (p - .18) / .35
            var op = Rig.smooth(0, .18, u) * (1 - Rig.smooth(.88, 1, u))
            Kit.pushBeam(out, tipX + 4, tipY, lockX, lockY, '#3d998c', '#e8fffb', 2.2 + u * 1.4, op * .58)
            Bolts.pushReticle(out, lockX, lockY, 34 - u * 15, 20 - u * 9, u * 1.6, op * .94)
            Kit.pushSpiralArc(out, tipX + 6, tipY, 20 - u * 10, 20 - u * 10, u * 5.0, u * 5.0 + 3.2,
                '#ffd978', '#ffffff', 3.6, op * .88)
        }
        // 追命贯日轰出阶段：主金白贯通光束 + 双侧青旋流 + 3 道音爆环 + 靶点星爆（共 15 槽）
        if (p >= .51 && p < .84) {
            var f = (p - .51) / .33
            var fOp = 1 - Rig.smooth(.44, 1, f)
            var reach = Rig.smooth(0, .15, f)
            var endX = Kit.mix(tipX + 26, 442, reach)
            var endY = Kit.mix(tipY, lockY, reach)
            Kit.pushBeam(out, tipX + 2, tipY, endX, endY, '#ffd978', '#ffffff', 13.0 * (1 - f * .25), fOp)
            Kit.pushBeam(out, tipX + 2, tipY - 8, endX, endY - 8, '#3d998c', '#c8fff5', 4.0, fOp * .82)
            Kit.pushBeam(out, tipX + 2, tipY + 8, endX, endY + 8, '#3d998c', '#c8fff5', 4.0, fOp * .82)
            var rings = [.22, .54, .84]
            for (var i = 0; i < rings.length; ++i) {
                var rx = Kit.mix(tipX + 12, 434, rings[i])
                var ry = Kit.mix(tipY, lockY, rings[i])
                var rr = 10 + i * 5 + f * 20
                Kit.pushRing(out, rx, ry, rr * .42, rr, i === 1 ? '#ffd978' : '#3d998c', '#e8fffb', 3.0, fOp * .86)
            }
            Kit.pushStarburst(out, lockX, lockY, 20 + f * 22, 8 + f * 8, 8, f * 1.4, '#ffd978', 2.4, fOp * .94)
            if (!ctx.state.signatureBloomDone && p >= .52) {
                ctx.state.signatureBloomDone = true
                ctx.state.signatureDustDone = true
                ctx.state.glintAt = ctx.time
                ctx.state.spawnDust(ctx.cx, Anatomy.normalScene.groundY, ctx.time)
                ctx.state.spawnBurst(tipX + 8, tipY, ctx.time, Bolts.boltBloom)
                ctx.state.spawnBurst(lockX, lockY, ctx.time, Bolts.boltBloom)
            }
        }
    }
}
