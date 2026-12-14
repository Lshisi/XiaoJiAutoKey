.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// daozong 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'daozong-hengdao'
var dustAt = 0.66
var bloomSpec = { count: 9,  phase: 0.10, rx: 14, ry: 8,  speed: 52, speedAlt: 24, vyScale: 0.46, vyBias: -14, colors: ['#5998ff', '#e3f2ff', '#ffd66b', '#2653a3'], accent: '#ffffff', life: 0.64, lifeAlt: 0.12, kindA: 'diamond', kindB: 'star', sizeA: 3.2, sizeB: 2.7 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.36 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.46 && dancePhase < 0.66) || (dancePhase >= 0.78 && dancePhase < 0.94)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Daozong '孤锋破浪': crouched iaido draw left -> supersonic iai dash right -> crisp sheath freeze!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.24) {
            var dzc = Rig.smooth(0, 0.24, p)
            res.shiftX = -38 * dzc
            res.squash = 0.15 * dzc
            res.tilt = -0.10 * dzc
        } else if (p < 0.44) {
            var dzu = Rig.smooth(0.24, 0.44, p)
            res.shiftX = Kit.mix(-38, 44, dzu)
            res.liftY = Math.sin(Math.PI * dzu) * 22
            res.tilt = 0.11 * Math.sin(Math.PI * dzu)
        } else if (p < 0.84) {
            var dz2 = (p - 0.44) / 0.40
            if (dz2 < 0.45) {
                var jdz = dz2 / 0.45
                res.shiftX = Kit.mix(44, 18, Rig.smooth(0, 1, jdz))
                res.liftY = Math.sin(Math.PI * jdz) * 38
                res.tilt = -0.07 * Math.sin(Math.PI * jdz)
            } else {
                var rdz = (dz2 - 0.45) / 0.55
                res.shiftX = Kit.mix(18, 0, Rig.smooth(0, 1, rdz))
                res.squash = rdz < 0.45 ? Math.sin(Math.PI * rdz / 0.45) * 0.11 : 0
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.04
        }
        return true
    }
    if (action === 'practice') {
        // Daozong '决云断浪' (5.6s): Act 1 行云双斩 -> Act 2 游风旋刀跃空 -> Act 3 孤锋居合横贯全屏
        var dzCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = dzCyc
        if (dzCyc < 0.34) {
            var dzs = (dzCyc / 0.34) * 2
            var dzi = Math.floor(dzs), dzu = dzs % 1
            res.shiftX = enter * (dzi === 0 ? Kit.mix(-20, 26, dzu) : Kit.mix(26, -24, dzu))
            res.liftY = enter * 16 * Math.sin(Math.PI * dzu)
            res.tilt = enter * (dzi === 0 ? 0.09 : -0.09) * Math.sin(Math.PI * dzu)
        } else if (dzCyc < 0.68) {
            var dz2p = (dzCyc - 0.34) / 0.34
            res.liftY = enter * (14 + Math.sin(Math.PI * dz2p) * 34)
            res.shiftX = enter * Math.sin(dz2p * Math.PI * 2) * 14
            res.tilt = enter * Math.cos(dz2p * Math.PI * 2) * 0.075
        } else {
            var dz3p = (dzCyc - 0.68) / 0.32
            if (dz3p < 0.36) {
                var dc3 = Rig.smooth(0, 0.36, dz3p)
                res.shiftX = enter * Kit.mix(0, -38, dc3)
                res.squash = enter * 0.14 * dc3
                res.tilt = enter * -0.09 * dc3
            } else if (dz3p < 0.72) {
                var df3 = (dz3p - 0.36) / 0.36
                res.shiftX = enter * Kit.mix(-38, 36, Rig.smooth(0, 0.45, df3))
                res.liftY = enter * 16 * Math.sin(Math.PI * df3)
                res.tilt = enter * 0.10 * Math.sin(Math.PI * df3)
            } else {
                res.shiftX = enter * Kit.mix(36, 0, Rig.smooth(0.72, 1.0, dz3p))
                res.squash = enter * Math.sin(Math.PI * ((dz3p - 0.72) / 0.28)) * 0.06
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
        var dzp = kin.dancePhase
        var dzEnv = Rig.smooth(0.08, 0.18, dzp) * (1 - Rig.smooth(0.84, 0.94, dzp))
        if (dzp < 0.24) {
            target.x += (shoulder.x + (left ? -40 : 28) - target.x) * dzEnv
            target.y += (shoulder.y + 8 - target.y) * dzEnv
        } else {
            target.x += (shoulder.x + (left ? -36 : 56) - target.x) * dzEnv
            target.y += (shoulder.y + (left ? 8 : -6) - target.y) * dzEnv
        }
        engaged = dzEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var dzCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (dzCyc < 0.34) {
            target.x = shoulder.x + sign * 52
            target.y = shoulder.y - 4 + Math.sin(ctx.time * 15) * 10
        } else if (dzCyc < 0.68) {
            target.x = shoulder.x + sign * 46
            target.y = shoulder.y - 12
        } else {
            target.x = shoulder.x + (left ? -38 : (dzCyc < 0.80 ? 28 : 56))
            target.y = shoulder.y + (dzCyc < 0.80 ? 8 : -4)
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
        tfront = true; tx = cx - 118; ty = s.groundY - 5; tang = 178; tscale = 0.86
    } else if (action === 'rest') {
        tfront = true; tx = cx + 48; ty = feetY - 38; tang = -14 + Math.sin(time * 1.4) * 2; tscale = 0.94
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
        if (p < 0.24) {
            var u0 = Rig.smooth(0, 0.24, p)
            tx = cx - 34; ty = feetY - 40; tang = Kit.mix(-128, -172, u0)
        } else if (p < 0.46) {
            var u1 = (p - 0.24) / 0.22
            tx = cx + 64; ty = feetY - 52; tang = Kit.mix(-172, 4, u1)
            if (u1 > 0.35 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.glintAt = time; state.spawnBurst(cx + 68, feetY - 46, time, bloomSpec) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u1)
                var issen = 'M' + Kit.clX(cx - 122).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'L' + Kit.clX(cx + 122).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1)
                var issen2 = 'M' + Kit.clX(cx - 98).toFixed(1) + ' ' + Kit.clY(feetY - 64).toFixed(1) + 'L' + Kit.clX(cx + 108).toFixed(1) + ' ' + Kit.clY(feetY - 26).toFixed(1)
                state.legacy.strokes.push({ d: issen, color: '#4a85e8', width: 8.6, opacity: 0.82 * op },
                    { d: issen, color: '#ffffff', width: 2.8, opacity: 0.98 * op },
                    { d: issen2, color: '#e3f1ff', width: 2.4, opacity: 0.86 * op })
            }
        } else if (p < 0.84) {
            var u2 = (p - 0.46) / 0.38
            tx = cx + 48; ty = feetY - 52; tang = Kit.mix(16, -34, Rig.smooth(0, 0.4, u2))
            if (u2 > 0.30 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.spawnBurst(cx + 50, feetY - 54, time, bloomSpec) }
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * Kit.clamp(u2 / 0.85, 0, 1))
                var sl = 'M' + Kit.clX(cx - 88).toFixed(1) + ' ' + Kit.clY(feetY - 22).toFixed(1) + 'Q' + Kit.clX(cx + 16).toFixed(1) + ' ' + Kit.clY(feetY - 82).toFixed(1) + ' ' + Kit.clX(cx + 114).toFixed(1) + ' ' + Kit.clY(feetY - 24).toFixed(1)
                state.legacy.strokes.push({ d: sl, color: '#4a85e8', width: 6.4, opacity: 0.74 * op2 },
                    { d: sl, color: '#e3f1ff', width: 2.2, opacity: 0.92 * op2 })
            }
        } else {
            var ret = Rig.smooth(0.84, 1.0, p)
            if (backPose) { tx = Kit.mix(cx + 46, backPose.x, ret); ty = Kit.mix(feetY - 46, backPose.y, ret); tang = Kit.mix(-34, backPose.angleDeg, ret); tfront = ret < 0.40 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.98
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            var si = Math.floor(p1 * 2), su = p1 * 2 - si
            if (motion && si !== state.legacy.shotKey) { state.legacy.shotKey = si; state.spawnBurst(cx + (si === 0 ? 52 : -52, bloomSpec), feetY - 46, time) }
            tx = cx + (si === 0 ? 58 : -58); ty = feetY - 46; tang = si === 0 ? Kit.mix(-50, 24, su) : Kit.mix(-130, -204, su)
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * su)
                var d1 = si === 0
                    ? 'M' + Kit.clX(cx - 24).toFixed(1) + ' ' + Kit.clY(feetY - 76).toFixed(1) + 'L' + Kit.clX(cx + 118).toFixed(1) + ' ' + Kit.clY(feetY - 18).toFixed(1)
                    : 'M' + Kit.clX(cx + 24).toFixed(1) + ' ' + Kit.clY(feetY - 76).toFixed(1) + 'L' + Kit.clX(cx - 118).toFixed(1) + ' ' + Kit.clY(feetY - 18).toFixed(1)
                state.legacy.strokes.push({ d: d1, color: '#4a85e8', width: 7.4, opacity: 0.78 * op1 },
                    { d: d1, color: '#ffffff', width: 2.4, opacity: 0.95 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, feetY - 50, time, bloomSpec) }
            var th2 = p2 * Math.PI * 4
            tx = cx + Math.cos(th2) * 58; ty = feetY - 50 + Math.sin(th2) * 14; tang = th2 * 180 / Math.PI
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var v1 = 'M' + Kit.clX(cx - 104).toFixed(1) + ' ' + Kit.clY(feetY - 50).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 94).toFixed(1) + ' ' + Kit.clX(cx + 104).toFixed(1) + ' ' + Kit.clY(feetY - 50).toFixed(1)
                state.legacy.strokes.push({ d: v1, color: '#4a85e8', width: 6.0, opacity: 0.76 * op2 },
                    { d: v1, color: '#e3f1ff', width: 2.2, opacity: 0.92 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (p3 < 0.36) {
                tx = cx - 32; ty = feetY - 36; tang = -172
            } else {
                var df3 = Kit.clamp((p3 - 0.36) / 0.42, 0, 1)
                if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx + 68, feetY - 42, time, bloomSpec) }
                tx = cx + 60; ty = feetY - 54; tang = Kit.mix(-172, -4, df3)
                if (!sim.privacy) {
                    var op3 = Math.sin(Math.PI * df3)
                    var full = 'M' + Kit.clX(cx - 126).toFixed(1) + ' ' + Kit.clY(feetY - 44).toFixed(1) + 'L' + Kit.clX(cx + 126).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1)
                    state.legacy.strokes.push({ d: full, color: '#4a85e8', width: 9.2, opacity: 0.82 * op3 },
                        { d: full, color: '#ffffff', width: 3.0, opacity: 0.98 * op3 })
                }
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 22 : 12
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
