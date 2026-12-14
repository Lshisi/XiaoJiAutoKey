.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// wanling 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'wanling-changgong'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.16, rx: 13, ry: 9,  speed: 48, speedAlt: 20, vyScale: 0.52, vyBias: -16, colors: ['#f0b840', '#7edb78', '#fff5cc', '#b8761a'], accent: '#fffbe6', life: 0.74, lifeAlt: 0.14, kind: function(i) { return i % 3 === 0 ? 'petal' : 'star' }, sizeA: 3.1, sizeB: 2.7 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.36 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.48 && dancePhase < 0.66) || (dancePhase >= 0.80 && dancePhase < 0.94)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Wanling '白羽流星': shift left & draw bow -> acrobatic triple-shot recoil hop -> settle!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.20) {
            var wlc = Rig.smooth(0, 0.20, p)
            res.shiftX = -34 * wlc
            res.squash = 0.11 * wlc
            res.tilt = -0.07 * wlc
        } else if (p < 0.52) {
            var wls = (p - 0.20) / 0.32
            var rhp = Math.abs(Math.sin(wls * Math.PI * 3))
            res.shiftX = -38 - rhp * 6
            res.liftY = rhp * 12
            res.tilt = -0.05 - rhp * 0.04
        } else if (p < 0.84) {
            var wlb = (p - 0.52) / 0.32
            if (wlb < 0.55) {
                var hw = wlb / 0.55
                res.shiftX = Kit.mix(-38, -24, hw)
                res.liftY = Math.sin(Math.PI * hw) * 40
                res.tilt = -0.05 * Math.sin(Math.PI * hw)
            } else {
                var dw = (wlb - 0.55) / 0.45
                res.shiftX = Kit.mix(-24, 0, Rig.smooth(0, 1, dw))
                res.squash = Math.sin(Math.PI * dw) * 0.11
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
        }
        return true
    }
    if (action === 'practice') {
        // Wanling '引弓逐影' (5.6s): Act 1 劲风三连射 -> Act 2 游雾飞空箭雨 -> Act 3 朝仪万汇贯日一箭
        var wlCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = wlCyc
        if (wlCyc < 0.34) {
            var wla1 = wlCyc / 0.34
            res.shiftX = enter * Kit.mix(0, -34, Rig.smooth(0, 0.22, wla1))
            res.liftY = enter * Math.abs(Math.sin(wla1 * Math.PI * 3)) * 10
            res.tilt = enter * -0.05
        } else if (wlCyc < 0.68) {
            var wla2 = (wlCyc - 0.34) / 0.34
            res.liftY = enter * (12 + Math.sin(Math.PI * wla2) * 34)
            res.shiftX = enter * Kit.mix(-34, 8, Math.sin(Math.PI * wla2))
            res.tilt = enter * Math.sin(wla2 * Math.PI * 2) * 0.07
        } else {
            var wla3 = (wlCyc - 0.68) / 0.32
            if (wla3 < 0.42) {
                var wc3 = Rig.smooth(0, 0.42, wla3)
                res.shiftX = enter * Kit.mix(0, -40, wc3)
                res.squash = enter * 0.13 * wc3
                res.tilt = enter * -0.08 * wc3
            } else if (wla3 < 0.80) {
                var wf3 = (wla3 - 0.42) / 0.38
                res.shiftX = enter * Kit.mix(-40, -28, Rig.smooth(0, 0.3, wf3))
                res.liftY = enter * 14 * Math.sin(Math.PI * wf3)
                res.tilt = enter * 0.05 * Math.sin(Math.PI * wf3)
            } else {
                res.shiftX = enter * Kit.mix(-28, 0, Rig.smooth(0.80, 1.0, wla3))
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
        var wlp = kin.dancePhase
        var wlEnv = Rig.smooth(0.08, 0.18, wlp) * (1 - Rig.smooth(0.84, 0.94, wlp))
        target.x += (shoulder.x + (left ? -22 : 54) - target.x) * wlEnv
        target.y += (shoulder.y + (left ? -4 : -6 + Math.sin(ctx.time * 14) * 5) - target.y) * wlEnv
        engaged = wlEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var wlCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (wlCyc < 0.68) {
            target.x = shoulder.x + (left ? -22 : 54)
            target.y = shoulder.y - 6 + Math.sin(ctx.time * 12) * 6
        } else {
            target.x = shoulder.x + (left ? -24 : 58)
            target.y = shoulder.y - 6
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
        tfront = true; tx = cx - 106; ty = s.groundY - 8; tang = 92; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 44; ty = feetY - 46; tang = 8 + Math.sin(time * 1.4) * 3; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
        if (p < 0.84) {
            var u = p / 0.84
            tx = cx + 52; ty = feetY - 50; tang = -6 + Math.sin(u * Math.PI * 4) * 12
            if (u > 0.24 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.glintAt = time; state.spawnBurst(cx + 64, feetY - 50, time, bloomSpec) }
            if (u > 0.54 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.spawnBurst(cx + 88, feetY - 56, time, bloomSpec) }
            if (!sim.privacy && u > 0.18) {
                var sp = (u - 0.18) / 0.66
                var op = Math.sin(Math.PI * Kit.clamp(sp, 0, 1))
                // 3 blazing golden-jade meteor arrow trajectories fanning RIGHT!
                for (var a = -1; a <= 1; ++a) {
                    var ax0 = Kit.clX(cx + 58), ay0 = Kit.clY(feetY - 50)
                    var ax1 = Kit.clX(cx + 188), ay1 = Kit.clY(feetY - 52 + a * 26)
                    var ad = 'M' + ax0.toFixed(1) + ' ' + ay0.toFixed(1) + 'L' + ax1.toFixed(1) + ' ' + ay1.toFixed(1)
                    state.legacy.strokes.push({ d: ad, color: a === 0 ? '#ffd66b' : '#e0a938', width: a === 0 ? 7.2 : 4.8, opacity: 0.84 * op },
                        { d: ad, color: '#fff5cc', width: 2.0, opacity: 0.96 * op })
                }
            }
        } else {
            var ret = Rig.smooth(0.84, 1.0, p)
            if (backPose) { tx = Kit.mix(cx + 42, backPose.x, ret); ty = Kit.mix(feetY - 48, backPose.y, ret); tang = Kit.mix(-8, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.98
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            var si = Math.floor(p1 * 3), su = p1 * 3 - si
            if (motion && si !== state.legacy.shotKey) { state.legacy.shotKey = si; state.spawnBurst(cx + 62, feetY - 48, time, bloomSpec) }
            tx = cx + 52; ty = feetY - 48; tang = -14 + si * 10
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * su)
                var dy = (si - 1) * 26
                var shot = 'M' + Kit.clX(cx + 56).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'L' + Kit.clX(cx + 184).toFixed(1) + ' ' + Kit.clY(feetY - 48 + dy).toFixed(1)
                state.legacy.strokes.push({ d: shot, color: '#e0a938', width: 6.4, opacity: 0.82 * op1 },
                    { d: shot, color: '#7edb78', width: 2.2, opacity: 0.94 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx + 28, feetY - 42, time, bloomSpec) }
            tx = cx + 44; ty = feetY - 46; tang = 32
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                for (var r = -1; r <= 1; ++r) {
                    var rx0 = Kit.clX(cx + 20 + r * 36), rx1 = Kit.clX(cx + 56 + r * 44)
                    var rain = 'M' + rx0.toFixed(1) + ' ' + Kit.clY(feetY - 78).toFixed(1) + 'L' + rx1.toFixed(1) + ' ' + Kit.clY(feetY - 4).toFixed(1)
                    state.legacy.strokes.push({ d: rain, color: '#e0a938', width: 5.4, opacity: 0.80 * op2 },
                        { d: rain, color: '#fff5cc', width: 2.0, opacity: 0.94 * op2 })
                }
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (p3 < 0.42) {
                tx = cx + 48; ty = feetY - 46; tang = -6
            } else {
                var sh3 = Kit.clamp((p3 - 0.42) / 0.40, 0, 1)
                if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx + 76, feetY - 48, time, bloomSpec) }
                tx = cx + 56; ty = feetY - 48; tang = Kit.mix(-6, -16, sh3)
                if (!sim.privacy) {
                    var op3 = Math.sin(Math.PI * sh3)
                    var pierc = 'M' + Kit.clX(cx + 42).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'L' + Kit.clX(cx + 208).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1)
                    var ribbon = 'M' + Kit.clX(cx + 48).toFixed(1) + ' ' + Kit.clY(feetY - 62).toFixed(1) + 'Q' + Kit.clX(cx + 124).toFixed(1) + ' ' + Kit.clY(feetY - 34).toFixed(1) + ' ' + Kit.clX(cx + 200).toFixed(1) + ' ' + Kit.clY(feetY - 56).toFixed(1)
                    state.legacy.strokes.push({ d: pierc, color: '#e0a938', width: 8.8, opacity: 0.86 * op3 },
                        { d: pierc, color: '#ffffff', width: 2.8, opacity: 0.98 * op3 },
                        { d: ribbon, color: '#7edb78', width: 3.4, opacity: 0.84 * op3 })
                }
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 20 : 11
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
