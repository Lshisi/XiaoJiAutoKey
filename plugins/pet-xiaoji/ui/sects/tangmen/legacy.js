.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// tangmen 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'tangmen-qianjinu'
var dustAt = 0.74
var bloomSpec = { count: 9,  phase: 0.18, rx: 12, ry: 9,  speed: 46, speedAlt: 20, vyScale: 0.56, vyBias: -14, colors: ['#46d6c4', '#ffd978', '#e8fffb', '#2b7d75'], accent: '#ffffff', life: 0.68, lifeAlt: 0.12, kindA: 'star', kindB: 'diamond', sizeA: 3.0, sizeB: 2.8 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.64 && dancePhase < 0.84) || (action === 'practice' && ((dancePhase >= 0.48 && dancePhase < 0.65) || (dancePhase >= 0.80 && dancePhase < 0.93)))
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Tangmen '暴雨梨花针 · 天绝地灭': crouch snap -> agile dash hops -> high aerial 360° flipX barrage!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.shiftX = -24 * Rig.smooth(0, 0.16, p)
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.14
            res.tilt = -0.09 * Rig.smooth(0, 0.16, p)
        } else if (p < 0.42) {
            var vSub = (p - 0.16) / 0.26
            var hopP = Math.sin(vSub * Math.PI * 2)
            res.shiftX = hopP * 38
            res.liftY = Math.abs(hopP) * 22
            res.tilt = hopP * 0.12
            res.flipX = vSub < 0.5 ? 1 : -1
        } else if (p < 0.84) {
            var bu = (p - 0.42) / 0.42
            if (bu < 0.25) {
                var jA = Rig.smooth(0, 0.25, bu)
                res.liftY = jA * 56
                res.shiftX = -16 * jA
                res.squash = -0.07 * Math.sin(Math.PI * jA)
            } else if (bu < 0.78) {
                var hv = (bu - 0.25) / 0.53
                res.liftY = 56 + Math.sin(hv * Math.PI * 2) * 6
                res.shiftX = -16 + Math.sin(hv * Math.PI * 4) * 14
                res.tilt = -0.09 + Math.cos(hv * Math.PI * 4) * 0.09
                res.flipX = Kit.spinFlip(hv * Math.PI * 2)
            } else {
                var dB = (bu - 0.78) / 0.22
                res.liftY = (1 - Rig.smooth(0, 0.55, dB)) * 56
                res.shiftX = Kit.mix(-16, 0, dB)
                res.squash = dB > 0.35 ? Math.sin(Math.PI * (dB - 0.35) / 0.65) * 0.14 : 0
            }
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
        }
        return true
    }
    if (action === 'practice') {
        // Tangmen '千机连射 · 鬼斧追命' (5.6s 3-act): 飞星遁影(0..0.34) -> 天罗地网360散射(0.34..0.68) -> 鬼斧追命巨箭(0.68..1.00)
        var mCyc = (actionTime % 5.6) / 5.6
        res.danceMode = 'practice'
        res.dancePhase = mCyc
        if (mCyc < 0.34) {
            var ls = (mCyc / 0.34) * Math.PI * 2
            res.shiftX = enter * Math.cos(ls) * 44
            res.liftY = enter * Math.abs(Math.sin(ls * 1.5)) * 22
            res.tilt = enter * Math.sin(ls) * 0.14
            res.flipX = Math.cos(ls) < -0.25 ? -1 : 1
        } else if (mCyc < 0.68) {
            var a2 = (mCyc - 0.34) / 0.34
            res.liftY = enter * (20 + Math.sin(Math.PI * a2) * 36)
            res.shiftX = enter * Math.sin(a2 * Math.PI * 2) * 16
            res.tilt = enter * Math.cos(a2 * Math.PI * 2) * 0.10
            res.flipX = Kit.spinFlip(a2 * Math.PI * 4)
        } else {
            var zs = (mCyc - 0.68) / 0.32
            if (zs < 0.42) {
                var zc = Rig.smooth(0, 0.42, zs)
                res.shiftX = enter * Kit.mix(0, -46, zc)
                res.squash = enter * 0.16 * zc
                res.tilt = enter * -0.10 * zc
            } else if (zs < 0.80) {
                var zf = (zs - 0.42) / 0.38
                var rk2 = Math.sin(Math.PI * Kit.clamp(zf / 0.62, 0, 1))
                res.shiftX = enter * (-46 - 14 * rk2)
                res.tilt = enter * (-0.10 - 0.10 * rk2)
                res.liftY = enter * 16 * rk2
            } else {
                var zr = Rig.smooth(0.80, 1.0, zs)
                res.shiftX = enter * Kit.mix(-46, 0, zr)
                res.squash = enter * Math.sin(Math.PI * zr) * 0.07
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
        // Tangmen '暴雨梨花针': level crossbow aiming arms with alternating left/right recoil -> elevated fan aim!
        var mp = kin.dancePhase
        var mEnv = Rig.smooth(0.08, 0.18, mp) * (1 - Rig.smooth(0.84, 0.94, mp))
        if (mp < 0.32) {
            target.x += (shoulder.x + (vLeft ? -48 : 34) - target.x) * mEnv
            target.y += (shoulder.y + (vLeft ? -6 : 6) - target.y) * mEnv
        } else {
            target.x += (shoulder.x + (vLeft ? -36 : 48) - target.x) * mEnv
            target.y += (shoulder.y + (vLeft ? 6 : -14) - target.y) * mEnv
        }
        engaged = mEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        // Tangmen '千机连射': guerrilla 3-angle aim -> spin barrel roll & aerial fan -> sniper brace & recoil!
        var mCyc = kin.dancePhase || ((ctx.actionTime % 5.6) / 5.6)
        if (mCyc < 0.34) {
            var lIdx = Math.min(2, Math.floor((mCyc / 0.34) * 3))
            var lBounce = Math.sin(((mCyc / 0.34) * 3 % 1) * Math.PI)
            target.x = shoulder.x + (vLeft ? -48 + lBounce * 8 : 36 + lBounce * 6)
            target.y = shoulder.y + (vLeft ? (lIdx === 0 ? 6 : lIdx === 1 ? -4 : -16) : 4 - lBounce * 8)
        } else if (mCyc < 0.68) {
            target.x = shoulder.x + vSign * 48
            target.y = shoulder.y + (mCyc < 0.44 ? -18 : -10 + Math.sin(ctx.time * 12 + vSign) * 6)
        } else if (mCyc < 0.81) {
            target.x = shoulder.x + (vLeft ? -40 : 50)
            target.y = shoulder.y + (vLeft ? 10 : -12)
        } else if (mCyc < 0.93) {
            target.x = shoulder.x + vSign * 48
            target.y = shoulder.y - 16 + Math.sin(ctx.time * 18) * 6
        } else {
            target.x = shoulder.x + vSign * 42
            target.y = shoulder.y - 14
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
    var backSc = backPose ? backPose.scaleX : 0.84
    var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : 1
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
        slot.scale = backSc; slot.scaleYSign = backSy
    }

    var docked = true
    var tx = backPose ? backPose.x : 182
    var ty = backPose ? backPose.y : 258
    var ta = backPose ? backPose.angleDeg : -130
    var tScale = backSc, tSySign = backSy, front = false, directSnap = false
    state.legacy.strokes = []
    var topPassY = Math.max(s.top + 54, crownTop - 28)

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx - 102; ty = s.groundY - 6; ta = -16; tScale = 0.72; tSySign = 1; front = true
    } else if (action === 'signature') {
        // 唐门 '暴雨梨花针·天女散花'：擎弩左手速射连矢 -> 空翻旋弩凌空 -> 五道机关天女散花箭雨与青金冲击星阵 -> 归位！
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var lhM = Kit.gripPoint(pose, 'left', cx - 64, feetY - 114)
        var rhM = Kit.gripPoint(pose, 'right', cx + 64, feetY - 114)
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = Kit.mix(backPose.x, lhM.x - 36, u0) - a0 * 14
            ty = Kit.mix(backPose.y, lhM.y - 6, u0) - a0 * 10
            ta = Kit.mix(backPose.angleDeg, -176, u0)
            tScale = Kit.mix(backSc, 0.82, u0); tSySign = 1; front = u0 > 0.45
        } else if (p < 0.32) {
            var vSub = ((p - 0.18) / 0.14) * 2
            var vIdx = Math.floor(vSub)
            var vFrac = vSub - vIdx
            var recoil = Math.sin(Math.PI * Kit.clamp(vFrac / 0.55, 0, 1))
            tx = Kit.clamp(lhM.x - 38 + recoil * 12, 42, 418)
            ty = lhM.y - 6 - vIdx * 10
            ta = 182; tScale = 0.82; tSySign = 1; front = true
            var tipLx = Kit.clamp(tx - 44, 40, 420)
            var endLx = Math.max(18, tipLx - (48 + Kit.clamp(vFrac * 1.5, 0, 1) * 44))
            Kit.pushBeam(state.legacy.strokes, tipLx, ty, endLx, ty, '#3d998c', '#e8fffb', 8.5, (1 - vFrac * 0.5) * 0.96)
            Kit.pushRing(state.legacy.strokes, tipLx - 4, ty, 10 + vFrac * 16, 16 + vFrac * 18, '#ffd978', '#ffffff', 3.0, (1 - vFrac) * 0.88)
            if (motion && state.legacy.sigStage < vIdx + 1) {
                state.legacy.sigStage = vIdx + 1; state.glintAt = time
                state.spawnBurst(tipLx - 8, ty, time, bloomSpec)
            }
        } else if (p < 0.46) {
            var rSub = (p - 0.32) / 0.14
            if (rSub < 0.44) {
                var sw = Rig.smooth(0, 0.44, rSub)
                tx = Kit.mix(cx - 108, cx + 108, sw); ty = Kit.mix(feetY - 126, topPassY, Math.sin(Math.PI * sw))
                ta = Kit.mix(182, 356, sw)
                Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 130, 114, 48, -Math.PI, -Math.PI + sw * Math.PI, '#3d998c', '#ffd978', 6.4, 0.86)
            } else {
                var rv = (rSub - 0.44) / 0.56
                var recR = Math.sin(Math.PI * Kit.clamp(rv / 0.55, 0, 1))
                tx = Kit.clamp(rhM.x + 38 - recR * 12, 42, 418); ty = rhM.y - 6; ta = -4
                var tipRx = Kit.clamp(tx + 44, 40, 420)
                var endRx = Math.min(442, tipRx + 48 + Kit.clamp(rv * 1.5, 0, 1) * 44)
                Kit.pushBeam(state.legacy.strokes, tipRx, ty, endRx, ty, '#3d998c', '#e8fffb', 8.5, (1 - rv * 0.5) * 0.96)
                Kit.pushRing(state.legacy.strokes, tipRx + 4, ty, 10 + rv * 16, 16 + rv * 18, '#ffd978', '#ffffff', 3.0, (1 - rv) * 0.88)
                if (motion && state.legacy.sigStage < 3) {
                    state.legacy.sigStage = 3; state.glintAt = time
                    state.spawnBurst(tipRx + 8, ty, time, bloomSpec)
                }
            }
            tScale = 0.82; tSySign = 1; front = true
        } else if (p < 0.84) {
            var bu = (p - 0.46) / 0.38
            tx = rhM.x + 42 - (bu >= 0.24 && bu < 0.74 ? Math.sin(bu * Math.PI * 16) * 4 : 0)
            ty = Math.max(s.top + 66, feetY - 148)
            ta = Kit.mix(-4, 42, Rig.smooth(0, 0.24, bu))
            tScale = 0.84; tSySign = 1; front = true
            if (p >= 0.52) {
                var fU = (p - 0.52) / 0.32
                var fOp = 1 - Rig.smooth(0.55, 1.0, fU)
                var fReach = Kit.clamp(fU * 2.8, 0.2, 1)
                var originX = Kit.clamp(tx + Math.cos(ta * Math.PI / 180) * 36, 40, 420)
                var originY = Kit.clamp(ty + Math.sin(ta * Math.PI / 180) * 36, 40, 390)
                var targets = [cx + 68, cx + 96, cx + 124, cx + 152, cx + 180]
                for (var bi = 0; bi < targets.length; ++bi) {
                    var gx = Kit.clamp(Kit.mix(originX, targets[bi], fReach), 22, 438)
                    var gy = Kit.mix(originY, s.groundY - 4, fReach)
                    Kit.pushBeam(state.legacy.strokes, originX, originY, gx, gy,
                        bi % 2 === 0 ? '#3d998c' : '#ffd978', '#e8fffb', bi === 2 ? 7.4 : 5.4, 0.94 * fOp)
                }
                Kit.pushRing(state.legacy.strokes, cx + 124, s.groundY - 3, 30 + fU * 56, 10 + fU * 16,
                    '#3d998c', '#c8fff5', 4.6, 0.88 * fOp, 'rgba(61, 153, 140, 0.20)')
                Kit.pushStarburst(state.legacy.strokes, cx + 124, s.groundY - 14, 24 + fU * 26, 10 + fU * 8, 8, fU * 1.4,
                    '#ffd978', 2.4, 0.86 * fOp)
                if (motion && state.legacy.sigStage < 4) {
                    state.legacy.sigStage = 4; state.glintAt = time
                    state.spawnDust(cx + 124, s.groundY, time)
                    state.spawnBurst(cx + 124, s.groundY - 12, time, bloomSpec)
                    state.spawnBurst(originX, originY, time, bloomSpec)
                }
            }
        } else {
            var u3 = Rig.smooth(0.84, 1.0, p)
            if (u3 < 0.65) {
                var u3a = u3 / 0.65
                tx = Kit.mix(cx + 114, backPose.x, u3a); ty = topPassY - Math.sin(Math.PI * u3a) * 6; ta = Kit.mix(42, backPose.angleDeg, u3a)
            } else {
                var u3b = (u3 - 0.65) / 0.35
                tx = backPose.x; ty = Kit.mix(topPassY, backPose.y, u3b); ta = backPose.angleDeg
            }
            tScale = Kit.mix(0.84, backSc, u3); tSySign = backSy; front = u3 < 0.30
        }
    } else if (practicing) {
        // 唐门 '千机连射·追命贯日' 3段机关弩连击：
        // Act 1 (0.00..0.34): 左手持弩游击三连仰角连射+青金矢束光环(手联动) ->
        // Act 2 (0.34..0.68): 自转飞星空翻旋弩360° -> 天女散花四矢扇形狂轰+双层激波圈 ->
        // Act 3 (0.68..1.00): 俯身追命狙击锁定准星光环 -> 全横屏'追命贯日箭'金青激光贯通波+星芒爆裂！
        docked = false
        directSnap = kin.dancePhase > 0.04
        var cyc = kin.dancePhase || ((sim.actionTime % 5.6) / 5.6)
        var cycleNum = Math.floor(sim.actionTime / 5.6)
        var lhP = Kit.gripPoint(pose, 'left', cx - 64, feetY - 114)
        var rhP = Kit.gripPoint(pose, 'right', cx + 64, feetY - 114)
        if (cyc < 0.34) {
            var lSub = (cyc / 0.34) * 3
            var lIdx = Math.floor(lSub)
            var lFrac = lSub - lIdx
            var aimOut = lhP.x >= cx ? 1 : -1
            var aimDegs = aimOut > 0 ? [24, -2, -28] : [156, 182, 208]
            var aimDeg = aimDegs[Math.min(2, lIdx)]
            var rad = aimDeg * Math.PI / 180
            var recL = Math.sin(Math.PI * Kit.clamp(lFrac / 0.52, 0, 1))
            tx = Kit.clamp(cx + aimOut * 96 - Math.cos(rad) * recL * 12, 44, 416)
            ty = lhP.y - 6 - lIdx * 10 - Math.sin(rad) * recL * 10
            ta = aimDeg; tScale = 0.82; tSySign = 1; front = true
            var tipX = Kit.clamp(tx + Math.cos(rad) * 38, 40, 420)
            var tipY = Kit.clamp(ty + Math.sin(rad) * 38, 36, 400)
            var boltDist = 66 + Kit.clamp(lFrac * 1.5, 0, 1) * 66
            for (var bi = 0; bi < 2; ++bi) {
                var r2 = (aimDeg + (bi === 0 ? -4 : 4)) * Math.PI / 180
                var ex = Kit.clamp(tipX + Math.cos(r2) * boltDist, 18, 442)
                var ey = Kit.clamp(tipY + Math.sin(r2) * boltDist, 26, 410)
                Kit.pushBeam(state.legacy.strokes, tipX, tipY, ex, ey, bi === 0 ? '#3d998c' : '#ffd978', '#e8fffb', 7.4, (1 - lFrac * 0.5) * 0.96)
            }
            var ix = Kit.clamp(tipX + Math.cos(rad) * 116, 38, 422)
            var iy = Kit.clamp(tipY + Math.sin(rad) * 116, 38, 400)
            Kit.pushRing(state.legacy.strokes, ix, iy, 10 + lFrac * 24, 10 + lFrac * 24, '#c8fff5', '#ffffff', 3.0, (1 - lFrac) * 0.88)
            if (motion && lFrac >= 0.14 && state.legacy.shotKey !== cycleNum * 20 + lIdx) {
                state.legacy.shotKey = cycleNum * 20 + lIdx; state.glintAt = time
                state.spawnBurst(tipX - 4, tipY, time, bloomSpec); state.spawnBurst(ix, iy, time, bloomSpec)
            }
        } else if (cyc < 0.68) {
            var a2 = (cyc - 0.34) / 0.34
            if (a2 < 0.29) {
                var tw = Rig.smooth(0, 0.29, a2)
                tx = Kit.mix(cx - 104, cx + 102, tw)
                ty = Kit.mix(feetY - 134, topPassY, Math.sin(Math.PI * tw)) - Math.sin(Math.PI * tw) * 10
                ta = Kit.mix(208, 360 + 50, tw); tScale = 0.82; tSySign = 1; front = true
                Kit.pushSpiralArc(state.legacy.strokes, tx, ty, 38, 30, tw * 8, tw * 8 + 2.6, '#3d998c', '#c8fff5', 5.8, Math.sin(Math.PI * tw) * 0.92)
                Kit.pushSpiralArc(state.legacy.strokes, tx, ty, 38, 30, tw * 8 + Math.PI, tw * 8 + Math.PI + 2.6, '#ffd978', '#ffffff', 4.6, Math.sin(Math.PI * tw) * 0.88)
            } else {
                var fAll = (a2 - 0.29) / 0.71
                var bSub = fAll * 2
                var bIdx = Math.floor(bSub)
                var bFrac = bSub - bIdx
                var baseAng = Kit.mix(46, 18, fAll)
                var recB = Math.sin(Math.PI * Kit.clamp(bFrac / 0.5, 0, 1))
                var br = baseAng * Math.PI / 180
                tx = Kit.clamp(rhP.x + 38 - Math.cos(br) * recB * 10, 42, 418)
                ty = Math.max(s.top + 66, rhP.y - 16 - Math.sin(br) * recB * 8)
                ta = baseAng; tScale = 0.82; tSySign = 1; front = true
                var mX = Kit.clamp(tx + Math.cos(br) * 38, 40, 420)
                var mY = Kit.clamp(ty + Math.sin(br) * 38, 36, 396)
                var fDist = 72 + Kit.clamp(bFrac * 1.8, 0, 1) * 78
                var fanOff = [-14, -4, 4, 14]
                var impX = mX, impY = mY
                for (var fi = 0; fi < fanOff.length; ++fi) {
                    var fr = (baseAng + fanOff[fi]) * Math.PI / 180
                    var fx = Kit.clamp(mX + Math.cos(fr) * fDist, 18, 442)
                    var fy = Kit.clamp(mY + Math.sin(fr) * fDist, 26, s.groundY - 4)
                    if (fi === 1) { impX = Kit.clamp(fx, 62, 398); impY = Kit.clamp(fy, 60, s.groundY - 12) }
                    Kit.pushBeam(state.legacy.strokes, mX, mY, fx, fy, fi % 2 === 1 ? '#ffd978' : '#3d998c', '#e8fffb', 6.4, (1 - bFrac * 0.5) * 0.94)
                }
                Kit.pushRing(state.legacy.strokes, impX, impY, 16 + bFrac * 28, (16 + bFrac * 28) * 0.42,
                    '#3d998c', '#c8fff5', 3.6, (1 - bFrac) * 0.88, 'rgba(61, 153, 140, 0.16)')
                if (motion && bFrac >= 0.14 && state.legacy.shotKey !== cycleNum * 20 + 5 + bIdx) {
                    state.legacy.shotKey = cycleNum * 20 + 5 + bIdx; state.glintAt = time
                    state.spawnBurst(mX + 4, mY + 4, time, bloomSpec); state.spawnBurst(impX, impY, time, bloomSpec)
                    if (bIdx === 0) state.spawnDust(impX, s.groundY, time)
                }
            }
        } else {
            var zSub = (cyc - 0.68) / 0.32
            var aimZ = -14
            var radZ = aimZ * Math.PI / 180
            var lockX = 414, lockY = Math.max(s.top + 70, feetY - 156)
            if (zSub < 0.41) {
                var zc = Rig.smooth(0, 0.41, zSub)
                tx = rhP.x + 36 + Math.sin(zc * Math.PI * 10) * 2.2
                ty = rhP.y - 4; ta = aimZ; tScale = 0.82 + zc * 0.08; tSySign = 1; front = true
                var mzX = Kit.clamp(tx + Math.cos(radZ) * 42, 40, 420), mzY = Kit.clamp(ty + Math.sin(radZ) * 42, 36, 396)
                var cgR = 26 - zc * 12
                Kit.pushSpiralArc(state.legacy.strokes, mzX, mzY, cgR, cgR, zc * 4.5, zc * 4.5 + 3.2, '#3d998c', '#c8fff5', 5.0, Math.sin(Math.PI * zc) * 0.90)
                var retOp = 0.90 * Math.sin(Math.PI * Kit.clamp(zc * 1.15, 0, 1))
                var r1 = 30 - zc * 14, r2 = 18 - zc * 8
                Kit.pushRing(state.legacy.strokes, lockX, lockY, r1, r1, '#3d998c', '#c8fff5', 3.4, retOp)
                Kit.pushRing(state.legacy.strokes, lockX, lockY, r2, r2, '#ffd978', '#ffffff', 2.4, retOp)
                var offT = 28 - zc * 14, tickLen = 10
                state.legacy.strokes.push(
                    { d: 'M' + lockX.toFixed(1) + ' ' + (lockY - offT - tickLen).toFixed(1) + 'L' + lockX.toFixed(1) + ' ' + (lockY - offT).toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp },
                    { d: 'M' + lockX.toFixed(1) + ' ' + (lockY + offT).toFixed(1) + 'L' + lockX.toFixed(1) + ' ' + (lockY + offT + tickLen).toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp },
                    { d: 'M' + (lockX - offT - tickLen).toFixed(1) + ' ' + lockY.toFixed(1) + 'L' + (lockX - offT).toFixed(1) + ' ' + lockY.toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp },
                    { d: 'M' + (lockX + offT).toFixed(1) + ' ' + lockY.toFixed(1) + 'L' + (lockX + offT + tickLen).toFixed(1) + ' ' + lockY.toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp }
                )
            } else if (zSub < 0.78) {
                var zf = (zSub - 0.41) / 0.37
                var recZ = Math.sin(Math.PI * Kit.clamp(zf / 0.48, 0, 1))
                tx = rhP.x + 36 - Math.cos(radZ) * recZ * 16
                ty = rhP.y - 4 - Math.sin(radZ) * recZ * 12
                ta = aimZ; tScale = 0.88; tSySign = 1; front = true
                var tipZ = Kit.clamp(tx + Math.cos(radZ) * 42, 40, 420)
                var tipZY = Kit.clamp(ty + Math.sin(radZ) * 42, 36, 396)
                var endZ = 442
                var endZY = Kit.clamp(tipZY + (endZ - tipZ) * Math.tan(radZ), 26, 408)
                var zOp = 1 - Rig.smooth(0.48, 1.0, zf)
                Kit.pushBeam(state.legacy.strokes, tipZ, tipZY, endZ, endZY, '#ffd978', '#ffffff', 13.5, zOp)
                var pNx = -Math.sin(radZ) * 8, pNy = Math.cos(radZ) * 8
                for (var fl = -1; fl <= 1; fl += 2) {
                    Kit.pushBeam(state.legacy.strokes, tipZ + pNx * fl, Kit.clamp(tipZY + pNy * fl, 26, 408),
                        endZ, Kit.clamp(endZY + pNy * fl, 26, 408), '#3d998c', '#c8fff5', 4.6, zOp * 0.85)
                }
                var ringTs = [0.20, 0.52, 0.82]
                for (var si = 0; si < ringTs.length; ++si) {
                    var sx = Kit.mix(tipZ, endZ, ringTs[si]), sy = Kit.mix(tipZY, endZY, ringTs[si])
                    var rS = (12 + si * 7) + zf * 26
                    Kit.pushRing(state.legacy.strokes, sx, sy, rS * 0.44, rS, si === 1 ? '#3d998c' : '#c8fff5', '#ffffff', 3.2, zOp * 0.88)
                }
                Kit.pushStarburst(state.legacy.strokes, lockX, lockY, 22 + zf * 24, 9 + zf * 8, 8, zf * 1.4, '#ffd978', 2.6, zOp * 0.92)
                if (motion && state.legacy.shotKey !== cycleNum * 20 + 15) {
                    state.legacy.shotKey = cycleNum * 20 + 15; state.glintAt = time
                    state.spawnBurst(tipZ + 8, tipZY, time, bloomSpec); state.spawnBurst(lockX, lockY, time, bloomSpec)
                }
            } else {
                var retU = Rig.smooth(0.78, 1.0, zSub)
                tx = Kit.mix(cx + 102, cx - 104, retU)
                ty = Kit.mix(feetY - 122, topPassY, Math.sin(Math.PI * retU)) - Math.sin(Math.PI * retU) * 6
                ta = Kit.mix(-14, 158, retU); tScale = 0.82; tSySign = 1; front = true
            }
        }
    } else if (action === 'rest') {
        docked = false
        tx = cx - 4; ty = 354 + (motion ? Math.sin(time * 1.6) * 3.0 : 0)
        ta = -6 + (motion ? Math.sin(time * 1.1) * 2.5 : 0); tScale = 0.80; tSySign = 1; front = true
        if (motion && time - state.trailAt >= 0.56) {
            state.trailAt = time
            state.spawn({
                kind: 'mote', x: tx + (Math.random() - 0.5) * 64, y: ty - 10,
                vx: (Math.random() - 0.5) * 8, vy: -16,
                size: 2.2, born: time, life: 0.72, color: '#3d998c', accent: '#c8fff5'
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
