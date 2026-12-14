.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// penglai 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'penglai-yusan'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.14, rx: 14, ry: 10, speed: 42, speedAlt: 18, vyScale: 0.50, vyBias: -18, colors: ['#5eb8eb', '#c8f0ff', '#fff8e0', '#3176ad'], accent: '#ffffff', life: 0.80, lifeAlt: 0.14, kind: function(i) { return i % 3 === 0 ? 'petal' : 'mote' }, sizeA: 3.0, sizeB: 2.7 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.22 && dancePhase < 0.82) || (action === 'practice' && dancePhase >= 0.36 && dancePhase < 0.88)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Penglai '浮游天地': graceful open umbrella -> buoyant sea-wind float -> gentle ocean drift -> feather landing!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
        } else if (p < 0.42) {
            var up = Rig.smooth(0.16, 0.42, p)
            res.liftY = up * 52
            res.shiftX = Math.sin(up * Math.PI) * -10
            res.tilt = -0.05 * Math.sin(up * Math.PI)
            res.squash = -0.05 * Math.sin(up * Math.PI)
        } else if (p < 0.78) {
            var fp = (p - 0.42) / 0.36
            res.liftY = 52 + Math.sin(fp * Math.PI * 2) * 7
            res.shiftX = Math.sin(fp * Math.PI * 2) * 20
            res.tilt = Math.cos(fp * Math.PI * 2) * 0.065
        } else if (p < 0.92) {
            var dn = 1 - Rig.smooth(0.78, 0.92, p)
            res.liftY = dn * 52
            res.tilt = 0.04 * dn
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.92) / 0.08)) * 0.10
        }
        return true
    }
    if (action === 'practice') {
        // Penglai '蓬莱伞舞' (5.6s): Act 1 木落雁归伞旋 -> Act 2 跃潮斩波高空浮游 -> Act 3 溟海御波伞降
        var plCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = plCyc
        if (plCyc < 0.34) {
            var pls = (plCyc / 0.34) * Math.PI * 2
            res.shiftX = enter * Math.sin(pls) * 24
            res.liftY = enter * Math.abs(Math.sin(pls)) * 18
            res.tilt = enter * Math.cos(pls) * 0.075
        } else if (plCyc < 0.68) {
            var pl2 = (plCyc - 0.34) / 0.34
            var envp = Math.sin(Math.PI * Kit.clamp(pl2 / 0.18, 0, 1))
            res.liftY = enter * (46 * envp + Math.sin(pl2 * Math.PI * 3) * 6)
            res.shiftX = enter * Math.sin(pl2 * Math.PI * 2) * 18
            res.tilt = enter * Math.cos(pl2 * Math.PI * 2) * 0.07
        } else {
            var pl3 = (plCyc - 0.68) / 0.32
            if (pl3 < 0.45) {
                res.liftY = enter * (1 - Rig.smooth(0, 0.45, pl3)) * 46
                res.shiftX = enter * Kit.mix(0, -18, Rig.smooth(0, 0.45, pl3))
            } else {
                var pd3 = (pl3 - 0.45) / 0.55
                res.shiftX = enter * Kit.mix(-18, 0, Rig.smooth(0, 1, pd3))
                res.squash = enter * Math.sin(Math.PI * pd3) * 0.09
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
        var plp = kin.dancePhase
        var plEnv = Rig.smooth(0.08, 0.18, plp) * (1 - Rig.smooth(0.82, 0.94, plp))
        target.x += (shoulder.x + (left ? -24 : 38) - target.x) * plEnv
        target.y += (shoulder.y + (left ? -18 : 6 + Math.sin(ctx.time * 8) * 6) - target.y) * plEnv
        engaged = plEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var plCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (plCyc < 0.34) {
            target.x = shoulder.x + sign * 42
            target.y = shoulder.y - 4 + Math.sin(ctx.time * 10) * 8
        } else if (plCyc < 0.68) {
            target.x = shoulder.x + (left ? -24 : 38)
            target.y = shoulder.y + (left ? -18 : 6)
        } else {
            target.x = shoulder.x + sign * 40
            target.y = shoulder.y - 8 + Math.cos(ctx.time * 8) * 6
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
        tfront = true; tx = cx - 112; ty = s.groundY - 14; tang = -68; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 44; ty = feetY - 64 + Math.sin(time * 1.4) * 3; tang = -14; tscale = 0.94
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            tx = cx + Kit.mix(-42, 0, u0); ty = Kit.mix(feetY - 58, crownTop - 36, u0); tang = Kit.mix(-32, 0, u0)
        } else if (p < 0.82) {
            var u1 = (p - 0.18) / 0.64
            tx = cx + Math.sin(u1 * Math.PI * 2) * 10
            ty = crownTop - 34 - Math.sin(u1 * Math.PI * 2) * 4
            tang = Math.cos(u1 * Math.PI * 2) * 14
            if (u1 > 0.20 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.glintAt = time; state.spawnBurst(cx, feetY - 12, time, bloomSpec) }
            if (u1 > 0.60 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.spawnBurst(cx + 38, feetY - 22, time, bloomSpec) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u1)
                var wv1 = 'M' + Kit.clX(cx - 116).toFixed(1) + ' ' + Kit.clY(feetY - 4).toFixed(1) + 'Q' + Kit.clX(cx - 42).toFixed(1) + ' ' + Kit.clY(feetY - 34).toFixed(1) + ' ' + Kit.clX(cx + 116).toFixed(1) + ' ' + Kit.clY(feetY - 6).toFixed(1)
                var wv2 = 'M' + Kit.clX(cx - 102).toFixed(1) + ' ' + Kit.clY(feetY - 18).toFixed(1) + 'Q' + Kit.clX(cx + 32).toFixed(1) + ' ' + Kit.clY(feetY + 12).toFixed(1) + ' ' + Kit.clX(cx + 104).toFixed(1) + ' ' + Kit.clY(feetY - 24).toFixed(1)
                state.legacy.strokes.push({ d: wv1, color: '#4ea8de', width: 7.4, opacity: 0.78 * op },
                    { d: wv1, color: '#e0f6ff', width: 2.6, opacity: 0.94 * op },
                    { d: wv2, color: '#3176ad', width: 5.5, opacity: 0.70 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = Kit.mix(cx, backPose.x, ret); ty = Kit.mix(crownTop - 20, backPose.y, ret); tang = Kit.mix(0, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p1 * 2); state.spawnBurst(cx + 36, feetY - 36, time, bloomSpec) }
            tx = cx + Math.sin(p1 * Math.PI * 2) * 44; ty = feetY - 56; tang = Math.sin(p1 * Math.PI * 4) * 32
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                var cw1 = 'M' + Kit.clX(cx - 108).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 82).toFixed(1) + ' ' + Kit.clX(cx + 108).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1)
                state.legacy.strokes.push({ d: cw1, color: '#4ea8de', width: 6.8, opacity: 0.78 * op1 },
                    { d: cw1, color: '#ffffff', width: 2.2, opacity: 0.94 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, feetY - 20, time, bloomSpec) }
            tx = cx + Math.sin(p2 * Math.PI * 2) * 14; ty = crownTop - 36; tang = Math.cos(p2 * Math.PI * 2) * 12
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var sw = 'M' + Kit.clX(cx - 108).toFixed(1) + ' ' + Kit.clY(feetY - 6).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY + 18).toFixed(1) + ' ' + Kit.clX(cx + 108).toFixed(1) + ' ' + Kit.clY(feetY - 6).toFixed(1)
                var sw2 = 'M' + Kit.clX(cx - 88).toFixed(1) + ' ' + Kit.clY(feetY - 20).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + ' ' + Kit.clX(cx + 88).toFixed(1) + ' ' + Kit.clY(feetY - 20).toFixed(1)
                state.legacy.strokes.push({ d: sw, color: '#4ea8de', width: 7.4, opacity: 0.80 * op2 },
                    { d: sw2, color: '#8fd3fa', width: 4.5, opacity: 0.86 * op2 },
                    { d: sw, color: '#ffffff', width: 2.2, opacity: 0.94 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx, feetY - 12, time, bloomSpec) }
            tx = cx + Kit.mix(36, -34, Rig.smooth(0, 1, p3)); ty = Kit.mix(crownTop - 22, feetY - 54, Rig.smooth(0.1, 0.8, p3)); tang = p3 * 360 - 180
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var wb = 'M' + Kit.clX(cx - 122).toFixed(1) + ' ' + Kit.clY(feetY - 10).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 52).toFixed(1) + ' ' + Kit.clX(cx + 122).toFixed(1) + ' ' + Kit.clY(feetY - 10).toFixed(1)
                state.legacy.strokes.push({ d: wb, color: '#4ea8de', width: 8.6, opacity: 0.80 * op3 },
                    { d: wb, color: '#e0f6ff', width: 3.0, opacity: 0.96 * op3 })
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
