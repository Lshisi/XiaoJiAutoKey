.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// mingjiao 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'mingjiao-wandao'
var dustAt = 0.66
var bloomSpec = { count: 10, phase: 0.20, rx: 13, ry: 9,  speed: 46, speedAlt: 22, vyScale: 0.55, vyBias: -15, colors: ['#ff6b2b', '#ffd95e', '#38c9e8', '#d8f8ff'], accent: '#fff9e6', life: 0.72, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.54 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.46 && dancePhase < 0.64) || (dancePhase >= 0.78 && dancePhase < 0.93)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Mingjiao '净世破魔击 · 日月同辉': crouch -> lightning Sun-Right & Moon-Left phantom dashes -> high flipX vault & blazing X-burst!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.14
        } else if (p < 0.31) {
            var eS = Math.sin(Math.PI * ((p - 0.16) / 0.15))
            res.shiftX = 40 * eS; res.tilt = 0.16 * eS; res.liftY = 18 * eS
        } else if (p < 0.46) {
            var eM = Math.sin(Math.PI * ((p - 0.31) / 0.15))
            res.shiftX = -40 * eM; res.tilt = -0.16 * eM; res.liftY = 22 * eM; res.flipX = -1
        } else if (p < 0.84) {
            var buM = (p - 0.46) / 0.38
            if (buM < 0.35) {
                var jM = Rig.smooth(0, 0.35, buM)
                res.liftY = jM * 56
                res.squash = -0.07 * Math.sin(Math.PI * jM)
                res.flipX = Kit.spinFlip(jM * Math.PI * 2)
            } else if (buM < 0.78) {
                var hvM = (buM - 0.35) / 0.43
                res.liftY = 56 + Math.sin(hvM * Math.PI * 2) * 5
                res.shiftX = Math.sin(hvM * Math.PI * 4) * 14
                res.tilt = Math.sin(hvM * Math.PI * 4) * 0.09
            } else {
                var dM = (buM - 0.78) / 0.22
                res.liftY = (1 - Rig.smooth(0, 0.50, dM)) * 56
                res.squash = dM > 0.30 ? Math.sin(Math.PI * (dM - 0.30) / 0.70) * 0.15 : 0
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
        }
        return true
    }
    if (action === 'practice') {
        // Mingjiao '日月连斩 · 朝圣言' (5.6s 3-act): 幻光步左右疾斩(0..0.34) -> 驱夜360日月轮(0.34..0.68) -> 净世破魔冲刺绝杀(0.68..1.00)
        var mCyc2 = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = mCyc2
        if (mCyc2 < 0.34) {
            var ls2 = (mCyc2 / 0.34) * Math.PI * 2
            res.shiftX = enter * Math.sin(ls2) * 44
            res.liftY = enter * Math.abs(Math.sin(ls2 * 2)) * 20
            res.tilt = enter * Math.sin(ls2) * 0.16
            res.flipX = Math.sin(ls2) < -0.25 ? -1 : 1
        } else if (mCyc2 < 0.68) {
            var a2m = (mCyc2 - 0.34) / 0.34
            res.liftY = enter * (18 + Math.sin(Math.PI * a2m) * 38)
            res.shiftX = enter * Math.sin(a2m * Math.PI * 2) * 18
            res.tilt = enter * Math.cos(a2m * Math.PI * 2) * 0.12
            res.flipX = Kit.spinFlip(a2m * Math.PI * 4)
        } else {
            var zsm = (mCyc2 - 0.68) / 0.32
            if (zsm < 0.36) {
                var zcm = Rig.smooth(0, 0.36, zsm)
                res.shiftX = enter * Kit.mix(0, -34, zcm)
                res.squash = enter * 0.16 * zcm
                res.tilt = enter * -0.11 * zcm
            } else if (zsm < 0.78) {
                var zfm = (zsm - 0.36) / 0.42
                var lu = Rig.smooth(0, 0.42, zfm)
                res.shiftX = enter * Kit.mix(-34, 34, lu)
                res.liftY = enter * 22 * Math.sin(Math.PI * Kit.clamp(zfm / 0.75, 0, 1))
                res.tilt = enter * 0.14 * Math.sin(Math.PI * Kit.clamp(zfm / 0.75, 0, 1))
            } else {
                res.shiftX = enter * Kit.mix(34, 0, Rig.smooth(0.78, 1.0, zsm))
                res.squash = enter * Math.sin(Math.PI * ((zsm - 0.78) / 0.22)) * 0.08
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
        // Mingjiao '净世破魔击': unsheathe -> alternating Sun-Right/Moon-Left slash swing -> overhead cross -> wide X-slash!
        var mjp = kin.dancePhase
        var mjEnv = Rig.smooth(0.08, 0.18, mjp) * (1 - Rig.smooth(0.84, 0.94, mjp))
        if (mjp < 0.33) {
            var u1 = Rig.smooth(0.20, 0.33, mjp)
            target.x += (shoulder.x + (vLeft ? -38 : 48) - target.x) * mjEnv
            target.y += (shoulder.y + (vLeft ? 8 : (-18 + 30 * u1)) - target.y) * mjEnv
        } else if (mjp < 0.46) {
            var u2 = Rig.smooth(0.33, 0.46, mjp)
            target.x += (shoulder.x + (vLeft ? -48 : 38) - target.x) * mjEnv
            target.y += (shoulder.y + (vLeft ? (-18 + 30 * u2) : 8) - target.y) * mjEnv
        } else if (mjp < 0.60) {
            target.x += (shoulder.x + vSign * 40 - target.x) * mjEnv
            target.y += (shoulder.y - 20 - target.y) * mjEnv
        } else {
            target.x += (shoulder.x + vSign * 54 - target.x) * mjEnv
            target.y += (shoulder.y + 8 - target.y) * mjEnv
        }
        engaged = mjEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        // Mingjiao '日月连斩': Act 1 fiery right slashes + left guard -> Act 2 mid-air conductor -> Act 3 crouched pullback & X-slash!
        var mjCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (mjCyc < 0.34) {
            var mlU = ((mjCyc / 0.34) * 3) % 1
            target.x = shoulder.x + (vLeft ? -40 : 48 + Math.sin(mlU * Math.PI) * 6)
            target.y = shoulder.y + (vLeft ? 6 + Math.sin(ctx.time * 10) * 5 : -16 + mlU * 26)
        } else if (mjCyc < 0.68) {
            var orbP = ((mjCyc - 0.34) / 0.34) * Math.PI * 4
            target.x = shoulder.x + vSign * (48 + Math.sin(orbP) * 8)
            target.y = shoulder.y - 10 + Math.cos(orbP + (vLeft ? 0 : Math.PI)) * 12
        } else if (mjCyc < 0.80) {
            target.x = shoulder.x + vSign * 40
            target.y = shoulder.y - 18
        } else if (mjCyc < 0.93) {
            target.x = shoulder.x + vSign * 54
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

    for (var i = 0; i < 2; ++i) {
        var part = parts[Math.min(i, parts.length - 1)]
        var pr = art.rects[part]
        var pw = pr[2] * art.scale, ph = pr[3] * art.scale
        var slot = state.propSlots[i]
        var backPose = backPoses[i] || backPoses[0]
        var backSc = backPose ? backPose.scaleX : 0.90
        var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : (i === 0 ? -1 : 1)
        if (!slot.init && backPose) {
            slot.init = true
            slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
            slot.scale = backSc; slot.scaleYSign = backSy
        }
        var isSun = i === 0
        var docked = true
        var tx = backPose ? backPose.x : (cx + (isSun ? 46 : -46))
        var ty = backPose ? backPose.y : 220
        var ta = backPose ? backPose.angleDeg : (isSun ? 132 : 48)
        var tScale = backSc, tSySign = backSy, front = false, directSnap = false

        if (sim.privacy) {
            docked = true
        } else if (action === 'sleep' || sim.sleep > 0.55) {
            docked = false
            if (isSun) { tx = cx + 114; ty = s.groundY - 5; ta = 186; tSySign = -1 }
            else { tx = cx - 114; ty = s.groundY - 5; ta = -6; tSySign = 1 }
            tScale = 0.74; front = true
        } else if (action === 'signature') {
            // 明教 '净世破魔·圣火日月'：双手拔弯刀日炽月寒交错连斩 -> 日蚀合璧光轮 -> 天地日月大X破魔爆阵+三重炎冰光圈 -> 归鞘！
            docked = false
            directSnap = true
            var p = kin.dancePhase
            var rhM = Kit.gripPoint(pose, 'right', cx + 54, feetY - 112)
            var lhM = Kit.gripPoint(pose, 'left', cx - 54, feetY - 112)
            var hPt = isSun ? rhM : lhM
            if (p < 0.20) {
                var u0 = Rig.smooth(0, 0.20, p)
                var a0 = Math.sin(Math.PI * u0)
                tx = Kit.mix(backPose.x, hPt.x + (isSun ? 28 : -28), u0) + (isSun ? 1 : -1) * a0 * 12
                ty = Kit.mix(backPose.y, hPt.y - 6, u0) - a0 * 14
                ta = Kit.mix(backPose.angleDeg, isSun ? -65 : 245, u0)
                tScale = Kit.mix(backSc, 0.90, u0); tSySign = isSun ? 1 : -1; front = u0 > 0.42
            } else if (p < 0.33) {
                var u1 = Rig.smooth(0.20, 0.33, p)
                if (isSun) {
                    tx = rhM.x + 32; ty = rhM.y - 6; ta = Kit.mix(-65, 45, u1); tScale = 0.92; tSySign = 1; front = true
                    var arcOp1 = Math.sin(Math.PI * Kit.clamp(u1, 0.08, 0.95))
                    Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(Kit.clamp(rhM.x + 28, 66, 394), Kit.clamp(rhM.y - 6, 56, 390), 58, 66, -1.25, -1.25 + Kit.clamp(u1 * 1.4, 0.15, 1) * 2.5, 12),
                        '#ff6b2b', '#fff7d6', 8.5, 3.0, arcOp1 * 0.96)
                    Kit.pushRing(state.legacy.strokes, rhM.x + 48, rhM.y, 14 + u1 * 24, 14 + u1 * 24, '#ffd95e', '#ffffff', 3.0, arcOp1 * 0.88)
                    if (motion && state.legacy.sigStage < 1) {
                        state.legacy.sigStage = 1; state.glintAt = time; state.spawnBurst(cx + 136, feetY - 122, time, bloomSpec)
                    }
                } else {
                    tx = lhM.x - 28; ty = lhM.y - 6; ta = 225; tScale = 0.88; tSySign = -1; front = true
                }
            } else if (p < 0.46) {
                var u2 = Rig.smooth(0.33, 0.46, p)
                if (!isSun) {
                    tx = lhM.x - 32; ty = lhM.y - 6; ta = Kit.mix(245, 135, u2); tScale = 0.92; tSySign = -1; front = true
                    var arcOp2 = Math.sin(Math.PI * Kit.clamp(u2, 0.08, 0.95))
                    Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(Kit.clamp(lhM.x - 28, 66, 394), Kit.clamp(lhM.y - 6, 56, 390), 58, 66, Math.PI + 1.25, Math.PI + 1.25 - Kit.clamp(u2 * 1.4, 0.15, 1) * 2.5, 12),
                        '#38c9e8', '#d8f8ff', 8.5, 3.0, arcOp2 * 0.96)
                    Kit.pushRing(state.legacy.strokes, lhM.x - 48, lhM.y, 14 + u2 * 24, 14 + u2 * 24, '#d8f8ff', '#ffffff', 3.0, arcOp2 * 0.88)
                    if (motion && state.legacy.sigStage < 2) {
                        state.legacy.sigStage = 2; state.glintAt = time; state.spawnBurst(cx - 136, feetY - 122, time, bloomSpec)
                    }
                } else {
                    tx = rhM.x + 28; ty = rhM.y - 6; ta = -45; tScale = 0.88; tSySign = 1; front = true
                }
            } else if (p < 0.60) {
                var u3 = Rig.smooth(0.46, 0.60, p)
                tx = Kit.mix(cx + (isSun ? 98 : -98), cx + (isSun ? 34 : -34), u3)
                ty = Kit.mix(feetY - 126, topPassY, u3)
                ta = Kit.mix(isSun ? -45 : 225, isSun ? -138 : -42, u3)
                tScale = 0.90; tSySign = isSun ? 1 : -1; front = true
                if (i === 0) {
                    var opOv = Math.sin(Math.PI * Kit.clamp(u3, 0.1, 0.95)) * 0.92
                    Kit.pushSpiralArc(state.legacy.strokes, cx, topPassY + 8, 56, 22, -2.5, -0.5, '#ff6b2b', '#fff7d6', 6.4, opOv)
                    Kit.pushSpiralArc(state.legacy.strokes, cx, topPassY + 8, 46, 18, 0.5, 2.5, '#38c9e8', '#d8f8ff', 6.4, opOv)
                    Kit.pushStarburst(state.legacy.strokes, cx, topPassY + 8, 28, 10, 6, u3 * 3.0, '#ffd95e', 2.4, opOv * 0.88)
                }
            } else if (p < 0.84) {
                var u4 = (p - 0.60) / 0.24
                var burstU = Rig.smooth(0, 0.45, u4)
                tx = Kit.mix(cx + (isSun ? 34 : -34), cx + (isSun ? 114 : -114), burstU)
                ty = Kit.mix(topPassY, feetY - 110, burstU)
                ta = isSun ? Kit.mix(-138, 42, burstU) : Kit.mix(-42, 138, burstU)
                tScale = 0.94; tSySign = isSun ? 1 : -1; front = true
                if (i === 0) {
                    var xOp = 1 - Rig.smooth(0.68, 1.0, u4)
                    var reachX = Kit.clamp(u4 * 2.4, 0.15, 1)
                    Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx - 116 * reachX, 20, 440), Math.max(36, feetY - 166),
                        Kit.clamp(cx + 126 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 46), '#ff6b2b', '#fff7d6', 10.0, 0.96 * xOp)
                    Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx + 116 * reachX, 20, 440), Math.max(36, feetY - 166),
                        Kit.clamp(cx - 126 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 46), '#38c9e8', '#d8f8ff', 10.0, 0.96 * xOp)
                    Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 46 + u4 * 96, 12 + u4 * 24,
                        '#ff6b2b', '#ffd95e', 5.2, 0.90 * xOp, 'rgba(255, 107, 43, 0.20)')
                    Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 28 + u4 * 62, 8 + u4 * 16,
                        '#38c9e8', '#ffffff', 3.6, 0.86 * xOp)
                    Kit.pushStarburst(state.legacy.strokes, cx, feetY - 104, 34 + u4 * 34, 13 + u4 * 10, 8, u4 * 1.4,
                        '#ffd95e', 2.8, 0.90 * xOp)
                    if (motion && state.legacy.sigStage < 3) {
                        state.legacy.sigStage = 3; state.glintAt = time
                        state.spawnBurst(cx + 110, feetY - 100, time, bloomSpec)
                        state.spawnBurst(cx - 110, feetY - 100, time, bloomSpec)
                    }
                }
            } else {
                var u5 = Rig.smooth(0.84, 1.0, p)
                tx = Kit.mix(cx + (isSun ? 114 : -114), backPose.x, u5)
                ty = Kit.mix(feetY - 110, backPose.y, u5) - Math.sin(Math.PI * u5) * 16
                ta = Kit.mix(isSun ? 42 : 138, backPose.angleDeg + (isSun ? 360 : -360), u5)
                tScale = Kit.mix(0.94, backSc, u5); tSySign = backSy; front = u5 < 0.42
            }
        } else if (practicing) {
            // 明教 '日月连斩·生死劫' 3段双刀焰阵：
            // Act 1 (0.00..0.34): 日炎刀三连疾斩+冰火激波环(手联动) ->
            // Act 2 (0.34..0.68): 自转日月双刀龙卷围绕+双层圣火寒冰环阵 ->
            // Act 3 (0.68..1.00): 日蚀聚气星环 -> 破魔大X烈斩+八芒日轮阵！
            docked = false
            directSnap = kin.dancePhase > 0.04
            var cyc = kin.dancePhase || ((sim.actionTime % 5.6) / 5.6)
            var cycleNum = Math.floor(sim.actionTime / 5.6)
            var rhP = Kit.gripPoint(pose, 'right', cx + 54, feetY - 112)
            var lhP = Kit.gripPoint(pose, 'left', cx - 54, feetY - 112)
            if (cyc < 0.34) {
                var lSub = (cyc / 0.34) * 3
                var lIdx = Math.floor(lSub)
                var lFrac = lSub - lIdx
                if (isSun) {
                    var whipOut = Math.sin(Math.PI * Kit.clamp(lFrac / 0.85, 0, 1))
                    tx = Kit.clamp(rhP.x + 28 + whipOut * 34, 44, 416)
                    ty = rhP.y - (lIdx === 2 ? 24 : 6)
                    ta = Kit.mix(-48, 52, Rig.smooth(0, 0.72, lFrac))
                    tScale = 0.92; tSySign = 1; front = true
                    var slx = Kit.clamp(rhP.x + 34, 66, 394), sly = Kit.clamp(ty, 62, 392)
                    var aS = lIdx === 1 ? 0.95 : -1.05, aC = lIdx === 1 ? -1.05 : 1.05
                    Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(slx, sly, 62, 62, aS, aS + (aC - aS) * Kit.clamp(lFrac * 1.4, 0.2, 1), 12),
                        '#ff6b2b', '#fff7d6', 8.5, 3.0, (1 - lFrac * 0.5) * 0.96)
                    Kit.pushRing(state.legacy.strokes, Kit.clamp(slx + 48, 44, 416), sly, 12 + lFrac * 24, 12 + lFrac * 24,
                        '#ffd95e', '#ffffff', 3.0, (1 - lFrac) * 0.88)
                    if (motion && lFrac >= 0.14 && state.legacy.shotKey !== cycleNum * 20 + lIdx) {
                        state.legacy.shotKey = cycleNum * 20 + lIdx; state.glintAt = time
                        state.spawnBurst(Kit.clamp(slx + 48, 44, 416, bloomSpec), sly, time)
                    }
                } else {
                    tx = lhP.x - 28; ty = lhP.y - 6 + Math.sin(cyc * 28) * 6; ta = 212; tScale = 0.86; tSySign = -1; front = true
                }
            } else if (cyc < 0.68) {
                var a2 = (cyc - 0.34) / 0.34
                var orbC = Math.max(s.top + 86, feetY - 128)
                var orbAng = -0.3 + a2 * Math.PI * 4.5 + (isSun ? 0 : Math.PI)
                tx = cx + Math.cos(orbAng) * 138
                ty = orbC + Math.sin(orbAng) * 54
                ta = (orbAng + Math.PI / 2) * 180 / Math.PI
                tScale = 0.90; tSySign = isSun ? 1 : -1
                front = Math.sin(orbAng) >= -0.45
                Kit.pushSpiralArc(state.legacy.strokes, cx, orbC, 138, 54, orbAng - 0.95, orbAng + 0.15,
                    isSun ? '#ff6b2b' : '#38c9e8', isSun ? '#ffe7a0' : '#d8f8ff', 7.4, 0.94)
                if (i === 0) {
                    Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 86 + Math.sin(a2 * Math.PI * 3) * 16, 21,
                        '#ff6b2b', '#ffd95e', 4.4, 0.84, 'rgba(255, 107, 43, 0.16)')
                    Kit.pushRing(state.legacy.strokes, cx, orbC, 82, 32, '#38c9e8', '#d8f8ff', 3.4, 0.78)
                    var spStep = Math.floor(a2 * 4)
                    if (motion && state.legacy.shotKey !== cycleNum * 20 + 6 + spStep) {
                        state.legacy.shotKey = cycleNum * 20 + 6 + spStep; state.glintAt = time
                        state.spawnBurst(tx, ty, time, bloomSpec)
                    }
                }
            } else {
                var zSub = (cyc - 0.68) / 0.32
                var emX = cx + 14, emY = Math.max(s.top + 70, feetY - 178)
                if (zSub < 0.38) {
                    var zc = Rig.smooth(0, 0.38, zSub)
                    tx = cx + (isSun ? 112 : -112); ty = feetY - 128 + zc * 6
                    ta = isSun ? -130 : -50; tScale = 0.88 + zc * 0.06; tSySign = isSun ? 1 : -1; front = true
                    if (i === 0) {
                        var emOp = Math.sin(Math.PI * Kit.clamp(zc * 1.15, 0, 1)) * 0.92
                        var rEm = 34 - zc * 14
                        Kit.pushSpiralArc(state.legacy.strokes, emX, emY, rEm, rEm, -2.2 + zc * 3.0, 0.4 + zc * 3.0, '#ff6b2b', '#fff7d6', 6.0, emOp)
                        Kit.pushRing(state.legacy.strokes, emX, emY, rEm + 8, rEm + 8, '#ffd95e', '#ffffff', 2.8, emOp * 0.88)
                        Kit.pushRing(state.legacy.strokes, emX, emY, Math.max(8, rEm * 0.5), Math.max(8, rEm * 0.5), '#38c9e8', '#d8f8ff', 2.4, emOp * 0.88)
                    }
                } else if (zSub < 0.78) {
                    var zf = (zSub - 0.38) / 0.40
                    var slashU = Rig.smooth(0, 0.38, zf)
                    tx = cx + (isSun ? Kit.mix(80, 118, slashU) : Kit.mix(-80, -118, slashU))
                    ty = feetY - 122 + slashU * 14
                    ta = isSun ? Kit.mix(-120, 44, slashU) : Kit.mix(-60, 136, slashU)
                    tScale = 0.96; tSySign = isSun ? 1 : -1; front = true
                    if (i === 0) {
                        var xOp2 = 1 - Rig.smooth(0.50, 1.0, zf)
                        var rxSpan = Kit.clamp(zf * 2.5, 0.18, 1) * 132
                        Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx - rxSpan, 20, 440), Math.max(36, feetY - 172),
                            Kit.clamp(cx + rxSpan + 12, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#ff6b2b', '#fff7d6', 10.5, 0.98 * xOp2)
                        Kit.pushBeam(state.legacy.strokes, Kit.clamp(cx + rxSpan + 12, 20, 440), Math.max(36, feetY - 172),
                            Kit.clamp(cx - rxSpan, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#38c9e8', '#d8f8ff', 10.5, 0.98 * xOp2)
                        Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 46 + zf * 92, 12 + zf * 24,
                            '#ff6b2b', '#ffd95e', 5.2, 0.90 * xOp2, 'rgba(255, 107, 43, 0.22)')
                        Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 28 + zf * 58, 8 + zf * 15,
                            '#38c9e8', '#ffffff', 3.4, 0.86 * xOp2)
                        Kit.pushStarburst(state.legacy.strokes, cx, feetY - 104, 34 + zf * 36, 13 + zf * 10, 8, zf * 1.4,
                            '#ffd95e', 2.8, 0.92 * xOp2)
                        if (motion && state.legacy.shotKey !== cycleNum * 20 + 15) {
                            state.legacy.shotKey = cycleNum * 20 + 15; state.glintAt = time
                            state.spawnBurst(cx + 114, feetY - 102, time, bloomSpec)
                            state.spawnBurst(cx - 114, feetY - 102, time, bloomSpec)
                        }
                    }
                } else {
                    var retU = Rig.smooth(0.78, 1.0, zSub)
                    tx = Kit.mix(cx + (isSun ? 118 : -118), cx + (isSun ? 104 : -104), retU)
                    ty = Kit.mix(feetY - 108, feetY - 126, retU) - Math.sin(Math.PI * retU) * 14
                    ta = isSun ? Kit.mix(44, -78, retU) : Kit.mix(136, 212, retU)
                    tScale = 0.90; tSySign = isSun ? 1 : -1; front = true
                }
            }
        } else if (action === 'rest') {
            docked = false
            tx = cx + (isSun ? 96 : -96)
            ty = 328 + (motion ? Math.sin(time * 1.7 + (isSun ? 0 : Math.PI)) * 4.0 : 0)
            ta = isSun ? -32 + (motion ? Math.sin(time * 1.1) * 2.5 : 0) : 212 - (motion ? Math.sin(time * 1.1) * 2.5 : 0)
            tScale = 0.82; tSySign = isSun ? 1 : -1; front = true
            if (i === 0 && motion && time - state.trailAt >= 0.56) {
                state.trailAt = time
                var warmMote = Math.random() < 0.5
                state.spawn({
                    kind: 'mote', x: cx + (Math.random() < 0.5 ? 96 : -96) + (Math.random() - 0.5) * 26, y: ty - 14,
                    vx: (Math.random() - 0.5) * 8, vy: -16,
                    size: 2.2, born: time, life: 0.72,
                    color: warmMote ? '#ff6b2b' : '#38c9e8', accent: warmMote ? '#ffe7a0' : '#d8f8ff'
                })
            }
        } else if (action === 'finish') {
            docked = false
            directSnap = true
            var fp = Kit.clamp(sim.actionTime / 0.9, 0, 1)
            var arcF = Math.sin(Math.PI * fp)
            tx = backPose.x + (isSun ? 1 : -1) * arcF * 24
            ty = backPose.y - arcF * 18
            ta = backPose.angleDeg + (isSun ? 1 : -1) * (1 - Rig.smooth(0, 1, fp)) * 360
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
    return results
}
