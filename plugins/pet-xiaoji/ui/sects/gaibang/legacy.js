.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// gaibang 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'gaibang-dagoubang'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.16, rx: 13, ry: 9,  speed: 46, speedAlt: 20, vyScale: 0.54, vyBias: -16, colors: ['#6fa83b', '#b8e868', '#f2b949', '#fff5cc'], accent: '#f6ffe0', life: 0.74, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.58 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.48 && dancePhase < 0.64) || (dancePhase >= 0.80 && dancePhase < 0.93)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Gaibang '亢龙有悔': unsheathe -> alternating sweeps -> Qinggong leap & dragon-wave lunge -> settle!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.18) {
            var u0g = p / 0.18
            res.squash = Math.sin(Math.PI * u0g) * 0.12
            res.tilt = 0.05 * Rig.smooth(0, 1, u0g)
        } else if (p < 0.31) {
            var e1g = Math.sin(Math.PI * ((p - 0.18) / 0.13))
            res.shiftX = 12 * e1g; res.tilt = 0.08 * e1g; res.liftY = 12 * e1g
        } else if (p < 0.44) {
            var e2g = Math.sin(Math.PI * ((p - 0.31) / 0.13))
            res.shiftX = -12 * e2g; res.tilt = -0.08 * e2g; res.liftY = 16 * e2g
        } else if (p < 0.84) {
            var bug = (p - 0.44) / 0.40
            if (bug < 0.35) {
                var jg = Rig.smooth(0, 0.35, bug)
                res.liftY = jg * 42; res.shiftX = -20 * jg; res.squash = -0.06 * Math.sin(Math.PI * jg)
            } else if (bug < 0.80) {
                var lvg = (bug - 0.35) / 0.45
                res.shiftX = Kit.mix(-20, -46, Rig.smooth(0, 0.38, lvg))
                res.liftY = 42 * (1 - Rig.smooth(0.30, 1.0, lvg))
                res.tilt = -0.06 + 0.10 * Math.sin(Math.PI * Kit.clamp(lvg / 0.85, 0, 1))
            } else {
                var dlg = (bug - 0.80) / 0.20
                res.squash = Math.sin(Math.PI * dlg) * 0.13
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
        }
        return true
    }
    if (action === 'practice') {
        // Gaibang '天下无狗' (5.6s): Act 1 棒打双犬(0..0.34) -> Act 2 竹龙旋舞(0.34..0.68) -> Act 3 天下无狗震地阵(0.68..1.00)
        var gCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = gCyc
        if (gCyc < 0.34) {
            var ls3 = (gCyc / 0.34) * 3
            var lIdx3 = Math.floor(ls3)
            var lp3 = Math.sin(Math.PI * (ls3 % 1))
            var dir3 = lIdx3 === 1 ? -1 : 1
            res.shiftX = enter * dir3 * 18 * lp3
            res.liftY = enter * 16 * lp3
            res.tilt = enter * dir3 * 0.08 * lp3
            res.squash = enter * 0.06 * lp3
        } else if (gCyc < 0.68) {
            var a2g = (gCyc - 0.34) / 0.34
            if (a2g < 0.24) {
                var j2g = Rig.smooth(0, 0.24, a2g)
                res.liftY = enter * j2g * 38
                res.squash = enter * (-0.06 * Math.sin(Math.PI * j2g))
            } else {
                var hv2g = (a2g - 0.24) / 0.76
                res.liftY = enter * (36 + Math.sin(hv2g * Math.PI * 3) * 5)
                res.shiftX = enter * Math.sin(hv2g * Math.PI * 2) * 14
                res.tilt = enter * Math.sin(hv2g * Math.PI * 2) * 0.065
            }
        } else {
            var zsg = (gCyc - 0.68) / 0.32
            if (zsg < 0.38) {
                var zcg = Rig.smooth(0, 0.38, zsg)
                res.liftY = enter * (1 - Rig.smooth(0, 0.35, zcg)) * 36
                res.shiftX = enter * Kit.mix(0, -26, zcg)
                res.squash = enter * 0.14 * zcg
                res.tilt = enter * -0.09 * zcg
            } else if (zsg < 0.78) {
                var zfg = (zsg - 0.38) / 0.40
                res.shiftX = enter * Kit.mix(-26, 20, Rig.smooth(0, 0.35, zfg))
                res.liftY = enter * 14 * Math.sin(Math.PI * Kit.clamp(zfg / 0.60, 0, 1))
                res.tilt = enter * 0.08 * Math.sin(Math.PI * Kit.clamp(zfg / 0.70, 0, 1))
                res.squash = enter * (zfg > 0.32 ? Math.sin(Math.PI * (zfg - 0.32) / 0.68) * 0.12 : 0)
            } else {
                var zrg = Rig.smooth(0.78, 1.0, zsg)
                res.shiftX = enter * Kit.mix(20, 0, zrg)
                res.liftY = enter * Math.sin(Math.PI * zrg) * 6
                res.squash = enter * Math.sin(Math.PI * zrg) * 0.05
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
        // Gaibang '亢龙有悔': unsheathe -> alternating sweeps -> overhead whirl -> forward dragon thrust!
        var gbp = kin.dancePhase
        var gbEnv = Rig.smooth(0.08, 0.18, gbp) * (1 - Rig.smooth(0.84, 0.94, gbp))
        if (gbp < 0.31) {
            var gu1 = Rig.smooth(0.18, 0.31, gbp)
            target.x += (shoulder.x + (left ? -36 : 46) - target.x) * gbEnv
            target.y += (shoulder.y + (left ? 8 : (12 - 28 * gu1)) - target.y) * gbEnv
        } else if (gbp < 0.44) {
            var gu2 = Rig.smooth(0.31, 0.44, gbp)
            target.x += (shoulder.x + (left ? -46 : 36) - target.x) * gbEnv
            target.y += (shoulder.y + (left ? (-14 + 26 * gu2) : 6) - target.y) * gbEnv
        } else if (gbp < 0.58) {
            target.x += (shoulder.x + sign * 42 - target.x) * gbEnv
            target.y += (shoulder.y - 18 - target.y) * gbEnv
        } else {
            target.x += (shoulder.x + (left ? -40 : 50) - target.x) * gbEnv
            target.y += (shoulder.y + (left ? 6 : 2) - target.y) * gbEnv
        }
        engaged = gbEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        // Gaibang '天下无狗': Act 1 alternating sweeps -> Act 2 overhead helicopter whirl -> Act 3 high gather & slam!
        var gCyc2 = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (gCyc2 < 0.34) {
            var glSub = (gCyc2 / 0.34) * 3
            var glIdx = Math.floor(glSub)
            var glU = glSub % 1
            var actDir = glIdx === 1 ? -1 : 1
            target.x = shoulder.x + sign * (38 + (sign === actDir ? 8 : 0))
            target.y = shoulder.y + (sign === actDir ? (-14 + glU * 24) : 6)
        } else if (gCyc2 < 0.68) {
            target.x = shoulder.x + sign * 44
            target.y = shoulder.y - 16 + Math.sin(ctx.time * 14 + (left ? 0 : Math.PI)) * 6
        } else if (gCyc2 < 0.80) {
            target.x = shoulder.x + sign * 42
            target.y = shoulder.y - 18
        } else if (gCyc2 < 0.93) {
            target.x = shoulder.x + sign * 48
            target.y = shoulder.y + 12
        } else {
            target.x = shoulder.x + sign * 40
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
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0]
    var backPose = backPoses[0]
    var backSc = backPose ? backPose.scaleX : 0.92
    var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : 1
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
        slot.scale = backSc; slot.scaleYSign = backSy
    }

    var docked = true
    var tx = backPose ? backPose.x : 186
    var ty = backPose ? backPose.y : 234
    var ta = backPose ? backPose.angleDeg : -120
    var tScale = backSc, tSySign = backSy, front = false, directSnap = false
    state.legacy.strokes = []
    var topPassY = Math.max(s.top + 54, crownTop - 28)

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx - 102; ty = s.groundY - 4; ta = -10; tScale = 0.78; tSySign = 1; front = true
    } else if (action === 'signature') {
        docked = false
        directSnap = true
        var p = kin.dancePhase
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = Kit.mix(backPose.x, cx + 102, u0) + a0 * 14
            ty = Kit.mix(backPose.y, feetY - 126, u0) - a0 * 12
            ta = Kit.mix(backPose.angleDeg, 55, u0)
            tScale = Kit.mix(backSc, 0.88, u0); tSySign = 1; front = u0 > 0.45
        } else if (p < 0.31) {
            var u1 = Rig.smooth(0.18, 0.31, p)
            tx = cx + 102; ty = feetY - 126; ta = Kit.mix(55, -75, u1); tScale = 0.88; tSySign = 1; front = true
            var op1 = Math.sin(Math.PI * Kit.clamp(u1, 0.08, 0.95))
            Kit.pushSlashArc(state.legacy.strokes,
                Kit.crescentArcPts(Kit.clamp(cx + 96, 66, 394), Kit.clamp(feetY - 126, 62, 392), 56, 56, 0.85, -1.35, 12),
                '#6fa83b', '#e9ffaa', 7.8, 2.6, op1 * 0.94)
            if (motion && state.legacy.sigStage < 1) {
                state.legacy.sigStage = 1; state.glintAt = time
                state.spawnBurst(Kit.clamp(cx + 128, 46, 420, bloomSpec), feetY - 134, time)
            }
        } else if (p < 0.44) {
            var u2 = Rig.smooth(0.31, 0.44, p)
            if (u2 < 0.38) {
                var sw = u2 / 0.38
                tx = Kit.mix(cx + 102, cx - 102, sw)
                ty = Kit.mix(feetY - 126, topPassY, Math.sin(Math.PI * sw)) - Math.sin(Math.PI * sw) * 8
                ta = Kit.mix(-75, 245, sw)
            } else {
                var swR = (u2 - 0.38) / 0.62
                tx = cx - 102; ty = feetY - 126; ta = Kit.mix(245, 125, swR)
                var op2 = Math.sin(Math.PI * Kit.clamp(swR, 0.08, 0.95))
                Kit.pushSlashArc(state.legacy.strokes,
                    Kit.crescentArcPts(Kit.clamp(cx - 96, 66, 394), Kit.clamp(feetY - 126, 62, 392), 54, 54, Math.PI + 1.25, Math.PI - 1.15, 12),
                    '#f2b949', '#fff5cc', 7.8, 2.6, op2 * 0.94)
                if (motion && state.legacy.sigStage < 2) {
                    state.legacy.sigStage = 2; state.glintAt = time
                    state.spawnBurst(Kit.clamp(cx - 128, 40, 420, bloomSpec), feetY - 126, time)
                }
            }
            tScale = 0.88; tSySign = 1; front = true
        } else if (p < 0.58) {
            var u3 = Rig.smooth(0.44, 0.58, p)
            tx = Kit.mix(cx - 102, cx, u3)
            ty = Kit.mix(feetY - 126, topPassY, u3)
            ta = 125 + u3 * 360
            tScale = 0.88; tSySign = 1; front = true
            Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(cx, topPassY + 6, 62, 24, u3 * 5, u3 * 5 + 3.2, 12),
                '#6fa83b', '#fff5cc', 6.4, 2.2, Math.sin(Math.PI * u3) * 0.90)
        } else if (p < 0.84) {
            var u4 = (p - 0.58) / 0.26
            var thrU = Rig.smooth(0, 0.42, u4)
            tx = Kit.mix(cx, Kit.clamp(cx + 108, 80, 344), thrU)
            ty = Kit.mix(topPassY, feetY - 122, thrU)
            ta = Kit.mix(125, -4, thrU)
            tScale = 0.88; tSySign = 1; front = true
            var tipX = tx + Math.cos(-4 * Math.PI / 180) * 52
            var tipY = ty + Math.sin(-4 * Math.PI / 180) * 52
            var reach = Kit.clamp(u4 * 2.4, 0.15, 1)
            var endX = Kit.clamp(tipX + (444 - tipX) * reach, tipX + 20, 444)
            var endY = Kit.clamp(Kit.mix(tipY, s.groundY - 22, 0.55), 40, s.groundY - 16)
            var wOp = 1 - Rig.smooth(0.55, 1.0, u4)
            Kit.pushSlashArc(state.legacy.strokes, [
                [Kit.clamp(tipX, 16, 444), Kit.clamp(tipY, 32, 412)],
                [Kit.mix(tipX, endX, 0.28), Kit.clamp(tipY - 24, 32, 412)],
                [Kit.mix(tipX, endX, 0.56), Kit.clamp(Kit.mix(tipY, endY, 0.55) + 20, 32, 412)],
                [Kit.mix(tipX, endX, 0.82), Kit.clamp(Kit.mix(tipY, endY, 0.82) - 18, 32, 412)],
                [endX, endY]
            ], '#f2b949', '#fffbe0', 11.5, 4.0, wOp * 0.96)
            for (var co = -1; co <= 1; co += 2) {
                Kit.pushSlashArc(state.legacy.strokes, [
                    [Kit.clamp(tipX, 16, 444), Kit.clamp(tipY + co * 10, 32, 412)],
                    [Kit.mix(tipX, endX, 0.35), Kit.clamp(Kit.mix(tipY, endY, 0.35) + co * 20, 32, 412)],
                    [Kit.mix(tipX, endX, 0.70), Kit.clamp(Kit.mix(tipY, endY, 0.70) - co * 20, 32, 412)],
                    [endX, Kit.clamp(endY + co * 8, 32, 412)]
                ], '#6fa83b', '#e9ffaa', 5.2, 2.0, wOp * 0.84)
            }
            var shockCx = Kit.clamp(cx + 60, 160, 300)
            for (var wi = 0; wi < 2; ++wi) {
                var rxW = Kit.clamp((42 + wi * 24) + u4 * 62, 20, 140)
                var wd = Kit.pointsToSmoothPath(Kit.crescentArcPts(shockCx, s.groundY - 4, rxW, rxW * 0.24, 0, Math.PI * 2, 20))
                if (wd) state.legacy.strokes.push({ d: wd, color: wi === 0 ? '#f2b949' : '#6fa83b', width: wi === 0 ? 4.8 : 2.6, opacity: 0.84 * wOp })
            }
            if (motion && state.legacy.sigStage < 3) {
                state.legacy.sigStage = 3; state.glintAt = time
                state.spawnBurst(Kit.clamp(tipX + 12, 40, 420, bloomSpec), tipY, time)
                state.spawnBurst(Kit.clamp(endX - 18, 40, 420, bloomSpec), endY, time)
            }
        } else {
            var u5 = Rig.smooth(0.84, 1.0, p)
            tx = Kit.mix(Kit.clamp(cx + 104, 80, 368), backPose.x, u5)
            ty = Kit.mix(feetY - 118, backPose.y, u5) - Math.sin(Math.PI * u5) * 16
            ta = Kit.mix(18, backPose.angleDeg + 360, u5)
            tScale = Kit.mix(0.90, backSc, u5); tSySign = backSy; front = u5 < 0.42
        }
    } else if (practicing) {
        docked = false
        directSnap = kin.dancePhase > 0.04
        var cyc = kin.dancePhase || ((sim.actionTime % 5.6) / 5.6)
        var cycleNum = Math.floor(sim.actionTime / 5.6)
        if (cyc < 0.34) {
            var lSub = (cyc / 0.34) * 3
            var lIdx = Math.floor(lSub)
            var lFrac = lSub - lIdx
            var dir = lIdx === 1 ? -1 : 1
            var starts = [-72, 252, 4]
            var ends = [24, 156, 96]
            var su = Rig.smooth(0, 0.72, lFrac)
            tx = cx + dir * 112
            ty = feetY - (lIdx === 2 ? 118 : 126)
            ta = Kit.mix(starts[Math.min(2, lIdx)], ends[Math.min(2, lIdx)], su)
            tScale = 0.88; tSySign = dir; front = true
            var aS = (starts[Math.min(2, lIdx)] - dir * 8) * Math.PI / 180
            var aC = aS + dir * Kit.clamp(su * 1.15, 0.14, 1.05) * 1.55
            var sOp = (1 - Rig.smooth(0.55, 1.0, lFrac)) * 0.94
            var slx = Kit.clamp(cx + dir * 98, 66, 394), sly = Kit.clamp(feetY - 124, 62, 392)
            Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(slx, sly, 56, 58, aS, aC, 12),
                '#6fa83b', '#e9ffaa', 8.2, 2.8, sOp)
            Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(slx, sly, 40, 42, aS + dir * 0.12, aC, 10),
                '#f2b949', '#fff5cc', 5.0, 2.0, sOp * 0.88)
            var sxSpot = Kit.clamp(slx + Math.cos((aS + aC) * 0.5) * 54, 46, 414)
            var sySpot = Kit.clamp(sly + Math.sin((aS + aC) * 0.5) * 54, 46, 396)
            var rImp = 10 + lFrac * 22
            var idG = Kit.pointsToSmoothPath(Kit.crescentArcPts(sxSpot, sySpot, rImp, rImp, 0, Math.PI * 2, 14))
            if (idG) state.legacy.strokes.push({ d: idG, color: '#fff5cc', width: 2.4, opacity: sOp * 0.82 })
            if (motion && lFrac >= 0.14 && state.legacy.shotKey !== cycleNum * 20 + lIdx) {
                state.legacy.shotKey = cycleNum * 20 + lIdx; state.glintAt = time
                state.spawnBurst(sxSpot, sySpot, time, bloomSpec)
            }
        } else if (cyc < 0.68) {
            var a2 = (cyc - 0.34) / 0.34
            var cyY = Math.max(s.top + 56, topPassY + 8)
            tx = cx; ty = cyY; ta = a2 * 1080; tScale = 0.88; tSySign = 1; front = true
            var spinAng = a2 * Math.PI * 6
            Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(cx, cyY, 74, 26, spinAng, spinAng + 2.6, 12),
                '#6fa83b', '#e9ffaa', 6.8, 2.4, 0.92)
            Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(cx, cyY, 74, 26, spinAng + Math.PI, spinAng + Math.PI + 2.6, 12),
                '#f2b949', '#fff5cc', 6.2, 2.2, 0.88)
            for (var sp = 0; sp < 2; ++sp) {
                var ribPts = []
                for (var k2 = 0; k2 <= 8; ++k2) {
                    var fk = k2 / 8
                    var angR = spinAng * 0.6 + sp * Math.PI + fk * 4.2
                    ribPts.push([Kit.clamp(cx + Math.cos(angR) * Kit.mix(66, 38, fk), 24, 436), Kit.clamp(Kit.mix(s.groundY - 14, cyY + 18, fk), 40, 412)])
                }
                Kit.pushSlashArc(state.legacy.strokes, ribPts, sp === 0 ? '#6fa83b' : '#f2b949', '#fffbe0', 4.6, 1.8, 0.78)
            }
            var spStep = Math.floor(a2 * 4)
            if (motion && state.legacy.shotKey !== cycleNum * 20 + 6 + spStep) {
                state.legacy.shotKey = cycleNum * 20 + 6 + spStep; state.glintAt = time
                state.spawnBurst(cx + Math.cos(spinAng, bloomSpec) * 58, cyY + 8, time)
            }
        } else {
            var zSub = (cyc - 0.68) / 0.32
            if (zSub < 0.38) {
                var zc = Rig.smooth(0, 0.38, zSub)
                tx = cx + 98; ty = feetY - 146; ta = -62; tScale = 0.86 + zc * 0.06; tSySign = 1; front = true
                var sigX = Kit.clamp(cx + 124, 60, 400), sigY = Math.max(s.top + 66, feetY - 186)
                var rEm = 34 - zc * 14
                var emOp = Math.sin(Math.PI * Kit.clamp(zc * 1.15, 0, 1)) * 0.92
                Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(sigX, sigY, rEm, rEm, zc * 4.0, zc * 4.0 + 3.2, 12),
                    '#6fa83b', '#e9ffaa', 5.8, 2.2, emOp)
                var cr1 = Kit.pointsToSmoothPath(Kit.crescentArcPts(sigX, sigY, rEm + 8, rEm + 8, 0, Math.PI * 2, 16))
                var cr2 = Kit.pointsToSmoothPath(Kit.crescentArcPts(sigX, sigY, Math.max(8, rEm * 0.5), Math.max(8, rEm * 0.5), 0, Math.PI * 2, 14))
                if (cr1) state.legacy.strokes.push({ d: cr1, color: '#f2b949', width: 2.2, opacity: emOp * 0.85 })
                if (cr2) state.legacy.strokes.push({ d: cr2, color: '#6fa83b', width: 2.0, opacity: emOp * 0.85 })
            } else if (zSub < 0.78) {
                var zf = (zSub - 0.38) / 0.40
                var slamU = Rig.smooth(0, 0.35, zf)
                tx = cx + 114; ty = Kit.mix(feetY - 146, s.groundY - pw * 0.38, slamU); ta = Kit.mix(-62, 78, slamU)
                tScale = 0.90; tSySign = 1; front = true
                var bOp = 1 - Rig.smooth(0.50, 1.0, zf)
                var ox = Kit.clamp(cx + 104, 54, 396), oy = s.groundY - 8
                var rayReach = Kit.clamp(zf * 2.5, 0.18, 1)
                var rays = [
                    [Kit.clamp(ox - 120 * rayReach, 16, 444), Math.max(40, oy - 22)],
                    [Kit.clamp(ox + 44 * rayReach, 16, 444), Math.max(40, oy - 110 * rayReach)],
                    [Kit.clamp(ox + 96 * rayReach, 16, 444), Math.max(40, oy - 24)]
                ]
                for (var ri = 0; ri < rays.length; ++ri) {
                    Kit.pushSlashArc(state.legacy.strokes, [
                        [ox, oy],
                        [Kit.mix(ox, rays[ri][0], 0.5), Kit.mix(oy, rays[ri][1], 0.5)],
                        [rays[ri][0], rays[ri][1]]
                    ], ri === 1 ? '#f2b949' : '#6fa83b', '#fffbe0', 7.6, 2.6, bOp * 0.94)
                }
                var gCx = Kit.clamp(cx + 60, 150, 308)
                for (var wi2 = 0; wi2 < 2; ++wi2) {
                    var rxG = Kit.clamp(44 + wi2 * 24 + zf * 58, 20, 142)
                    var gd = Kit.pointsToSmoothPath(Kit.crescentArcPts(gCx, s.groundY - 4, rxG, rxG * 0.24, 0, Math.PI * 2, 20))
                    if (gd) state.legacy.strokes.push({ d: gd, color: wi2 === 0 ? '#6fa83b' : '#f2b949', width: wi2 === 0 ? 4.8 : 2.6, opacity: 0.85 * bOp })
                }
                if (motion && state.legacy.shotKey !== cycleNum * 20 + 15) {
                    state.legacy.shotKey = cycleNum * 20 + 15; state.glintAt = time
                    state.spawnDust(ox, s.groundY, time)
                    state.spawnBurst(ox, oy - 16, time, bloomSpec)
                }
            } else {
                var retU = Rig.smooth(0.78, 1.0, zSub)
                tx = Kit.mix(cx + 104, cx + 102, retU)
                ty = Kit.mix(s.groundY - pw * 0.38, feetY - 126, retU) - Math.sin(Math.PI * retU) * 14
                ta = Kit.mix(78, -72, retU); tScale = 0.88; tSySign = 1; front = true
            }
        }
    } else if (action === 'rest') {
        docked = false
        tx = cx + 96; ty = 326 + (motion ? Math.sin(time * 1.6) * 3.5 : 0)
        ta = -18 + (motion ? Math.sin(time * 1.1) * 2.5 : 0); tScale = 0.84; tSySign = 1; front = true
        if (motion && time - state.trailAt >= 0.56) {
            state.trailAt = time
            var greenMote = Math.random() < 0.5
            state.spawn({
                kind: 'mote', x: tx + (Math.random() - 0.5) * 46, y: ty - 14,
                vx: (Math.random() - 0.5) * 8, vy: -16,
                size: 2.2, born: time, life: 0.72,
                color: greenMote ? '#6fa83b' : '#f2b949', accent: '#f6ffe0'
            })
        }
    } else if (action === 'finish') {
        docked = false
        directSnap = true
        var fp = Kit.clamp(sim.actionTime / 0.9, 0, 1)
        var arcF = Math.sin(Math.PI * fp)
        tx = backPose.x - arcF * 24
        ty = backPose.y - arcF * 18
        ta = backPose.angleDeg - (1 - Rig.smooth(0, 1, fp)) * 360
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

    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    return [{
        visible: true, part: kit.propPart,
        x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale * (slot.scaleYSign || 1),
        front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : Kit.makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}
