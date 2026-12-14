.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// badao 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'badao-shuangdao'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.22, rx: 14, ry: 10, speed: 50, speedAlt: 22, vyScale: 0.54, vyBias: -16, colors: ['#a87bff', '#e2c9ff', '#ffd66b', '#6c3fd1'], accent: '#ffffff', life: 0.70, lifeAlt: 0.14, kindA: 'star', kindB: 'diamond', sizeA: 3.2, sizeB: 2.8 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.46 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.44 && dancePhase < 0.66) || (dancePhase >= 0.80 && dancePhase < 0.94)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Badao '项王击鼎': crouch draw -> alternating diagonal saber sweeps -> 360 lightning windmill vault -> heavy plunge!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.18) {
            res.squash = Math.sin(Math.PI * p / 0.18) * 0.12
        } else if (p < 0.36) {
            var bd1 = (p - 0.18) / 0.18
            res.shiftX = 18 * Math.sin(Math.PI * bd1)
            res.tilt = 0.09 * Math.sin(Math.PI * bd1)
            res.liftY = 14 * Math.sin(Math.PI * bd1)
        } else if (p < 0.84) {
            var bdp = (p - 0.36) / 0.48
            if (bdp < 0.34) {
                var jbd = Rig.smooth(0, 0.34, bdp)
                res.liftY = jbd * 42
                res.squash = -0.06 * Math.sin(Math.PI * jbd)
            } else if (bdp < 0.80) {
                var hvbd = (bdp - 0.34) / 0.46
                res.liftY = 42 + Math.sin(hvbd * Math.PI * 3) * 4
                res.shiftX = Math.sin(hvbd * Math.PI * 4) * 14
                res.tilt = Math.sin(hvbd * Math.PI * 4) * 0.08
            } else {
                var dld = (bdp - 0.80) / 0.20
                res.liftY = (1 - Rig.smooth(0, 0.50, dld)) * 42
                res.squash = dld > 0.28 ? Math.sin(Math.PI * (dld - 0.28) / 0.72) * 0.14 : 0
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
        }
        return true
    }
    if (action === 'practice') {
        // Badao '雪絮刀舞' (5.6s): Act 1 松烟竹雾三连斩 -> Act 2 腾空雪絮刀墙 -> Act 3 项王裂空双浪
        var bdCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = bdCyc
        if (bdCyc < 0.34) {
            var bs = (bdCyc / 0.34) * 3
            var bi = Math.floor(bs), bu = Math.sin(Math.PI * (bs % 1))
            var bdir = bi === 1 ? -1 : 1
            res.shiftX = enter * bdir * 22 * bu
            res.liftY = enter * 16 * bu
            res.tilt = enter * bdir * 0.085 * bu
        } else if (bdCyc < 0.68) {
            var bd2 = (bdCyc - 0.34) / 0.34
            if (bd2 < 0.24) {
                res.liftY = enter * Rig.smooth(0, 0.24, bd2) * 40
            } else {
                var bdh = (bd2 - 0.24) / 0.76
                res.liftY = enter * (38 + Math.sin(bdh * Math.PI * 3) * 5)
                res.shiftX = enter * Math.sin(bdh * Math.PI * 2) * 16
                res.tilt = enter * Math.sin(bdh * Math.PI * 2) * 0.075
            }
        } else {
            var bd3 = (bdCyc - 0.68) / 0.32
            if (bd3 < 0.38) {
                var bc3 = Rig.smooth(0, 0.38, bd3)
                res.liftY = enter * (1 - bc3) * 38
                res.shiftX = enter * Kit.mix(0, -24, bc3)
                res.squash = enter * 0.14 * bc3
            } else if (bd3 < 0.78) {
                var bf3 = (bd3 - 0.38) / 0.40
                res.shiftX = enter * Kit.mix(-24, 22, Rig.smooth(0, 0.4, bf3))
                res.liftY = enter * 15 * Math.sin(Math.PI * Kit.clamp(bf3 / 0.65, 0, 1))
                res.tilt = enter * 0.09 * Math.sin(Math.PI * Kit.clamp(bf3 / 0.7, 0, 1))
            } else {
                res.shiftX = enter * Kit.mix(22, 0, Rig.smooth(0.78, 1.0, bd3))
                res.squash = enter * Math.sin(Math.PI * ((bd3 - 0.78) / 0.22)) * 0.06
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
        var bdp = kin.dancePhase
        var bdEnv = Rig.smooth(0.08, 0.18, bdp) * (1 - Rig.smooth(0.84, 0.94, bdp))
        if (bdp < 0.40) {
            target.x += (shoulder.x + sign * 48 - target.x) * bdEnv
            target.y += (shoulder.y + (left ? 8 : -10) - target.y) * bdEnv
        } else {
            target.x += (shoulder.x + sign * 52 - target.x) * bdEnv
            target.y += (shoulder.y - 6 + Math.sin(ctx.time * 16 + sign) * 10 - target.y) * bdEnv
        }
        engaged = bdEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        var bdCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (bdCyc < 0.34) {
            target.x = shoulder.x + sign * 50
            target.y = shoulder.y + Math.sin(ctx.time * 14 + (left ? 0 : Math.PI)) * 10
        } else if (bdCyc < 0.68) {
            target.x = shoulder.x + sign * 48
            target.y = shoulder.y - 14 + Math.cos(ctx.time * 16 + sign) * 8
        } else {
            target.x = shoulder.x + sign * 52
            target.y = shoulder.y + (bdCyc < 0.80 ? -18 : 12)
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
            tfront = true; tscale = 0.86
            tx = cx + (i === 0 ? -118 : 118); ty = s.groundY - 5; tang = i === 0 ? 176 : 4; tsy = i === 0 ? -1 : 1
        } else if (action === 'rest') {
            tfront = true; tscale = 0.94
            if (i === 0) { tx = cx + 52; ty = feetY - 40; tang = -14; tsy = 1 }
            else { tx = cx - 48; ty = feetY - 44; tang = -152; tsy = -1 }
        } else if (action === 'signature') {
            tfront = true; tscale = 0.98
            var p = Kit.clamp(sim.actionTime / NormalState.durations.signature, 0, 1)
            if (p < 0.18) {
                var u0 = Rig.smooth(0, 0.18, p)
                if (i === 0) { tx = cx + 52; ty = feetY - 48; tang = Kit.mix(124, -44, u0); tsy = 1 }
                else { tx = cx - 50; ty = feetY - 48; tang = Kit.mix(128, -136, u0); tsy = -1 }
            } else if (p < 0.40) {
                var u1 = (p - 0.18) / 0.22
                tx = cx + (i === 0 ? 60 : -58); ty = feetY - 44; tang = i === 0 ? Kit.mix(-44, 34, u1) : Kit.mix(-136, -214, u1); tsy = i === 0 ? 1 : -1
                if (u1 > 0.35 && state.legacy.sigStage < 1) { state.legacy.sigStage = 1; state.spawnBurst(cx + 66, feetY - 48, time, bloomSpec) }
            } else if (p < 0.84) {
                var spin = (p - 0.40) / 0.44
                var th = spin * Math.PI * 6 + (i === 1 ? Math.PI : 0)
                tx = Kit.clX(cx + Math.cos(th) * 66); ty = Kit.clY(feetY - 50 + Math.sin(th) * 20)
                tang = th * 180 / Math.PI; tsy = 1
                if (spin > 0.40 && state.legacy.sigStage < 2) { state.legacy.sigStage = 2; state.glintAt = time; state.spawnBurst(cx, feetY - 52, time, bloomSpec) }
                if (!sim.privacy) {
                    var op = Math.sin(Math.PI * Kit.clamp(spin / 0.95, 0, 1))
                    var r1 = 'M' + Kit.clX(cx - 118).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 102).toFixed(1) + ' ' + Kit.clX(cx + 118).toFixed(1) + ' ' + Kit.clY(feetY - 42).toFixed(1)
                    var r2 = 'M' + Kit.clX(cx + 112).toFixed(1) + ' ' + Kit.clY(feetY - 36).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY + 12).toFixed(1) + ' ' + Kit.clX(cx - 112).toFixed(1) + ' ' + Kit.clY(feetY - 36).toFixed(1)
                    state.legacy.strokes.push({ d: r1, color: '#9b6bff', width: 8.6, opacity: 0.78 * op },
                        { d: r1, color: '#efe6ff', width: 2.8, opacity: 0.95 * op },
                        { d: r2, color: '#6c3fd1', width: 7.4, opacity: 0.72 * op },
                        { d: r2, color: '#ffd66b', width: 2.2, opacity: 0.88 * op })
                }
            } else {
                var ret = Rig.smooth(0.84, 1.0, p)
                if (backPose) {
                    tx = Kit.mix(cx + (i === 0 ? 58 : -54), backPose.x, ret); ty = Kit.mix(feetY - 44, backPose.y, ret)
                    tang = Kit.mix(i === 0 ? 20 : 160, backPose.angleDeg, ret); tfront = ret < 0.4
                }
            }
        } else if (practicing) {
            tfront = true; tscale = 0.98
            var cyc = (sim.actionTime % 5.6) / 5.6
            if (cyc < 0.34) {
                var s3 = (cyc / 0.34) * 3, si = Math.floor(s3), su = s3 % 1
                if (motion && si !== state.legacy.shotKey) { state.legacy.shotKey = si; state.spawnBurst(cx + (si === 1 ? -60 : 60, bloomSpec), feetY - 44, time) }
                var dir = si === 1 ? -1 : 1
                tx = cx + (i === 0 ? dir * 56 : -dir * 48)
                ty = feetY - 44 + (i === 0 ? (-16 + 26 * su) : 0)
                tang = i === 0 ? (dir > 0 ? Kit.mix(-48, 30, su) : Kit.mix(-132, -210, su)) : (dir > 0 ? -156 : -24)
                tsy = i === 0 ? (dir > 0 ? 1 : -1) : 1
                if (!sim.privacy) {
                    var op1 = Math.sin(Math.PI * su)
                    var d1 = dir > 0
                        ? 'M' + Kit.clX(cx + 22).toFixed(1) + ' ' + Kit.clY(feetY - 76).toFixed(1) + 'Q' + Kit.clX(cx + 124).toFixed(1) + ' ' + Kit.clY(feetY - 44).toFixed(1) + ' ' + Kit.clX(cx + 76).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                        : 'M' + Kit.clX(cx - 22).toFixed(1) + ' ' + Kit.clY(feetY - 76).toFixed(1) + 'Q' + Kit.clX(cx - 124).toFixed(1) + ' ' + Kit.clY(feetY - 44).toFixed(1) + ' ' + Kit.clX(cx - 76).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                    state.legacy.strokes.push({ d: d1, color: '#9b6bff', width: 7.8, opacity: 0.78 * op1 },
                        { d: d1, color: '#efe6ff', width: 2.6, opacity: 0.94 * op1 })
                }
            } else if (cyc < 0.68) {
                var p2 = (cyc - 0.34) / 0.34
                var th2 = p2 * Math.PI * 4 + (i === 1 ? Math.PI : 0)
                if (motion && Math.floor(p2 * 3) + 10 !== state.legacy.shotKey) { state.legacy.shotKey = Math.floor(p2 * 3) + 10; state.spawnBurst(cx, feetY - 48, time, bloomSpec) }
                tx = cx + Math.cos(th2) * 58; ty = feetY - 48 + Math.sin(th2) * 16; tang = th2 * 180 / Math.PI; tsy = 1
                if (!sim.privacy) {
                    var op2 = Math.sin(Math.PI * p2)
                    // Violet snow-willow blade-wall pillars!
                    for (var b = -1; b <= 1; ++b) {
                        var wx = Kit.clX(cx + b * 68)
                        var wallD = 'M' + wx.toFixed(1) + ' ' + Kit.clY(feetY - 94).toFixed(1) + 'Q' + Kit.clX(wx + 8).toFixed(1) + ' ' + Kit.clY(feetY - 46).toFixed(1) + ' ' + wx.toFixed(1) + ' ' + Kit.clY(feetY - 6).toFixed(1)
                        state.legacy.strokes.push({ d: wallD, color: '#9b6bff', width: 6.2, opacity: 0.72 * op2 },
                            { d: wallD, color: '#ffffff', width: 2.0, opacity: 0.92 * op2 })
                    }
                }
            } else {
                var p3 = (cyc - 0.68) / 0.32
                if (p3 < 0.38) {
                    var pr3 = p3 / 0.38
                    tx = cx + (i === 0 ? 34 : -34); ty = feetY - 66 - 14 * pr3; tang = i === 0 ? -96 : -84; tsy = i === 0 ? 1 : -1
                } else {
                    var cl3 = Kit.clamp((p3 - 0.38) / 0.42, 0, 1)
                    if (motion && state.legacy.shotKey !== 20) { state.legacy.shotKey = 20; state.glintAt = time; state.spawnBurst(cx + 58, feetY - 32, time, bloomSpec) }
                    tx = cx + (i === 0 ? Kit.mix(34, 72, cl3) : Kit.mix(-34, -72, cl3)); ty = feetY - 78 + 50 * cl3
                    tang = i === 0 ? Kit.mix(-96, 28, cl3) : Kit.mix(-84, -208, cl3); tsy = i === 0 ? 1 : -1
                    if (!sim.privacy) {
                        var op3 = Math.sin(Math.PI * cl3)
                        var sl1 = 'M' + Kit.clX(cx - 118).toFixed(1) + ' ' + Kit.clY(feetY - 82).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 38).toFixed(1) + ' ' + Kit.clX(cx + 118).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                        var sl2 = 'M' + Kit.clX(cx + 118).toFixed(1) + ' ' + Kit.clY(feetY - 82).toFixed(1) + 'Q' + Kit.clX(cx).toFixed(1) + ' ' + Kit.clY(feetY - 38).toFixed(1) + ' ' + Kit.clX(cx - 118).toFixed(1) + ' ' + Kit.clY(feetY - 12).toFixed(1)
                        state.legacy.strokes.push({ d: sl1, color: '#9b6bff', width: 8.8, opacity: 0.78 * op3 },
                            { d: sl1, color: '#ffd66b', width: 2.8, opacity: 0.94 * op3 },
                            { d: sl2, color: '#7a45e6', width: 7.4, opacity: 0.74 * op3 })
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
