.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// yantianzong 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'yantianzong-hundeng'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.12, rx: 14, ry: 11, speed: 44, speedAlt: 20, vyScale: 0.56, vyBias: -16, colors: ['#b485ff', '#ffe27a', '#f2deff', '#6a3cb5'], accent: '#fff9dc', life: 0.78, lifeAlt: 0.14, kindA: 'star', kindB: 'diamond', sizeA: 3.3, sizeB: 2.6 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.28 && dancePhase < 0.82) || (action === 'practice' && dancePhase >= 0.42 && dancePhase < 0.90)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Yantianzong '鬼星开穴': lift soul lantern -> astral levitate weaving constellation -> sunburst descent!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
        } else if (p < 0.46) {
            var yt1 = (p - 0.16) / 0.30
            res.shiftX = -18 * Math.sin(Math.PI * yt1)
            res.liftY = 26 * Rig.smooth(0, 1, yt1)
            res.tilt = -0.06 * Math.sin(Math.PI * yt1)
        } else if (p < 0.82) {
            var yt2 = (p - 0.46) / 0.36
            res.liftY = 26 + Math.sin(yt2 * Math.PI) * 18
            res.shiftX = Math.sin(yt2 * Math.PI * 2) * 14
            res.tilt = Math.sin(yt2 * Math.PI * 2) * 0.06
        } else {
            var ytd = (p - 0.82) / 0.18
            res.liftY = (1 - Rig.smooth(0, 0.55, ytd)) * 26
            res.squash = ytd > 0.35 ? Math.sin(Math.PI * (ytd - 0.35) / 0.65) * 0.10 : 0
        }
        return true
    }
    if (action === 'practice') {
        // Yantianzong '衍天星灯' (5.6s): Act 1 三星临左移星弧 -> Act 2 斗转星移腾空绕环 -> Act 3 天人合一星爆阵
        var ytCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = ytCyc
        if (ytCyc < 0.34) {
            var yt1p = ytCyc / 0.34
            res.shiftX = enter * Kit.mix(0, 30, Math.sin(Math.PI * yt1p))
            res.liftY = enter * 14 * Math.abs(Math.sin(yt1p * Math.PI * 2))
            res.tilt = enter * 0.065 * Math.sin(yt1p * Math.PI * 2)
        } else if (ytCyc < 0.68) {
            var yt2p = (ytCyc - 0.34) / 0.34
            res.liftY = enter * (12 + Math.sin(Math.PI * yt2p) * 34)
            res.shiftX = enter * Math.sin(yt2p * Math.PI * 2) * 14
            res.tilt = enter * Math.cos(yt2p * Math.PI * 2) * 0.06
        } else {
            var yt3p = (ytCyc - 0.68) / 0.32
            if (yt3p < 0.42) {
                var y3c = Rig.smooth(0, 0.42, yt3p)
                res.liftY = enter * (1 - y3c) * 14
                res.squash = enter * 0.12 * y3c
            } else {
                var y3b = (yt3p - 0.42) / 0.58
                res.liftY = enter * Math.sin(Math.PI * y3b) * 20
                res.squash = enter * Math.sin(Math.PI * y3b) * -0.05
            }
        }
        return true
    }
    return false
}

function handPose(ctx) {
    var target = ctx.target, shoulder = ctx.shoulder, kin = ctx.kin
    var left = ctx.left, sign = ctx.sign, vLeft = ctx.vLeft, vSign = ctx.vSign
    var engaged = false
    if (ctx.action === 'signature') {
        var ytp = kin.dancePhase
        var ytEnv = Rig.smooth(0.08, 0.18, ytp) * (1 - Rig.smooth(0.82, 0.94, ytp))
        target.x += (shoulder.x + sign * 44 - target.x) * ytEnv
        target.y += (shoulder.y - 12 + Math.cos(ctx.time * 10 + sign) * 8 - target.y) * ytEnv
        engaged = ytEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var ytCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (ytCyc < 0.34) {
            target.x = shoulder.x + (left ? -48 : 36)
            target.y = shoulder.y + (left ? -10 : 6)
        } else if (ytCyc < 0.68) {
            target.x = shoulder.x + sign * 44
            target.y = shoulder.y - 12 + Math.sin(ctx.time * 12) * 8
        } else {
            target.x = shoulder.x + sign * 38
            target.y = shoulder.y - 18
        }
        engaged = true
        return engaged
    }
    return null
}

function stepProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.legacy.strokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 102; ty = s.groundY - 16; tang = 0; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 50; ty = feetY - 56 + Math.sin(time * 2.1) * 4; tang = Math.sin(time * 1.4) * 5; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.96
        var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
        if (p < 0.82) {
            var u = Kit.clamp(p / 0.82, 0, 1)
            tx = Kit.clX(cx + Math.cos(u * Math.PI * 2.5 - 0.6) * 72)
            ty = Kit.clY(crownTop - 10 + Math.sin(u * Math.PI * 2.5 - 0.6) * 18)
            tang = Math.sin(u * Math.PI * 4) * 12
            if (u > 0.25 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.spawnBurst(tx, ty, time, bloomSpec) }
            if (u > 0.62 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.glintAt = time; state.spawnBurst(cx, crownTop - 16, time, bloomSpec) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                // Three astral starlight constellation triangle lines!
                var ax = Kit.clX(cx - 96).toFixed(1), ay = Kit.clY(feetY - 98).toFixed(1)
                var bx = Kit.clX(cx + 96).toFixed(1), by = Kit.clY(feetY - 98).toFixed(1)
                var cxp = Kit.clX(cx).toFixed(1), cyp = Kit.clY(crownTop - 36).toFixed(1)
                var tri = 'M' + ax + ' ' + ay + 'L' + cxp + ' ' + cyp + 'L' + bx + ' ' + by + 'Z'
                state.legacy.strokes.push({ d: tri, color: '#a97cff', width: 5.5, opacity: 0.72 * op },
                    { d: tri, color: '#fff3c4', width: 2.0, opacity: 0.94 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = Kit.mix(cx + 50, backPose.x, ret); ty = Kit.mix(feetY - 62, backPose.y, ret); tang = Kit.mix(0, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p1 * 2); state.spawnBurst(cx - 56, feetY - 56, time, bloomSpec) }
            tx = cx - 56 - Math.sin(p1 * Math.PI) * 18; ty = feetY - 62 - Math.cos(p1 * Math.PI * 2) * 12; tang = Math.sin(p1 * Math.PI * 2) * 14
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                var sd1 = 'M' + Kit.clX(cx - 120).toFixed(1) + ' ' + Kit.clY(feetY - 82).toFixed(1) + 'Q' + Kit.clX(cx - 48).toFixed(1) + ' ' + Kit.clY(feetY - 102).toFixed(1) + ' ' + Kit.clX(cx + 42).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1)
                state.legacy.strokes.push({ d: sd1, color: '#a97cff', width: 6.4, opacity: 0.76 * op1 },
                    { d: sd1, color: '#fff3c4', width: 2.2, opacity: 0.94 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, feetY - 48, time, bloomSpec) }
            var th2 = p2 * Math.PI * 4
            tx = Kit.clX(cx + Math.cos(th2) * 82); ty = Kit.clY(feetY - 54 + Math.sin(th2) * 22); tang = Math.cos(th2) * 10
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var o1 = 'M' + Kit.clX(cx - 94).toFixed(1) + ' ' + Kit.clY(feetY - 54).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 96).toFixed(1) + ' ' + Kit.clX(cx + 94).toFixed(1) + ' ' + Kit.clY(feetY - 54).toFixed(1)
                var o2 = 'M' + Kit.clX(cx + 94).toFixed(1) + ' ' + Kit.clY(feetY - 54).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1) + ' ' + Kit.clX(cx - 94).toFixed(1) + ' ' + Kit.clY(feetY - 54).toFixed(1)
                state.legacy.strokes.push({ d: o1, color: '#a97cff', width: 5.2, opacity: 0.78 * op2 },
                    { d: o2, color: '#ffe27a', width: 3.4, opacity: 0.88 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx, feetY - 54, time, bloomSpec) }
            tx = cx; ty = crownTop - 34 - Math.sin(p3 * Math.PI) * 10; tang = Math.sin(p3 * Math.PI * 2) * 8
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var burst1 = 'M' + Kit.clX(cx - 108).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1) + 'L' + Kit.clX(cx + 108).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1)
                var burst2 = 'M' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(crownTop - 38).toFixed(1) + 'L' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 4).toFixed(1)
                var burst3 = 'M' + Kit.clX(cx - 82).toFixed(1) + ' ' + Kit.clY(feetY - 92).toFixed(1) + 'L' + Kit.clX(cx + 82).toFixed(1) + ' ' + Kit.clY(feetY - 10).toFixed(1)
                state.legacy.strokes.push({ d: burst1, color: '#a97cff', width: 6.2, opacity: 0.78 * op3 },
                    { d: burst2, color: '#ffe27a', width: 4.5, opacity: 0.90 * op3 },
                    { d: burst3, color: '#f2deff', width: 3.0, opacity: 0.86 * op3 })
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 18 : 11
        var blend = Kit.approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = Kit.angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : Kit.glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : Kit.makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}
