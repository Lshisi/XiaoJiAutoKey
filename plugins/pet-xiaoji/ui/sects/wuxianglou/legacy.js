.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// wuxianglou 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'wuxianglou-kuilei'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.15, rx: 13, ry: 10, speed: 44, speedAlt: 20, vyScale: 0.52, vyBias: -16, colors: ['#d87cf2', '#ff82b8', '#ffe38f', '#8e44b8'], accent: '#fff4ff', life: 0.78, lifeAlt: 0.14, kindA: 'star', kindB: 'heart', sizeA: 3.1, sizeB: 2.8 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.24 && dancePhase < 0.84) || (action === 'practice' && dancePhase >= 0.38 && dancePhase < 0.92)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Wuxianglou '悬丝戏影': playful bow -> theatrical marionette hop left -> spotlight spin float -> curtain bow!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
        } else if (p < 0.48) {
            var wx1 = (p - 0.16) / 0.32
            res.shiftX = Kit.mix(0, -30, Rig.smooth(0, 0.35, wx1))
            res.liftY = Math.abs(Math.sin(wx1 * Math.PI * 2)) * 20
            res.tilt = Math.sin(wx1 * Math.PI * 2) * 0.075
        } else if (p < 0.84) {
            var wx2 = (p - 0.48) / 0.36
            res.shiftX = Kit.mix(-30, 6, Rig.smooth(0, 1, wx2))
            res.liftY = Math.sin(Math.PI * wx2) * 38
            res.tilt = Math.cos(wx2 * Math.PI * 2) * 0.07
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.10
        }
        return true
    }
    if (action === 'practice') {
        // Wuxianglou '千机幻戏' (5.6s): Act 1 牵丝引影摇摆 -> Act 2 幽台起舞凌空 -> Act 3 百戏收幕聚星
        var wxCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = wxCyc
        if (wxCyc < 0.34) {
            var wx1p = wxCyc / 0.34
            res.shiftX = enter * Math.sin(wx1p * Math.PI * 2) * 24
            res.liftY = enter * Math.abs(Math.sin(wx1p * Math.PI * 2)) * 16
            res.tilt = enter * Math.sin(wx1p * Math.PI * 2) * 0.08
        } else if (wxCyc < 0.68) {
            var wx2p = (wxCyc - 0.34) / 0.34
            res.liftY = enter * (12 + Math.sin(Math.PI * wx2p) * 34)
            res.shiftX = enter * Math.sin(wx2p * Math.PI * 2) * 14
            res.tilt = enter * Math.cos(wx2p * Math.PI * 2) * 0.07
        } else {
            var wx3p = (wxCyc - 0.68) / 0.32
            if (wx3p < 0.38) {
                var wxc3 = Rig.smooth(0, 0.38, wx3p)
                res.shiftX = enter * (-22 * wxc3)
                res.squash = enter * 0.11 * wxc3
            } else {
                var wxf3 = (wx3p - 0.38) / 0.62
                res.shiftX = enter * Kit.mix(-22, 0, Rig.smooth(0, 1, wxf3))
                res.liftY = enter * Math.sin(Math.PI * wxf3) * 22
                res.tilt = enter * 0.06 * Math.sin(Math.PI * wxf3)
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
        var wxp = kin.dancePhase
        var wxEnv = Rig.smooth(0.08, 0.18, wxp) * (1 - Rig.smooth(0.84, 0.94, wxp))
        target.x += (shoulder.x + (left ? -40 : 52) - target.x) * wxEnv
        target.y += (shoulder.y - 10 + Math.sin(ctx.time * 14 + (left ? 0 : Math.PI)) * 8 - target.y) * wxEnv
        engaged = wxEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var wxCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (wxCyc < 0.34) {
            target.x = shoulder.x + sign * 46
            target.y = shoulder.y - 8 + Math.sin(ctx.time * 14 + (left ? 0 : Math.PI)) * 10
        } else if (wxCyc < 0.68) {
            target.x = shoulder.x + sign * 48
            target.y = shoulder.y - 14 + Math.cos(ctx.time * 14) * 8
        } else {
            target.x = shoulder.x + (left ? -38 : 52)
            target.y = shoulder.y - 8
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
        tfront = true; tx = cx - 104; ty = s.groundY - 14; tang = -78; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 48; ty = feetY - 48 + Math.sin(time * 2.0) * 3; tang = Math.sin(time * 1.6) * 8; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.96
        var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
        if (p < 0.84) {
            var u = p / 0.84
            tx = cx + 62 + Math.sin(u * Math.PI * 2) * 16; ty = feetY - 50 - Math.sin(u * Math.PI * 2) * 12
            tang = Math.sin(u * Math.PI * 4) * 18
            if (u > 0.25 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.glintAt = time; state.spawnBurst(tx, ty, time, bloomSpec) }
            if (u > 0.65 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.spawnBurst(cx, crownTop - 16, time, bloomSpec) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                var w1 = 'M' + Kit.clX(cx - 46).toFixed(1) + ' ' + Kit.clY(feetY - 56).toFixed(1) + 'Q' + Kit.clX(cx + 12).toFixed(1) + ' ' + Kit.clY(feetY - 88).toFixed(1) + ' ' + Kit.clX(tx).toFixed(1) + ' ' + Kit.clY(ty - 20).toFixed(1)
                var w2 = 'M' + Kit.clX(cx - 46).toFixed(1) + ' ' + Kit.clY(feetY - 44).toFixed(1) + 'Q' + Kit.clX(cx + 22).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1) + ' ' + Kit.clX(tx).toFixed(1) + ' ' + Kit.clY(ty + 18).toFixed(1)
                state.legacy.strokes.push({ d: w1, color: '#e86898', width: 4.8, opacity: 0.80 * op },
                    { d: w1, color: '#ffe38f', width: 1.8, opacity: 0.92 * op },
                    { d: w2, color: '#c474e8', width: 4.2, opacity: 0.78 * op })
            }
        } else {
            var ret = Rig.smooth(0.84, 1.0, p)
            if (backPose) { tx = Kit.mix(cx + 50, backPose.x, ret); ty = Kit.mix(feetY - 48, backPose.y, ret); tang = Kit.mix(10, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p1 * 2); state.spawnBurst(cx + 56, feetY - 46, time, bloomSpec) }
            tx = cx + Math.sin(p1 * Math.PI * 2) * 58; ty = feetY - 46 + Math.cos(p1 * Math.PI * 2) * 10; tang = Math.sin(p1 * Math.PI * 4) * 20
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                var s1 = 'M' + Kit.clX(cx - 108).toFixed(1) + ' ' + Kit.clY(feetY - 56).toFixed(1) + 'C' + Kit.clX(cx - 36).toFixed(1) + ' ' + Kit.clY(feetY - 94).toFixed(1) + ' ' + Kit.clX(cx + 36).toFixed(1) + ' ' + Kit.clY(feetY - 14).toFixed(1) + ' ' + Kit.clX(cx + 108).toFixed(1) + ' ' + Kit.clY(feetY - 52).toFixed(1)
                state.legacy.strokes.push({ d: s1, color: '#c474e8', width: 5.8, opacity: 0.78 * op1 },
                    { d: s1, color: '#fce8ff', width: 2.0, opacity: 0.92 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, feetY - 48, time, bloomSpec) }
            tx = cx + Math.cos(p2 * Math.PI * 2) * 64; ty = feetY - 52 + Math.sin(p2 * Math.PI * 2) * 16; tang = Math.sin(p2 * Math.PI * 2) * 16
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var sp1 = 'M' + Kit.clX(cx - 92).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + ' ' + Kit.clX(cx + 92).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                state.legacy.strokes.push({ d: sp1, color: '#c474e8', width: 6.4, opacity: 0.76 * op2 },
                    { d: sp1, color: '#ff82b8', width: 2.6, opacity: 0.90 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx + 46, feetY - 48, time, bloomSpec) }
            tx = cx + 52; ty = feetY - 50 - Math.sin(p3 * Math.PI) * 16; tang = Math.sin(p3 * Math.PI * 2) * 14
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var c1 = 'M' + Kit.clX(cx - 104).toFixed(1) + ' ' + Kit.clY(feetY - 78).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + ' ' + Kit.clX(cx + 104).toFixed(1) + ' ' + Kit.clY(feetY - 16).toFixed(1)
                var c2 = 'M' + Kit.clX(cx + 104).toFixed(1) + ' ' + Kit.clY(feetY - 78).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + ' ' + Kit.clX(cx - 104).toFixed(1) + ' ' + Kit.clY(feetY - 16).toFixed(1)
                state.legacy.strokes.push({ d: c1, color: '#e86898', width: 5.4, opacity: 0.80 * op3 },
                    { d: c2, color: '#c474e8', width: 5.4, opacity: 0.80 * op3 },
                    { d: c1, color: '#ffe38f', width: 1.8, opacity: 0.94 * op3 })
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
