.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "crimson.js" as Crimson

// 凌雪阁招牌二：铁马冰河（双手向外疾甩双链刃，寒铁锁链自掌心绷直连接外展旋刃，再猛然回拉收束绯雪星爆）。
function whippedBlade(idx, phase, cx, feetY, back) {
    var side = idx === 0 ? -1 : 1
    var cy = feetY - 116
    var reach = Rig.smooth(.14, .34, phase) * (1 - Rig.smooth(.70, .88, phase))
    if (phase < .14) {
        var u0 = Rig.smooth(0, .14, phase)
        return {
            x: Kit.mix(back.x, cx + side * 56, u0),
            y: Kit.mix(back.y, cy, u0),
            angleDeg: Kit.mix(back.angleDeg, side < 0 ? 180 : 0, u0),
            scale: Kit.mix(back.scaleX, .90, u0),
            mirror: side < 0 ? -1 : 1, front: u0 > .4, noTrail: true
        }
    }
    if (phase < .88) {
        var whip = (phase - .14) / .74
        var dist = 76 + reach * 102
        var arcY = Math.sin(whip * Math.PI * 2) * 20 * side
        return {
            x: Kit.clamp(cx + side * dist, 52, 408),
            y: cy + arcY,
            angleDeg: (side < 0 ? 180 : 0) + Math.sin(whip * Math.PI * 6) * 22,
            scale: .90 + reach * .08,
            mirror: side < 0 ? -1 : 1, front: true, noTrail: reach < .2
        }
    }
    var u2 = Rig.smooth(.88, 1, phase)
    return {
        x: Kit.mix(cx + side * 56, back.x, u2),
        y: Kit.mix(cy, back.y, u2),
        angleDeg: Kit.mix(side < 0 ? 180 : 0, back.angleDeg, u2),
        scale: Kit.mix(.90, back.scaleX, u2),
        mirror: back.scaleY < 0 ? -1 : 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '铁马冰河',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 130,   46] },
        { t: .16,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .16, gaze:  .00, left: [-40,  16], right: [ 40,  16], angles: [ 180,    0], ease: 'easeIn' },
        { t: .36,  shiftX:   0, tilt: -.04, liftY: 16, squash: -.06, gaze: -.28, left: [-50,   4], right: [ 50,   4], angles: [ 180,    0], ease: 'snap' },
        { t: .62,  shiftX:   0, tilt:  .04, liftY: 20, squash: -.04, gaze:  .28, left: [-50,  -4], right: [ 50,  -4], angles: [ 180,    0], ease: 'smooth' },
        { t: .76,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .18, gaze:  .00, left: [-34,  18], right: [ 34,  18], angles: [ 156,   24], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ 130,   46], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .70 && p < .88 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        if (backs.length < 2) return null
        return [whippedBlade(0, phase, cx, feetY, backs[0]), whippedBlade(1, phase, cx, feetY, backs[1])]
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .14 || p > .92) return
        var env = Rig.smooth(.14, .24, p) * (1 - Rig.smooth(.78, .92, p))
        if (env <= .02) return
        // 双掌到双旋刃的绷直寒铁链条（共 4 槽）
        var lHand = Kit.gripPoint(ctx.pose, 'left', cx - 54, ctx.feetY - 116)
        var rHand = Kit.gripPoint(ctx.pose, 'right', cx + 54, ctx.feetY - 116)
        var hands = [lHand, rHand]
        for (var i = 0; i < 2; ++i) {
            var pr = ctx.props[i]
            if (!pr) continue
            var gx = pr.grip ? pr.grip.x : pr.x
            var gy = pr.grip ? pr.grip.y : pr.y
            Kit.pushBeam(out, hands[i].x, hands[i].y, gx, gy, '#c8d6e8', '#ffd6da', 3.4, env * .94)
            Kit.pushStarburst(out, pr.x, pr.y, 16 * env, 6 * env, 4, p * 8 * (i ? 1 : -1), '#d63e4a', 2.0, env * .90)
        }
        // 脚下冰河绯雪环（3 槽）
        Kit.pushRing(out, cx, ground, 66 + 64 * env, (66 + 64 * env) * .20, '#d63e4a', '#e0f0ff', 4.2, env * .88, 'rgba(214,62,74,0.14)')
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx - 120, ctx.feetY - 116, ctx.time, Crimson.crimsonBloom)
            ctx.state.spawnBurst(cx + 120, ctx.feetY - 116, ctx.time, Crimson.crimsonBloom)
        }
        if (!ctx.state.signatureDustDone && p >= .74) {
            ctx.state.signatureDustDone = true
            ctx.state.spawnDust(cx, Anatomy.normalScene.groundY, ctx.time)
        }
    }
}
