.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "star.js" as Star

// 衍天宗招牌二：起卦星阵（紫晶魂灯悬于冠顶作为主星，左右两侧星灵点亮连结巨型紫金三星法阵与八卦星环）。
function crownLantern(phase, cx, feetY, back) {
    var topY = Math.max(66, feetY - 284)
    if (phase < .18) {
        var u0 = Rig.smooth(0, .18, phase)
        return {
            x: Kit.mix(back.x, cx, u0),
            y: Kit.mix(back.y, topY, u0) - 14 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(back.angleDeg, 0, u0),
            scale: Kit.mix(back.scaleX, .94, u0),
            mirror: 1, front: true, noTrail: true
        }
    }
    if (phase < .84) {
        var u1 = (phase - .18) / .66
        return {
            x: cx,
            y: topY + Math.sin(u1 * Math.PI * 4) * 5,
            angleDeg: Math.sin(u1 * Math.PI * 3) * 6,
            scale: .94,
            mirror: 1, front: true, noTrail: true
        }
    }
    var u2 = Rig.smooth(.84, 1, phase)
    return {
        x: Kit.mix(cx, back.x, u2),
        y: Kit.mix(topY, back.y, u2) - 14 * Math.sin(Math.PI * u2),
        angleDeg: Kit.mix(0, back.angleDeg, u2),
        scale: Kit.mix(.94, back.scaleX, u2),
        mirror: 1, front: u2 < .35, noTrail: true
    }
}

var skill = {
    name: '起卦星阵',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22] },
        { t: .18,  shiftX:   0, tilt:  .00, liftY: 18, squash: -.05, gaze:  .00, left: [-46,  -8], right: [ 46,  -8], angles: [   0], ease: 'snap' },
        { t: .52,  shiftX:   0, tilt:  .03, liftY: 28, squash: -.04, gaze:  .00, left: [-50, -14], right: [ 50, -14], angles: [   0], ease: 'smooth' },
        { t: .80,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-38,  20], right: [ 38,  20], angles: [   0], ease: 'snap' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [ -22], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .26 && p < .82 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [crownLantern(phase, cx, feetY, backs[0])] : null
    },
    onStep: function(ctx) {
        var p = ctx.plan.phase, out = ctx.plan.strokes, cx = ctx.cx, ground = Anatomy.normalScene.groundY - 6
        if (p < .16 || p > .94) return
        var env = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.78, .94, p))
        if (env <= .02) return
        // 三星连阵顶点：主星灯(cx, topY) + 左下星(cx-136, 336) + 右下星(cx+136, 336)
        var topX = cx, topY = Math.max(66, ctx.feetY - 284)
        var lx = cx - 134, ly = 338, rx = cx + 134, ry = 338
        var tri = 'M' + Kit.round1(topX) + ' ' + Kit.round1(topY)
                + 'L' + Kit.round1(lx) + ' ' + Kit.round1(ly)
                + 'L' + Kit.round1(rx) + ' ' + Kit.round1(ry) + 'Z'
        out.push({ d: tri, color: '#a97cff', width: 4.2, fill: '#4c2685', fillOpacity: .12, opacity: env * .88 })
        out.push({ d: tri, color: '#fff3c4', width: 1.6, opacity: env * .92 })
        // 左右双副星芒 + 脚下星盘双环（共 8 槽）
        Kit.pushStarburst(out, lx, ly, 18 * env, 7 * env, 4, p * 4, '#fff3c4', 2.2, env * .94)
        Kit.pushStarburst(out, rx, ry, 18 * env, 7 * env, 4, -p * 4, '#fff3c4', 2.2, env * .94)
        Kit.pushRing(out, cx, ground, 66 + 68 * env, (66 + 68 * env) * .20, '#a97cff', '#fff3c4', 4.4, env * .90, 'rgba(169,124,255,0.16)')
        Kit.pushRing(out, cx, ground, 40 + 42 * env, (40 + 42 * env) * .18, '#d8b8ff', '', 2.2, env * .80)
        if (!ctx.state.signatureBloomDone && p >= .34) {
            ctx.state.signatureBloomDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(cx, topY + 20, ctx.time, Star.starBloom)
        }
    }
}
