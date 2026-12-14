.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// duanshi 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'duanshi-zheshan'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.20, rx: 14, ry: 10, speed: 42, speedAlt: 18, vyScale: 0.50, vyBias: -18, colors: ['#74c9f7', '#e8f9ff', '#ffe285', '#3483b8'], accent: '#ffffff', life: 0.80, lifeAlt: 0.14, kindA: 'petal', kindB: 'star', sizeA: 3.0, sizeB: 2.7 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.24 && dancePhase < 0.84) || (action === 'practice' && dancePhase >= 0.38 && dancePhase < 0.92)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Duanshi '风流云散': fan flourish sway -> breezy azure swirl hop -> cloud glide land!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
        } else if (p < 0.52) {
            var ds1 = (p - 0.16) / 0.36
            res.shiftX = Math.sin(ds1 * Math.PI * 2) * 20
            res.liftY = 12 + Math.sin(Math.PI * ds1) * 26
            res.tilt = Math.sin(ds1 * Math.PI * 2) * 0.08
        } else if (p < 0.84) {
            var ds2 = (p - 0.52) / 0.32
            res.liftY = Math.sin(Math.PI * ds2) * 32
            res.shiftX = -16 * Math.sin(Math.PI * ds2)
            res.tilt = -0.06 * Math.sin(Math.PI * ds2)
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.09
        }
        return true
    }
    if (action === 'practice') {
        // Duanshi '清风折扇' (5.6s): Act 1 断脉裁风右振扇 -> Act 2 骤风疾云浮空 -> Act 3 一阳风华云袖展开
        var dsCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = dsCyc
        if (dsCyc < 0.34) {
            var ds1p = dsCyc / 0.34
            res.shiftX = enter * Kit.mix(0, 28, Math.sin(Math.PI * ds1p))
            res.liftY = enter * Math.abs(Math.sin(ds1p * Math.PI * 2)) * 16
            res.tilt = enter * Math.sin(ds1p * Math.PI * 2) * 0.075
        } else if (dsCyc < 0.68) {
            var ds2p = (dsCyc - 0.34) / 0.34
            res.liftY = enter * (10 + Math.sin(Math.PI * ds2p) * 34)
            res.shiftX = enter * Math.sin(ds2p * Math.PI * 2) * 16
            res.tilt = enter * Math.cos(ds2p * Math.PI * 2) * 0.065
        } else {
            var ds3p = (dsCyc - 0.68) / 0.32
            res.shiftX = enter * (-16 * Math.sin(Math.PI * ds3p))
            res.liftY = enter * Math.sin(Math.PI * ds3p) * 20
            res.tilt = enter * -0.06 * Math.sin(Math.PI * ds3p)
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
        var dsp = kin.dancePhase
        var dsEnv = Rig.smooth(0.08, 0.18, dsp) * (1 - Rig.smooth(0.82, 0.94, dsp))
        target.x += (shoulder.x + sign * 44 - target.x) * dsEnv
        target.y += (shoulder.y - 8 + Math.sin(ctx.time * 12 + (left ? 0 : Math.PI)) * 10 - target.y) * dsEnv
        engaged = dsEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var dsCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (dsCyc < 0.34) {
            target.x = shoulder.x + (left ? -48 : 34)
            target.y = shoulder.y - 6 + Math.sin(ctx.time * 14) * 8
        } else if (dsCyc < 0.68) {
            target.x = shoulder.x + sign * 42
            target.y = shoulder.y - 16
        } else {
            target.x = shoulder.x + (left ? -36 : 48)
            target.y = shoulder.y - 4 + Math.cos(ctx.time * 10) * 6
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
        tfront = true; tx = cx - 112; ty = s.groundY - 10; tang = -24; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx + 44; ty = feetY - 40; tang = 22 + Math.sin(time * 1.4) * 5; tscale = 0.94
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
        if (p < 0.82) {
            var u = p / 0.82
            tx = cx + Math.sin(u * Math.PI * 2) * 54; ty = feetY - 50 - Math.sin(Math.PI * u) * 18; tang = Math.sin(u * Math.PI * 4) * 42
            if (u > 0.28 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.glintAt = time; state.spawnBurst(cx, feetY - 48, time, bloomSpec) }
            if (u > 0.62 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.spawnBurst(cx - 46, feetY - 56, time, bloomSpec) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                var cw1 = 'M' + Kit.clX(cx - 118).toFixed(1) + ' ' + Kit.clY(feetY - 64).toFixed(1) + 'C' + Kit.clX(cx - 42).toFixed(1) + ' ' + Kit.clY(feetY - 106).toFixed(1) + ' ' + Kit.clX(cx + 42).toFixed(1) + ' ' + Kit.clY(feetY + 6).toFixed(1) + ' ' + Kit.clX(cx + 118).toFixed(1) + ' ' + Kit.clY(feetY - 56).toFixed(1)
                state.legacy.strokes.push({ d: cw1, color: '#5fb7e6', width: 7.8, opacity: 0.78 * op },
                    { d: cw1, color: '#eefaff', width: 2.8, opacity: 0.94 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = Kit.mix(cx + 44, backPose.x, ret); ty = Kit.mix(feetY - 44, backPose.y, ret); tang = Kit.mix(18, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.98
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            var si = Math.floor(p1 * 2), su = p1 * 2 - si
            if (motion && si !== state.legacy.shotKey) { state.legacy.shotKey = si; state.spawnBurst(cx - 56, feetY - 50, time, bloomSpec) }
            tx = cx - 48; ty = feetY - 48; tang = -24 - Math.sin(Math.PI * su) * 34
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * su)
                var wbl = 'M' + Kit.clX(cx - 32).toFixed(1) + ' ' + Kit.clY(feetY - 72).toFixed(1) + 'Q' + Kit.clX(cx - 128).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + ' ' + Kit.clX(cx - 88).toFixed(1) + ' ' + Kit.clY(feetY - 18).toFixed(1)
                state.legacy.strokes.push({ d: wbl, color: '#5fb7e6', width: 7.4, opacity: 0.80 * op1 },
                    { d: wbl, color: '#ffffff', width: 2.6, opacity: 0.95 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, crownTop - 10, time, bloomSpec) }
            tx = cx + Math.sin(p2 * Math.PI * 2) * 36; ty = crownTop - 26; tang = Math.sin(p2 * Math.PI * 4) * 28
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var cld = 'M' + Kit.clX(cx - 104).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + ' ' + Kit.clX(cx + 104).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                state.legacy.strokes.push({ d: cld, color: '#5fb7e6', width: 6.4, opacity: 0.78 * op2 },
                    { d: cld, color: '#eefaff', width: 2.6, opacity: 0.94 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx + 50, feetY - 48, time, bloomSpec) }
            tx = cx + 48; ty = feetY - 50; tang = Kit.mix(-32, 34, p3)
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var rib = 'M' + Kit.clX(cx - 118).toFixed(1) + ' ' + Kit.clY(feetY - 38).toFixed(1) + 'C' + Kit.clX(cx - 38).toFixed(1) + ' ' + Kit.clY(feetY - 94).toFixed(1) + ' ' + Kit.clX(cx + 38).toFixed(1) + ' ' + Kit.clY(feetY + 4).toFixed(1) + ' ' + Kit.clX(cx + 118).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1)
                state.legacy.strokes.push({ d: rib, color: '#5fb7e6', width: 8.2, opacity: 0.80 * op3 },
                    { d: rib, color: '#ffe285', width: 2.6, opacity: 0.94 * op3 })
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
