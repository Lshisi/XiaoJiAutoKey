.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// lingxuege 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'lingxuege-lianren'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.19, rx: 13, ry: 9,  speed: 46, speedAlt: 22, vyScale: 0.55, vyBias: -15, colors: ['#e63946', '#ff7582', '#dce3ec', '#fff0f2'], accent: '#fff0f2', life: 0.74, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.54 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.46 && dancePhase < 0.64) || (dancePhase >= 0.78 && dancePhase < 0.93)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Lingxuege '乱天狼': assassin crouch -> R/L wide chain-whip dashes -> high aerial flipX X-slash!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.13
        } else if (p < 0.31) {
            var e1l = Math.sin(Math.PI * ((p - 0.16) / 0.15))
            res.shiftX = 34 * e1l; res.tilt = 0.14 * e1l; res.liftY = 18 * e1l
        } else if (p < 0.46) {
            var e2l = Math.sin(Math.PI * ((p - 0.31) / 0.15))
            res.shiftX = -34 * e2l; res.tilt = -0.14 * e2l; res.liftY = 20 * e2l; res.flipX = -1
        } else if (p < 0.84) {
            var bul = (p - 0.46) / 0.38
            if (bul < 0.35) {
                var jl = Rig.smooth(0, 0.35, bul)
                res.liftY = jl * 52; res.squash = -0.07 * Math.sin(Math.PI * jl)
                res.flipX = Kit.spinFlip(jl * Math.PI * 2)
            } else if (bul < 0.82) {
                var hvl = (bul - 0.35) / 0.47
                res.liftY = 52 + Math.sin(hvl * Math.PI * 2) * 5
                res.shiftX = Math.sin(hvl * Math.PI * 4) * 14
                res.tilt = Math.sin(hvl * Math.PI * 4) * 0.09
            } else {
                var dll = (bul - 0.82) / 0.18
                res.liftY = (1 - Rig.smooth(0, 0.55, dll)) * 52
                res.squash = dll > 0.30 ? Math.sin(Math.PI * (dll - 0.30) / 0.70) * 0.14 : 0
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
        }
        return true
    }
    if (action === 'practice') {
        // Lingxuege '斩无常' (5.6s 3-act): 寂洪荒甩链冲刺(0..0.34) -> 斩无常腾空spin双链轮(0.34..0.68) -> 日月吴钩合围必杀(0.68..1.00)
        var lCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = lCyc
        if (lCyc < 0.34) {
            var ls4 = (lCyc / 0.34) * Math.PI * 2
            res.shiftX = enter * Math.sin(ls4) * 40
            res.liftY = enter * Math.abs(Math.sin(ls4 * 2)) * 20
            res.tilt = enter * Math.sin(ls4) * 0.15
            res.flipX = Math.sin(ls4) < -0.25 ? -1 : 1
        } else if (lCyc < 0.68) {
            var a2l = (lCyc - 0.34) / 0.34
            res.liftY = enter * (18 + Math.sin(Math.PI * a2l) * 36)
            res.shiftX = enter * Math.sin(a2l * Math.PI * 2) * 16
            res.tilt = enter * Math.sin(a2l * Math.PI * 2) * 0.11
            res.flipX = Kit.spinFlip(a2l * Math.PI * 4)
        } else {
            var zsl = (lCyc - 0.68) / 0.32
            if (zsl < 0.38) {
                var zcl = Rig.smooth(0, 0.38, zsl)
                res.shiftX = enter * Kit.mix(0, -30, zcl)
                res.squash = enter * 0.15 * zcl
                res.tilt = enter * -0.10 * zcl
            } else if (zsl < 0.78) {
                var zfl = (zsl - 0.38) / 0.40
                var luL = Rig.smooth(0, 0.42, zfl)
                res.shiftX = enter * Kit.mix(-30, 30, luL)
                res.liftY = enter * 20 * Math.sin(Math.PI * Kit.clamp(zfl / 0.75, 0, 1))
                res.tilt = enter * 0.13 * Math.sin(Math.PI * Kit.clamp(zfl / 0.75, 0, 1))
            } else {
                res.shiftX = enter * Kit.mix(30, 0, Rig.smooth(0.78, 1.0, zsl))
                res.squash = enter * Math.sin(Math.PI * ((zsl - 0.78) / 0.22)) * 0.07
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
        // Lingxuege '乱天狼': unsheathe -> alternating chain-whip flings -> overhead cross -> crimson X-slash!
        var lxp = kin.dancePhase
        var lxEnv = Rig.smooth(0.08, 0.18, lxp) * (1 - Rig.smooth(0.84, 0.94, lxp))
        if (lxp < 0.32) {
            target.x += (shoulder.x + (vLeft ? -36 : 54) - target.x) * lxEnv
            target.y += (shoulder.y + (vLeft ? 8 : -8) - target.y) * lxEnv
        } else if (lxp < 0.46) {
            target.x += (shoulder.x + (vLeft ? -54 : 36) - target.x) * lxEnv
            target.y += (shoulder.y + (vLeft ? -8 : 8) - target.y) * lxEnv
        } else if (lxp < 0.60) {
            target.x += (shoulder.x + vSign * 42 - target.x) * lxEnv
            target.y += (shoulder.y - 20 - target.y) * lxEnv
        } else {
            target.x += (shoulder.x + vSign * 56 - target.x) * lxEnv
            target.y += (shoulder.y + 8 - target.y) * lxEnv
        }
        engaged = lxEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        // Lingxuege '斩无常': Act 1 chain-whip thrusts -> Act 2 aerial double-chain orbit -> Act 3 pullback & execution!
        var lxCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (lxCyc < 0.34) {
            var lIdx4 = Math.floor((lxCyc / 0.34) * 3)
            var whipDir = lIdx4 === 1 ? -1 : 1
            target.x = shoulder.x + vSign * (vSign === whipDir ? 54 : 36)
            target.y = shoulder.y + (vSign === whipDir ? (lIdx4 === 2 ? -14 : -4) : 8)
        } else if (lxCyc < 0.68) {
            var orbPx = ((lxCyc - 0.34) / 0.34) * Math.PI * 4
            target.x = shoulder.x + vSign * (48 + Math.sin(orbPx) * 8)
            target.y = shoulder.y - 10 + Math.cos(orbPx + (vLeft ? 0 : Math.PI)) * 12
        } else if (lxCyc < 0.80) {
            target.x = shoulder.x + vSign * 40
            target.y = shoulder.y - 18
        } else if (lxCyc < 0.93) {
            target.x = shoulder.x + vSign * 56
            target.y = shoulder.y + 8 + Math.sin(ctx.time * 18) * 5
        } else {
            target.x = shoulder.x + vSign * 44
            target.y = shoulder.y - 10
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
    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    var results = []
    state.legacy.strokes = []
    var topPassY = Math.max(s.top + 54, crownTop - 28)
    var showChain = false
    var chainTaut = false
    var chainGlowing = false

    for (var i = 0; i < 2; ++i) {
        var part = parts[Math.min(i, parts.length - 1)]
        var pr = art.rects[part]
        var pw = pr[2] * art.scale, ph = pr[3] * art.scale
        var slot = state.propSlots[i]
        var backPose = backPoses[i] || backPoses[0]
        var backSc = backPose ? backPose.scaleX : 0.92
        var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : (i === 0 ? -1 : 1)
        if (!slot.init && backPose) {
            slot.init = true
            slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
            slot.scale = backSc; slot.scaleYSign = backSy
        }
        var isRight = i === 0
        var docked = true
        var tx = backPose ? backPose.x : (cx + (isRight ? 46 : -46))
        var ty = backPose ? backPose.y : 220
        var ta = backPose ? backPose.angleDeg : (isRight ? 134 : 46)
        var tScale = backSc, tSySign = backSy, front = false, directSnap = false

        if (sim.privacy) {
            docked = true
        } else if (action === 'sleep' || sim.sleep > 0.55) {
            docked = false
            if (isRight) { tx = cx + 112; ty = s.groundY - 5; ta = 188; tSySign = -1 }
            else { tx = cx - 112; ty = s.groundY - 5; ta = -8; tSySign = 1 }
            tScale = 0.78; front = true
        } else if (action === 'signature') {
            // 凌雪阁 '乱天狼·绯链双绝'：双菱链刃出手连鞭穿刺 -> 腾空红链交织锁定 -> 绯银十字天狼斩+八芒印震地 -> 归鞘！
            docked = false
            directSnap = true
            var p = kin.dancePhase
            var rhL = Kit.gripPoint(pose, 'right', cx + 52, feetY - 112)
            var lhL = Kit.gripPoint(pose, 'left', cx - 52, feetY - 112)
            var gPt = isRight ? rhL : lhL
            showChain = p >= 0.12 && p < 0.88
            if (p < 0.18) {
                var u0 = Rig.smooth(0, 0.18, p)
                var a0 = Math.sin(Math.PI * u0)
                tx = Kit.mix(backPose.x, gPt.x + (isRight ? 28 : -28), u0) + (isRight ? 1 : -1) * a0 * 12
                ty = Kit.mix(backPose.y, gPt.y - 6, u0) - a0 * 12
                ta = Kit.mix(backPose.angleDeg, isRight ? -25 : 205, u0)
                tScale = Kit.mix(backSc, 0.92, u0); tSySign = isRight ? 1 : -1; front = u0 > 0.42
            } else if (p < 0.32) {
                var u1 = Rig.smooth(0.18, 0.32, p)
                chainTaut = true; chainGlowing = true
                if (isRight) {
                    var whip1 = Math.sin(Math.PI * u1)
                    tx = Kit.clamp(rhL.x + 32 + whip1 * 48, 44, 416); ty = rhL.y - 6 + Math.sin(u1 * Math.PI) * 8; ta = Kit.mix(-25, 25, u1)
                    tScale = 0.94; tSySign = 1; front = true
                    Kit.pushBeam(state.legacy.strokes, rhL.x + 12, rhL.y - 6, Kit.clamp(tx + 28, 40, 424), ty, '#e63946', '#fff0f2', 8.0, 0.92)
                    Kit.pushRing(state.legacy.strokes, Kit.clamp(tx + 20, 44, 416), ty, 12 + u1 * 22, 12 + u1 * 22, '#e63946', '#ffffff', 3.0, Math.sin(Math.PI * u1) * 0.90)
                    if (motion && state.legacy.sigStage < 1) {
                        state.legacy.sigStage = 1; state.glintAt = time
                        state.spawnBurst(Kit.clamp(cx + 148, 46, 420, bloomSpec), feetY - 124, time)
                    }
                } else {
                    tx = lhL.x - 24; ty = lhL.y - 4; ta = 196; tScale = 0.90; tSySign = -1; front = true
                }
            } else if (p < 0.46) {
                var u2 = Rig.smooth(0.32, 0.46, p)
                chainTaut = true; chainGlowing = true
                if (!isRight) {
                    var whip2 = Math.sin(Math.PI * u2)
                    tx = Kit.clamp(lhL.x - 32 - whip2 * 48, 44, 416); ty = lhL.y - 6 + Math.sin(u2 * Math.PI) * 8; ta = Kit.mix(205, 155, u2)
                    tScale = 0.94; tSySign = -1; front = true
                    Kit.pushBeam(state.legacy.strokes, lhL.x - 12, lhL.y - 6, Kit.clamp(tx - 28, 36, 420), ty, '#dce3ec', '#e63946', 8.0, 0.92)
                    Kit.pushRing(state.legacy.strokes, Kit.clamp(tx - 20, 44, 416), ty, 12 + u2 * 22, 12 + u2 * 22, '#dce3ec', '#e63946', 3.0, Math.sin(Math.PI * u2) * 0.90)
                    if (motion && state.legacy.sigStage < 2) {
                        state.legacy.sigStage = 2; state.glintAt = time
                        state.spawnBurst(Kit.clamp(cx - 148, 40, 420, bloomSpec), feetY - 124, time)
                    }
                } else {
                    tx = rhL.x + 24; ty = rhL.y - 4; ta = -16; tScale = 0.90; tSySign = 1; front = true
                }
            } else if (p < 0.60) {
                var u3 = Rig.smooth(0.46, 0.60, p)
                tx = Kit.mix(cx + (isRight ? 94 : -106), cx + (isRight ? 36 : -36), u3)
                ty = Kit.mix(feetY - 126, topPassY, u3)
                ta = Kit.mix(isRight ? -16 : 196, isRight ? -136 : -44, u3)
                tScale = 0.92; tSySign = isRight ? 1 : -1; front = true
                if (i === 0) {
                    var opOv = Math.sin(Math.PI * Kit.clamp(u3, 0.1, 0.95)) * 0.92
                    Kit.pushSpiralArc(state.legacy.strokes, cx, topPassY + 8, 56, 22, -2.5, -0.5, '#e63946', '#fff0f2', 6.4, opOv)
                    Kit.pushSpiralArc(state.legacy.strokes, cx, topPassY + 8, 46, 18, 0.5, 2.5, '#dce3ec', '#ffffff', 6.0, opOv)
                    Kit.pushStarburst(state.legacy.strokes, cx, topPassY + 8, 28, 10, 6, u3 * 3.0, '#e63946', 2.4, opOv * 0.88)
                }
            } else if (p < 0.84) {
                var u4 = (p - 0.60) / 0.24
                var burstU = Rig.smooth(0, 0.45, u4)
                chainTaut = true; chainGlowing = true
                tx = Kit.mix(cx + (isRight ? 36 : -36), cx + (isRight ? 124 : -124), burstU)
                ty = Kit.mix(topPassY, feetY - 112, burstU)
                ta = isRight ? Kit.mix(-136, 42, burstU) : Kit.mix(-44, 138, burstU)
                tScale = 0.94; tSySign = isRight ? 1 : -1; front = true
                if (i === 0) {
                    var xOp = 1 - Rig.smooth(0.68, 1.0, u4)
                    var reachX = Kit.clamp(u4 * 2.4, 0.15, 1)
                    Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx - 122 * reachX, 20, 440), Math.max(36, feetY - 168),
                        Kit.clamp(cx + 128 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 44), '#e63946', '#fff0f2', 9.6, 0.96 * xOp)
                    Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx + 122 * reachX, 20, 440), Math.max(36, feetY - 168),
                        Kit.clamp(cx - 128 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 44), '#dce3ec', '#e63946', 9.2, 0.94 * xOp)
                    Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 46 + u4 * 96, 12 + u4 * 24,
                        '#e63946', '#fff0f2', 5.0, 0.90 * xOp, 'rgba(230, 57, 70, 0.20)')
                    Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 28 + u4 * 60, 8 + u4 * 15,
                        '#dce3ec', '#ffffff', 3.4, 0.86 * xOp)
                    Kit.pushStarburst(state.legacy.strokes, cx, feetY - 104, 34 + u4 * 34, 13 + u4 * 10, 8, u4 * 1.4,
                        '#ffd6da', 2.8, 0.90 * xOp)
                    if (motion && state.legacy.sigStage < 3) {
                        state.legacy.sigStage = 3; state.glintAt = time
                        state.spawnBurst(cx + 114, feetY - 102, time, bloomSpec)
                        state.spawnBurst(cx - 114, feetY - 102, time, bloomSpec)
                    }
                }
            } else {
                var u5 = Rig.smooth(0.84, 1.0, p)
                tx = Kit.mix(cx + (isRight ? 124 : -124), backPose.x, u5)
                ty = Kit.mix(feetY - 112, backPose.y, u5) - Math.sin(Math.PI * u5) * 16
                ta = Kit.mix(isRight ? 42 : 138, backPose.angleDeg + (isRight ? 360 : -360), u5)
                tScale = Kit.mix(0.94, backSc, u5); tSySign = backSy; front = u5 < 0.42
            }
        } else if (practicing) {
            // 凌雪阁 '斩无常·隐链追魂' 3段链刃绝杀：
            // Act 1 (0.00..0.34): 左右双链刃连手疾甩穿刺+绯白激波光环(手联动) ->
            // Act 2 (0.34..0.68): 自转高空双链螺旋狂飙绕阵+地面血月光环 ->
            // Act 3 (0.68..1.00): 死神星轮锁定 -> 凌空处决十字银绯斩+三重阵环！
            docked = false
            directSnap = kin.dancePhase > 0.04
            showChain = true
            var cyc = kin.dancePhase || ((sim.actionTime % 5.6) / 5.6)
            var cycleNum = Math.floor(sim.actionTime / 5.6)
            var rhLP = Kit.gripPoint(pose, 'right', cx + 52, feetY - 112)
            var lhLP = Kit.gripPoint(pose, 'left', cx - 52, feetY - 112)
            if (cyc < 0.34) {
                var lSub = (cyc / 0.34) * 3
                var lIdx = Math.floor(lSub)
                var lFrac = lSub - lIdx
                var activeRight = lIdx !== 1
                var dir = activeRight ? 1 : -1
                var gP = activeRight ? rhLP : lhLP
                chainTaut = true; chainGlowing = true
                if (isRight === activeRight) {
                    var whipOut = Math.sin(Math.PI * Kit.clamp(lFrac / 0.85, 0, 1))
                    tx = Kit.clamp(gP.x + dir * (36 + whipOut * 56), 44, 416)
                    ty = gP.y - (lIdx === 2 ? 24 : 6)
                    ta = activeRight ? Kit.mix(-42, 46, Rig.smooth(0, 0.72, lFrac)) : Kit.mix(222, 134, Rig.smooth(0, 0.72, lFrac))
                    tScale = 0.94; tSySign = dir; front = true
                    var endX = Kit.clamp(tx + dir * 28, 22, 438)
                    Kit.pushBeam(state.legacy.strokes, gP.x, gP.y - 4, endX, ty,
                        '#e63946', '#fff0f2', 8.4, (1 - lFrac * 0.5) * 0.94)
                    Kit.pushRing(state.legacy.strokes, Kit.clamp(tx + dir * 18, 44, 416), ty, 12 + lFrac * 24, 12 + lFrac * 24,
                        '#ffd6da', '#ffffff', 3.0, (1 - lFrac) * 0.88)
                    if (motion && lFrac >= 0.14 && state.legacy.shotKey !== cycleNum * 20 + lIdx) {
                        state.legacy.shotKey = cycleNum * 20 + lIdx; state.glintAt = time
                        state.spawnBurst(Kit.clamp(tx + dir * 18, 44, 416, bloomSpec), ty, time)
                    }
                } else {
                    tx = (activeRight ? lhLP.x : rhLP.x) - dir * 24; ty = (activeRight ? lhLP.y : rhLP.y) - 4; ta = activeRight ? 202 : -22
                    tScale = 0.88; tSySign = -dir; front = true
                }
            } else if (cyc < 0.68) {
                var a2 = (cyc - 0.34) / 0.34
                var orbC = Math.max(s.top + 86, feetY - 128)
                var orbAng = -0.3 + a2 * Math.PI * 4.5 + (isRight ? 0 : Math.PI)
                chainTaut = true
                tx = cx + Math.cos(orbAng) * 138
                ty = orbC + Math.sin(orbAng) * 54
                ta = (orbAng + Math.PI / 2) * 180 / Math.PI
                tScale = 0.92; tSySign = isRight ? 1 : -1
                front = Math.sin(orbAng) >= -0.45
                Kit.pushSpiralArc(state.legacy.strokes, cx, orbC, 138, 54, orbAng - 0.95, orbAng + 0.15,
                    isRight ? '#e63946' : '#9aa4b2', isRight ? '#ffd6da' : '#ffffff', 7.4, 0.94)
                if (i === 0) {
                    Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 84 + Math.sin(a2 * Math.PI * 3) * 16, 21,
                        '#e63946', '#ffd6da', 4.4, 0.84, 'rgba(230, 57, 70, 0.16)')
                    Kit.pushRing(state.legacy.strokes, cx, orbC, 80, 32, '#dce3ec', '#ffffff', 3.4, 0.78)
                    var spStep = Math.floor(a2 * 4)
                    if (motion && state.legacy.shotKey !== cycleNum * 20 + 6 + spStep) {
                        state.legacy.shotKey = cycleNum * 20 + 6 + spStep; state.glintAt = time
                        state.spawnBurst(tx, ty, time, bloomSpec)
                    }
                }
            } else {
                var zSub = (cyc - 0.68) / 0.32
                var emX = cx + 12, emY = Math.max(s.top + 68, feetY - 178)
                if (zSub < 0.38) {
                    var zc = Rig.smooth(0, 0.38, zSub)
                    tx = cx + (isRight ? 116 : -116); ty = feetY - 128 + zc * 6
                    ta = isRight ? -132 : -48; tScale = 0.90 + zc * 0.06; tSySign = isRight ? 1 : -1; front = true
                    if (i === 0) {
                        var emOp = Math.sin(Math.PI * Kit.clamp(zc * 1.15, 0, 1)) * 0.92
                        var rEm = 34 - zc * 14
                        Kit.pushSpiralArc(state.legacy.strokes, emX, emY, rEm, rEm, zc * 3.5, zc * 3.5 + 3.0, '#e63946', '#fff0f2', 6.0, emOp)
                        Kit.pushRing(state.legacy.strokes, emX, emY, rEm + 8, rEm + 8, '#dce3ec', '#ffffff', 2.8, emOp * 0.88)
                        Kit.pushRing(state.legacy.strokes, emX, emY, Math.max(8, rEm * 0.5), Math.max(8, rEm * 0.5), '#e63946', '#ffd6da', 2.4, emOp * 0.88)
                    }
                } else if (zSub < 0.78) {
                    var zf = (zSub - 0.38) / 0.40
                    var slashU = Rig.smooth(0, 0.38, zf)
                    chainTaut = true; chainGlowing = true
                    tx = cx + (isRight ? Kit.mix(86, 122, slashU) : Kit.mix(-86, -122, slashU))
                    ty = feetY - 120 + slashU * 12
                    ta = isRight ? Kit.mix(-122, 42, slashU) : Kit.mix(-58, 138, slashU)
                    tScale = 0.96; tSySign = isRight ? 1 : -1; front = true
                    if (i === 0) {
                        var xOp2 = 1 - Rig.smooth(0.50, 1.0, zf)
                        var rxSpan = Kit.clamp(zf * 2.5, 0.18, 1) * 132
                        Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx - rxSpan, 20, 440), Math.max(36, feetY - 172),
                            Kit.clamp(cx + rxSpan + 12, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#e63946', '#fff0f2', 10.5, 0.98 * xOp2)
                        Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx + rxSpan + 12, 20, 440), Math.max(36, feetY - 172),
                            Kit.clamp(cx - rxSpan, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#dce3ec', '#e63946', 9.8, 0.96 * xOp2)
                        Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 46 + zf * 92, 12 + zf * 24,
                            '#e63946', '#fff0f2', 5.2, 0.90 * xOp2, 'rgba(230, 57, 70, 0.22)')
                        Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 28 + zf * 58, 8 + zf * 15,
                            '#dce3ec', '#ffffff', 3.4, 0.86 * xOp2)
                        Kit.pushStarburst(state.legacy.strokes, cx, feetY - 104, 34 + zf * 36, 13 + zf * 10, 8, zf * 1.4,
                            '#ffd6da', 2.8, 0.92 * xOp2)
                        if (motion && state.legacy.shotKey !== cycleNum * 20 + 15) {
                            state.legacy.shotKey = cycleNum * 20 + 15; state.glintAt = time
                            state.spawnBurst(cx + 116, feetY - 102, time, bloomSpec)
                            state.spawnBurst(cx - 116, feetY - 102, time, bloomSpec)
                        }
                    }
                } else {
                    var retU = Rig.smooth(0.78, 1.0, zSub)
                    tx = Kit.mix(cx + (isRight ? 122 : -122), cx + (isRight ? 104 : -94), retU)
                    ty = Kit.mix(feetY - 108, feetY - 124, retU) - Math.sin(Math.PI * retU) * 14
                    ta = isRight ? Kit.mix(42, -42, retU) : Kit.mix(138, 202, retU)
                    tScale = 0.90; tSySign = isRight ? 1 : -1; front = true
                }
            }
        } else if (action === 'rest') {
            docked = false
            tx = cx + (isRight ? 98 : -98)
            ty = 326 + (motion ? Math.sin(time * 1.7 + (isRight ? 0 : Math.PI)) * 3.8 : 0)
            ta = isRight ? -24 + (motion ? Math.sin(time * 1.1) * 2.5 : 0) : 204 - (motion ? Math.sin(time * 1.1) * 2.5 : 0)
            tScale = 0.84; tSySign = isRight ? 1 : -1; front = true
            if (i === 0 && motion && time - state.trailAt >= 0.56) {
                state.trailAt = time
                var crimMote = Math.random() < 0.5
                state.spawn({
                    kind: 'mote', x: cx + (Math.random() < 0.5 ? 98 : -98) + (Math.random() - 0.5) * 26, y: ty - 14,
                    vx: (Math.random() - 0.5) * 8, vy: -16,
                    size: 2.2, born: time, life: 0.72,
                    color: crimMote ? '#e63946' : '#dce3ec', accent: '#fff0f2'
                })
            }
        } else if (action === 'finish') {
            docked = false
            directSnap = true
            var fp = Kit.clamp(sim.actionTime / 0.9, 0, 1)
            var arcF = Math.sin(Math.PI * fp)
            tx = backPose.x + (isRight ? 1 : -1) * arcF * 24
            ty = backPose.y - arcF * 18
            ta = backPose.angleDeg + (isRight ? 1 : -1) * (1 - Rig.smooth(0, 1, fp)) * 360
            tScale = backSc; tSySign = backSy; front = false
        }

        if (docked) {
            var dist = Math.hypot(tx - slot.x, ty - slot.y)
            if (motion && dist > 6) {
                var rk = Kit.approach(12, dt)
                slot.x += (tx - slot.x) * rk; slot.y += (ty - slot.y) * rk
                slot.angle = Kit.angleApproach(slot.angle, ta, rk)
                slot.scale += (backSc - slot.scale) * rk
            } else {
                slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = backSc
            }
            slot.scaleYSign = backSy
            slot.front = false
        } else if (motion && !directSnap) {
            var k = Kit.approach(practicing ? 12 : 10, dt)
            slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
            slot.angle = Kit.angleApproach(slot.angle, ta, k)
            slot.scale += (tScale - slot.scale) * k
            slot.scaleYSign = tSySign
            slot.front = front
        } else {
            slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = tScale
            slot.scaleYSign = tSySign; slot.front = front
        }

        results.push({
            visible: true, part: part,
            x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale * (slot.scaleYSign || 1),
            front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
            hitRect: docked && backPose ? backPose.hitRect : Kit.makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
        })
    }

    if (showChain && results.length === 2 && !sim.privacy && state.legacy.strokes.length <= 12) {
        var r0 = results[0], r1 = results[1]
        var a0r = r0.angleDeg * Math.PI / 180
        var a1r = r1.angleDeg * Math.PI / 180
        var p0x = Kit.clamp(r0.x - Math.cos(a0r) * r0.width * r0.scaleX * 0.42, 16, 444)
        var p0y = Kit.clamp(r0.y - Math.sin(a0r) * r0.width * r0.scaleX * 0.42, 24, 416)
        var p1x = Kit.clamp(r1.x - Math.cos(a1r) * r1.width * r1.scaleX * 0.42, 16, 444)
        var p1y = Kit.clamp(r1.y - Math.sin(a1r) * r1.width * r1.scaleX * 0.42, 24, 416)
        var sag = chainTaut ? 6 : 26
        var mx = Kit.mix(p0x, p1x, 0.5)
        var my = Kit.clamp(Kit.mix(p0y, p1y, 0.5) + sag, 24, 416)
        var chainD = 'M' + p0x.toFixed(1) + ' ' + p0y.toFixed(1) + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1)
        state.legacy.strokes.push(
            { d: chainD, color: '#2e2a32', width: 5.4, opacity: 0.90 },
            { d: chainD, color: chainGlowing ? '#f0f5fc' : '#dce3ec', width: 2.0, opacity: 0.94 }
        )
    }

    return results
}
