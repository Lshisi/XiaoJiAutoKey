.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "silk.js" as Silk

// 无相楼招牌二：木偶登台（金轮小傀儡跃出右侧戏台独自翩跹起舞，粉金悬丝自掌心牵引至戏台金拱再垂落偶身，聚光环闪耀）。
function stagePuppet(phase, cx, feetY, back) {
    var stageX = Math.min(378, cx + 112), baseY = Anatomy.normalScene.groundY - 62
    if (phase < .16) {
        var u0 = Rig.smooth(0, .16, phase)
        return {
            x: Kit.mix(back.x, stageX, u0),
            y: Kit.mix(back.y, baseY, u0) - 22 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 0, u0),
            scale: Kit.mix(back.scaleX, .94, u0),
            mirror: 1, front: true, noTrail: true
        }
    }
    if (phase < .84) {
        var u1 = (phase - .16) / .68
        var hop = Math.abs(Math.sin(u1 * Math.PI * 4))
        var sway = Math.sin(u1 * Math.PI * 2)
        return {
            x: stageX + sway * 16,
            y: baseY - hop * 28,
            angleDeg: Math.sin(u1 * Math.PI * 4) * 16,
            scale: .94,
            mirror: 1, front: true, noTrail: true
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(stageX, back.x, u2),
        y: Kit.mix(baseY, back.y, u2) - 20 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(0, back.angleDeg, u2),
        scale: Kit.mix(.94, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '木偶登台',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20] },
        { t: .18,  shiftX: -34, tilt: -.04, liftY:  4, squash:  .08, gaze:  .45, left: [-40,   2], right: [ 34, -14], angles: [   0], ease: 'smooth' },
        { t: .40,  shiftX: -32, tilt:  .05, liftY: 10, squash: -.02, gaze:  .52, left: [-44, -14], right: [ 36,   2], angles: [   0], ease: 'smooth' },
        { t: .64,  shiftX: -36, tilt: -.05, liftY:  8, squash:  .02, gaze:  .48, left: [-40,   4], right: [ 38, -16], angles: [   0], ease: 'smooth' },
        { t: .86,  shiftX: -12, tilt:  .00, liftY:  0, squash:  .08, gaze:  .18, left: [-34,  26], right: [ 28,  22], angles: [ -10], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -20], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .22 && p < .86 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [stagePuppet(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, pr = ctx.props[0]
        var ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .92 || !pr) return
        var env = Rig.smooth(.16, .26, p) * (1 - Rig.smooth(.78, .92, p))
        if (env <= .02) return
        var rHand = Kit.gripPoint(ctx.pose, 'right', ctx.cx + 42, ctx.feetY - 120)
        var lHand = Kit.gripPoint(ctx.pose, 'left', ctx.cx - 42, ctx.feetY - 120)
        var px = pr.x, py = pr.y - 34
        // 双道粉金牵引傀儡悬丝（经上方垂弧连至木偶金轮，共 4 槽）
        var s1 = 'M' + Kit.round1(rHand.x) + ' ' + Kit.round1(rHand.y)
               + 'Q' + Kit.round1((rHand.x + px) * .5) + ' ' + Kit.round1(Math.min(rHand.y, py) - 58)
               + ' ' + Kit.round1(px) + ' ' + Kit.round1(py)
        var s2 = 'M' + Kit.round1(lHand.x) + ' ' + Kit.round1(lHand.y)
               + 'Q' + Kit.round1((lHand.x + px) * .5) + ' ' + Kit.round1(Math.min(lHand.y, py) - 86)
               + ' ' + Kit.round1(px) + ' ' + Kit.round1(py)
        out.push({ d: s1, color: '#ff99c2', width: 2.6, opacity: env * .92 })
        out.push({ d: s1, color: '#ffffff', width: 1.1, opacity: env * .92 })
        out.push({ d: s2, color: '#c474e8', width: 2.2, opacity: env * .84 })
        // 木偶聚光戏台双环 + 星辉（共 5 槽）
        Kit.pushRing(out, px, ground, 46 + 18 * env, (46 + 18 * env) * .24, '#c474e8', '#fce8ff', 3.8, env * .92, 'rgba(196,116,232,0.22)')
        Kit.pushStarburst(out, px, py - 12, 13 * env, 5 * env, 4, p * 5, '#ffe8b8', 1.8, env * .92)
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(px, pr.y, ctx.time, Silk.silkBloom)
        }
    }
}
