.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// cangyun 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'cangyun-dundao'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.18, rx: 14, ry: 10, speed: 48, speedAlt: 22, vyScale: 0.52, vyBias: -14, colors: ['#d9483b', '#ff8c42', '#ffd166', '#9ea6b8'], accent: '#fff3db', life: 0.68, lifeAlt: 0.12, kindA: 'diamond', kindB: 'star', sizeA: 3.1, sizeB: 2.9 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.58 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.48 && dancePhase < 0.66) || (dancePhase >= 0.82 && dancePhase < 0.94)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Cangyun '盾飞斩绝': crouch behind shield -> shift left hurling flying shield -> leap & cleave modao -> heavy stamp!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.18) {
            res.squash = Math.sin(Math.PI * p / 0.18) * 0.13
            res.shiftX = -10 * Rig.smooth(0, 0.18, p)
        } else if (p < 0.44) {
            var s1c = (p - 0.18) / 0.26
            res.shiftX = Kit.mix(-10, -34, Rig.smooth(0, 0.40, s1c))
            res.tilt = -0.08 * Math.sin(Math.PI * s1c)
            res.liftY = 12 * Math.sin(Math.PI * s1c)
        } else if (p < 0.84) {
            var s2c = (p - 0.44) / 0.40
            if (s2c < 0.42) {
                var jc = Rig.smooth(0, 0.42, s2c)
                res.shiftX = Kit.mix(-34, 18, jc)
                res.liftY = Math.sin(Math.PI * jc) * 44
                res.tilt = 0.09 * Math.sin(Math.PI * jc)
                res.squash = -0.06 * Math.sin(Math.PI * jc)
            } else if (s2c < 0.78) {
                var clc = (s2c - 0.42) / 0.36
                res.shiftX = Kit.mix(18, 0, Rig.smooth(0, 1, clc))
                res.squash = Math.sin(Math.PI * clc) * 0.14
                res.tilt = -0.05 * Math.sin(Math.PI * clc)
            } else {
                res.squash = Math.sin(Math.PI * ((s2c - 0.78) / 0.22)) * 0.08
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
        }
        return true
    }
    if (action === 'practice') {
        // Cangyun '擎盾斩刀' (5.6s): Act 1 盾立盾压(0..0.34) -> Act 2 绝刀飞盾跃击(0.34..0.68) -> Act 3 血怒破阵重劈(0.68..1.00)
        var cyCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = cyCyc
        if (cyCyc < 0.34) {
            var ac1 = cyCyc / 0.34
            var bash = Math.floor(ac1 * 2)
            var bp = ac1 * 2 - bash
            res.shiftX = enter * (bash === 0 ? -24 : Kit.mix(-24, 14, Rig.smooth(0.2, 0.7, bp)))
            res.squash = enter * (0.11 * Math.sin(Math.PI * bp))
            res.tilt = enter * (bash === 0 ? -0.06 : 0.08 * Math.sin(Math.PI * bp))
        } else if (cyCyc < 0.68) {
            var ac2 = (cyCyc - 0.34) / 0.34
            if (ac2 < 0.24) {
                var jc2 = Rig.smooth(0, 0.24, ac2)
                res.liftY = enter * jc2 * 38
                res.squash = enter * (-0.06 * Math.sin(Math.PI * jc2))
            } else {
                var hvc2 = (ac2 - 0.24) / 0.76
                res.liftY = enter * (36 + Math.sin(hvc2 * Math.PI * 2) * 6)
                res.shiftX = enter * Math.sin(hvc2 * Math.PI * 2) * 18
                res.tilt = enter * Math.sin(hvc2 * Math.PI * 2) * 0.075
            }
        } else {
            var ac3 = (cyCyc - 0.68) / 0.32
            if (ac3 < 0.40) {
                var cc3 = Rig.smooth(0, 0.40, ac3)
                res.liftY = enter * (1 - cc3) * 36
                res.shiftX = enter * Kit.mix(0, -26, cc3)
                res.squash = enter * 0.15 * cc3
            } else if (ac3 < 0.78) {
                var fc3 = (ac3 - 0.40) / 0.38
                res.shiftX = enter * Kit.mix(-26, 20, Rig.smooth(0, 0.4, fc3))
                res.liftY = enter * 16 * Math.sin(Math.PI * Kit.clamp(fc3 / 0.65, 0, 1))
                res.tilt = enter * 0.09 * Math.sin(Math.PI * Kit.clamp(fc3 / 0.7, 0, 1))
                res.squash = enter * (fc3 > 0.35 ? Math.sin(Math.PI * (fc3 - 0.35) / 0.65) * 0.13 : 0)
            } else {
                var rc3 = Rig.smooth(0.78, 1.0, ac3)
                res.shiftX = enter * Kit.mix(20, 0, rc3)
                res.squash = enter * Math.sin(Math.PI * rc3) * 0.06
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
        var cyp = kin.dancePhase
        var cyEnv = Rig.smooth(0.08, 0.18, cyp) * (1 - Rig.smooth(0.84, 0.94, cyp))
        if (cyp < 0.48) {
            target.x += (shoulder.x + (left ? -46 : 42) - target.x) * cyEnv
            target.y += (shoulder.y + (left ? 4 : -8) - target.y) * cyEnv
        } else if (cyp < 0.66) {
            target.x += (shoulder.x + sign * 42 - target.x) * cyEnv
            target.y += (shoulder.y - 18 - target.y) * cyEnv
        } else {
            target.x += (shoulder.x + (left ? -44 : 56) - target.x) * cyEnv
            target.y += (shoulder.y + (left ? 6 : 12) - target.y) * cyEnv
        }
        engaged = cyEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var cyCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (cyCyc < 0.34) {
            target.x = shoulder.x + (left ? -46 : 48)
            target.y = shoulder.y + (left ? 2 : -4)
        } else if (cyCyc < 0.68) {
            target.x = shoulder.x + sign * 46
            target.y = shoulder.y - 14 + Math.sin(ctx.time * 12) * 8
        } else if (cyCyc < 0.80) {
            target.x = shoulder.x + (left ? -44 : 26)
            target.y = shoulder.y - 18
        } else {
            target.x = shoulder.x + (left ? -46 : 56)
            target.y = shoulder.y + (left ? 4 : 12)
        }
        engaged = true
        return engaged
    }
    return null
}

function stepProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var parts = Kit.kitPropParts(kit)
    var results = []
    state.legacy.strokes = []
    var flyingShield = (action === 'signature' || practicing) && !sim.privacy

    for (var i = 0; i < Math.min(2, parts.length); ++i) {
        var part = parts[i], pr = art.rects[part]
        if (!pr) continue
        var pw = pr[2] * art.scale, ph = pr[3] * art.scale
        var slot = state.propSlots[i]
        var backPose = backPoses && backPoses[i]
        var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
        var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
        var tsy = backPose ? (backPose.scaleY < 0 ? -1 : 1) : 1
        var tfront = false, docked = false

        if (action === 'sleep') {
            tfront = true
            tscale = 0.90
            if (i === 0) {
                tx = cx - 110; ty = s.groundY - 14; tang = -12
            } else {
                tx = cx + 108; ty = s.groundY - 5; tang = 4
            }
        } else if (action === 'rest') {
            tfront = true; tscale = 0.94
            if (i === 0) {
                tx = cx - 44; ty = feetY - 38; tang = -8 + Math.sin(time * 1.4) * 3
            } else {
                tx = cx + 48; ty = feetY - 38; tang = -38 + Math.sin(time * 1.4) * 2
            }
        } else if (action === 'signature') {
            tfront = true; tscale = 0.96
            var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
            if (p < 0.18) {
                var u0 = Rig.smooth(0, 0.18, p)
                if (i === 0) { tx = cx - 36; ty = feetY - 38; tang = -6 }
                else { tx = cx + 46; ty = feetY - 40 - 14 * u0; tang = Kit.mix(128, -42, u0) }
                if (u0 > 0.45 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.glintAt = time }
            } else if (p < 0.48) {
                var f1 = (p - 0.18) / 0.30
                var arc = Math.sin(Math.PI * f1)
                if (i === 0) {
                    tx = Kit.clX(cx + Kit.mix(-24, 152, Math.sin(Math.PI * f1 * 0.92)))
                    ty = feetY - 44 - arc * 26
                    tang = f1 * 720
                    if (state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.spawnBurst(cx + 84, feetY - 52, time, bloomSpec) }
                } else {
                    tx = cx + 48; ty = feetY - 46; tang = -52
                }
                if (flyingShield && f1 > 0.08) {
                    var swx = Kit.clamp(cx + 148 * Math.sin(Math.PI * f1 * 0.92), cx + 10, 434)
                    var dArc = 'M' + Kit.clX(cx - 12).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + 'Q' + Kit.clX(Kit.mix(cx, swx, 0.55)).toFixed(1) + ' ' + Kit.clY(feetY - 82).toFixed(1) + ' ' + Kit.clX(swx).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1)
                    state.legacy.strokes.push({ d: dArc, color: '#d9534f', width: 6.5, opacity: 0.72 * Math.sin(Math.PI * f1) },
                        { d: dArc, color: '#ffd166', width: 2.2, opacity: 0.92 * Math.sin(Math.PI * f1) })
                }
            } else if (p < 0.84) {
                var c2 = (p - 0.48) / 0.36
                if (i === 0) {
                    tx = cx - 44; ty = feetY - 38; tang = -10
                } else {
                    if (c2 < 0.40) {
                        var up = Rig.smooth(0, 0.40, c2)
                        tx = cx + Kit.mix(48, 20, up); ty = feetY - 52 - 30 * up; tang = Kit.mix(-52, -112, up)
                    } else {
                        var clv = Kit.clamp((c2 - 0.40) / 0.36, 0, 1)
                        tx = cx + Kit.mix(20, 62, clv); ty = feetY - 82 + 52 * clv; tang = Kit.mix(-112, 24, clv)
                        if (clv > 0.45 && state.legacy.sigStage < 3) { state.legacy.sigStage = 3; state.glintAt = time; state.spawnBurst(cx + 78, feetY - 26, time, bloomSpec) }
                    }
                }
                if (flyingShield && c2 > 0.38 && c2 < 0.94) {
                    var cvOp = Math.sin(Math.PI * Kit.clamp((c2 - 0.38) / 0.56, 0, 1))
                    var slashD = 'M' + Kit.clX(cx + 12).toFixed(1) + ' ' + Kit.clY(feetY - 96).toFixed(1) + 'Q' + Kit.clX(cx + 114).toFixed(1) + ' ' + Kit.clY(feetY - 58).toFixed(1) + ' ' + Kit.clX(cx + 76).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                    state.legacy.strokes.push({ d: slashD, color: '#b73538', width: 9.0, opacity: 0.78 * cvOp },
                        { d: slashD, color: '#ffe5a3', width: 3.0, opacity: 0.96 * cvOp })
                }
            } else {
                var ret = Rig.smooth(0.84, 1.0, p)
                if (backPose) {
                    tx = Kit.mix(cx - 44, backPose.x, ret); ty = Kit.mix(feetY - 38, backPose.y, ret)
                    tang = Kit.mix(-10, backPose.angleDeg, ret); tfront = ret < 0.38
                }
            }
        } else if (practicing) {
            tfront = true; tscale = 0.96
            var cyc = (sim.actionTime % 5.6) / 5.6
            if (cyc < 0.34) {
                var p1 = cyc / 0.34
                var sKey = Math.floor(p1 * 2), sp1 = p1 * 2 - sKey
                if (motion && sKey !== state.legacy.shotKey) { state.legacy.shotKey = sKey; state.spawnBurst(cx + 38, feetY - 40, time, bloomSpec) }
                if (i === 0) {
                    tx = cx + (sKey === 0 ? -42 : 48 * Math.sin(Math.PI * sp1))
                    ty = feetY - 38; tang = sKey === 0 ? -8 : 12 * Math.sin(Math.PI * sp1)
                } else {
                    tx = cx + (sKey === 0 ? -52 : 58); ty = feetY - 36; tang = sKey === 0 ? -42 : Kit.mix(-75, 22, sp1)
                }
                if (!sim.privacy) {
                    var op1 = Math.sin(Math.PI * sp1)
                    var d1 = sKey === 0
                        ? 'M' + Kit.clX(cx - 56).toFixed(1) + ' ' + Kit.clY(feetY - 62).toFixed(1) + 'Q' + Kit.clX(cx - 88).toFixed(1) + ' ' + Kit.clY(feetY - 38).toFixed(1) + ' ' + Kit.clX(cx - 54).toFixed(1) + ' ' + Kit.clY(feetY - 16).toFixed(1)
                        : 'M' + Kit.clX(cx + 36).toFixed(1) + ' ' + Kit.clY(feetY - 78).toFixed(1) + 'Q' + Kit.clX(cx + 124).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + ' ' + Kit.clX(cx + 88).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                    state.legacy.strokes.push({ d: d1, color: '#d9534f', width: 7.4, opacity: 0.78 * op1 },
                        { d: d1, color: '#ffd166', width: 2.6, opacity: 0.94 * op1 })
                }
            } else if (cyc < 0.68) {
                var p2 = (cyc - 0.34) / 0.34
                var orb = p2 * Math.PI * 2
                if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, feetY - 42, time, bloomSpec) }
                if (i === 0) {
                    tx = Kit.clX(cx + Math.cos(orb) * 96); ty = Kit.clY(feetY - 48 + Math.sin(orb) * 28); tang = p2 * 720
                } else {
                    tx = cx + 52; ty = feetY - 48 + Math.sin(orb * 2) * 14; tang = -28 + Math.cos(orb * 2) * 44
                }
                if (!sim.privacy) {
                    var op2 = Math.sin(Math.PI * p2)
                    var d2 = 'M' + Kit.clX(cx - 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 94).toFixed(1) + ' ' + Kit.clX(cx + 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1)
                    var d2b = 'M' + Kit.clX(cx + 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 4).toFixed(1) + ' ' + Kit.clX(cx - 98).toFixed(1) + ' ' + Kit.clY(feetY - 48).toFixed(1)
                    state.legacy.strokes.push({ d: d2, color: '#d9534f', width: 5.5, opacity: 0.76 * op2 },
                        { d: d2b, color: '#ffd166', width: 4.0, opacity: 0.85 * op2 })
                }
            } else {
                var p3 = (cyc - 0.68) / 0.32
                if (p3 < 0.42) {
                    var pr = p3 / 0.42
                    if (i === 0) { tx = cx - 44; ty = feetY - 40; tang = -10 }
                    else { tx = cx + Kit.mix(44, 18, pr); ty = feetY - 48 - 32 * pr; tang = Kit.mix(-32, -108, pr) }
                } else {
                    var cl3 = Kit.clamp((p3 - 0.42) / 0.38, 0, 1)
                    if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx + 68, feetY - 26, time, bloomSpec) }
                    if (i === 0) { tx = cx - 48; ty = feetY - 34; tang = -14 }
                    else { tx = cx + Kit.mix(18, 66, cl3); ty = feetY - 80 + 54 * cl3; tang = Kit.mix(-108, 22, cl3) }
                    if (!sim.privacy) {
                        var op3 = Math.sin(Math.PI * cl3)
                        var sw1 = 'M' + Kit.clX(cx + 10).toFixed(1) + ' ' + Kit.clY(feetY - 98).toFixed(1) + 'Q' + Kit.clX(cx + 128).toFixed(1) + ' ' + Kit.clY(feetY - 54).toFixed(1) + ' ' + Kit.clX(cx + 96).toFixed(1) + ' ' + Kit.clY(feetY - 8).toFixed(1)
                        var sw2 = 'M' + Kit.clX(cx - 108).toFixed(1) + ' ' + Kit.clY(feetY - 8).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 22).toFixed(1) + ' ' + Kit.clX(cx + 108).toFixed(1) + ' ' + Kit.clY(feetY - 8).toFixed(1)
                        state.legacy.strokes.push({ d: sw1, color: '#d9534f', width: 9.2, opacity: 0.80 * op3 },
                            { d: sw1, color: '#ffd166', width: 3.2, opacity: 0.96 * op3 },
                            { d: sw2, color: '#ff8c42', width: 5.5, opacity: 0.72 * op3 })
                    }
                }
            }
        } else {
            docked = true
        }

        if (!motion || !slot.init || docked) {
            slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
        } else {
            var rate = (action === 'signature' || practicing) ? 20 : 12
            var blend = Kit.approach(rate, dt)
            slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
            slot.angle = Kit.angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
        }
        results.push({
            visible: !(sim.privacy && !docked), part: part, x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: tsy * slot.scale, front: slot.front,
            glint: docked && backPose ? backPose.glint : Kit.glintIntensity(state, time),
            accent: kit.accentLight, docked: docked,
            hitRect: docked && backPose ? backPose.hitRect : Kit.makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
        })
    }
    return results
}
