.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// yaozong 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'yaozong-yaoxia'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.25, rx: 13, ry: 10, speed: 40, speedAlt: 18, vyScale: 0.48, vyBias: -20, colors: ['#4ad19e', '#9cf296', '#fff6d6', '#ffffff'], accent: '#f0fff6', life: 0.84, lifeAlt: 0.14, kindA: 'petal', kindB: 'mote', sizeA: 3.0, sizeB: 2.6 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.24 && dancePhase < 0.84) || (action === 'practice' && dancePhase >= 0.38 && dancePhase < 0.92)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Yaozong '千枝绽蕊': light hop with apothecary scroll -> gentle emerald swirl float -> petal shower settle!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
        } else if (p < 0.50) {
            var yz1 = (p - 0.16) / 0.34
            res.shiftX = Math.sin(yz1 * Math.PI * 2) * 18
            res.liftY = Math.sin(Math.PI * yz1) * 28
            res.tilt = Math.cos(yz1 * Math.PI * 2) * 0.065
        } else if (p < 0.84) {
            var yz2 = (p - 0.50) / 0.34
            res.liftY = Math.sin(Math.PI * yz2) * 34
            res.shiftX = -16 * Math.sin(Math.PI * yz2)
            res.tilt = -0.06 * Math.sin(Math.PI * yz2)
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.10
        }
        return true
    }
    if (action === 'practice') {
        // Yaozong '本草济世' (5.6s): Act 1 银光照雪扫针 -> Act 2 凌然天风跃环 -> Act 3 白芷含芳药莲绽
        var yzCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = yzCyc
        if (yzCyc < 0.34) {
            var ys = (yzCyc / 0.34) * 2
            var yu = Math.sin(Math.PI * (ys % 1))
            res.shiftX = enter * (Math.floor(ys) === 0 ? -24 : 20) * yu
            res.liftY = enter * 14 * yu
            res.tilt = enter * (Math.floor(ys) === 0 ? -0.07 : 0.07) * yu
        } else if (yzCyc < 0.68) {
            var yz2p = (yzCyc - 0.34) / 0.34
            res.liftY = enter * (10 + Math.sin(Math.PI * yz2p) * 32)
            res.shiftX = enter * Math.sin(yz2p * Math.PI * 2) * 16
            res.tilt = enter * Math.cos(yz2p * Math.PI * 2) * 0.065
        } else {
            var yz3p = (yzCyc - 0.68) / 0.32
            res.liftY = enter * Math.sin(Math.PI * yz3p) * 22
            res.squash = enter * Math.sin(Math.PI * yz3p) * 0.08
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
        var yzp = kin.dancePhase
        var yzEnv = Rig.smooth(0.08, 0.18, yzp) * (1 - Rig.smooth(0.82, 0.94, yzp))
        target.x += (shoulder.x + sign * 42 - target.x) * yzEnv
        target.y += (shoulder.y + (left ? -6 : -14 + Math.sin(ctx.time * 11) * 6) - target.y) * yzEnv
        engaged = yzEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var yzCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (yzCyc < 0.34) {
            target.x = shoulder.x + (left ? -44 : 46)
            target.y = shoulder.y + (left ? 4 : -6)
        } else if (yzCyc < 0.68) {
            target.x = shoulder.x + sign * 44
            target.y = shoulder.y - 10 + Math.sin(ctx.time * 11) * 8
        } else {
            target.x = shoulder.x + sign * 38
            target.y = shoulder.y - 16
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
        tfront = true; tx = cx - 104; ty = s.groundY - 14; tang = -10; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 44; ty = feetY - 38; tang = -8 + Math.sin(time * 1.4) * 3; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.96
        var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
        if (p < 0.82) {
            var u = p / 0.82
            tx = cx + Math.sin(u * Math.PI * 2) * 52; ty = feetY - 54 - Math.sin(Math.PI * u) * 18; tang = Math.sin(u * Math.PI * 2) * 14
            if (u > 0.28 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.glintAt = time; state.spawnBurst(cx, feetY - 52, time, bloomSpec) }
            if (u > 0.64 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.spawnBurst(cx + 38, feetY - 64, time, bloomSpec) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                var wv = 'M' + Kit.clX(cx - 114).toFixed(1) + ' ' + Kit.clY(feetY - 18).toFixed(1) + 'C' + Kit.clX(cx - 44).toFixed(1) + ' ' + Kit.clY(feetY - 92).toFixed(1) + ' ' + Kit.clX(cx + 44).toFixed(1) + ' ' + Kit.clY(feetY + 4).toFixed(1) + ' ' + Kit.clX(cx + 114).toFixed(1) + ' ' + Kit.clY(feetY - 62).toFixed(1)
                state.legacy.strokes.push({ d: wv, color: '#3cb896', width: 7.6, opacity: 0.76 * op },
                    { d: wv, color: '#dcfff0', width: 2.8, opacity: 0.94 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = Kit.mix(cx - 42, backPose.x, ret); ty = Kit.mix(feetY - 50, backPose.y, ret); tang = Kit.mix(0, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p1 * 2); state.spawnBurst(cx + 40, feetY - 46, time, bloomSpec) }
            tx = cx - 44; ty = feetY - 44; tang = Math.sin(p1 * Math.PI * 2) * 16
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                for (var n = -1; n <= 1; ++n) {
                    var nd = 'M' + Kit.clX(cx + 16).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'Q' + Kit.clX(cx + 76).toFixed(1) + ' ' + Kit.clY(feetY - 58 + n * 18).toFixed(1) + ' ' + Kit.clX(cx + 126).toFixed(1) + ' ' + Kit.clY(feetY - 46 + n * 24).toFixed(1)
                    state.legacy.strokes.push({ d: nd, color: n === 0 ? '#dcfff0' : '#3cb896', width: n === 0 ? 3.2 : 5.4, opacity: 0.85 * op1 })
                }
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, feetY - 44, time, bloomSpec) }
            tx = cx + Math.cos(p2 * Math.PI * 2) * 56; ty = feetY - 54 + Math.sin(p2 * Math.PI * 2) * 16; tang = Math.sin(p2 * Math.PI * 2) * 14
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var hr1 = 'M' + Kit.clX(cx - 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 90).toFixed(1) + ' ' + Kit.clX(cx + 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1)
                var hr2 = 'M' + Kit.clX(cx + 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 6).toFixed(1) + ' ' + Kit.clX(cx - 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1)
                state.legacy.strokes.push({ d: hr1, color: '#3cb896', width: 5.6, opacity: 0.78 * op2 },
                    { d: hr2, color: '#9cf296', width: 4.2, opacity: 0.86 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx, feetY - 56, time, bloomSpec) }
            tx = cx; ty = crownTop - 30; tang = Math.sin(p3 * Math.PI * 2) * 10
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var hl = 'M' + Kit.clX(cx - 108).toFixed(1) + ' ' + Kit.clY(feetY - 10).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 38).toFixed(1) + ' ' + Kit.clX(cx + 108).toFixed(1) + ' ' + Kit.clY(feetY - 10).toFixed(1)
                state.legacy.strokes.push({ d: hl, color: '#3cb896', width: 7.4, opacity: 0.76 * op3 },
                    { d: hl, color: '#fff6d6', width: 2.8, opacity: 0.94 * op3 })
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
