.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// tiance 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'tiance-changqiang'
var dustAt = 0.62
var bloomSpec = { count: 10, phase: 0.2,  rx: 14, ry: 10, speed: 46, speedAlt: 22, vyScale: 0.55, vyBias: -16, colors: ['#e64838', '#ff8c38', '#ffd84d', '#fff6d6'], accent: '#fff8e8', life: 0.74, lifeAlt: 0.14, kindA: 'star', kindB: 'mote', sizeA: 3.2, sizeB: 2.6 }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.62 && dancePhase < 0.84) || (action === 'practice' && dancePhase >= 0.76 && dancePhase < 0.94)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Tiance '龙牙破阵': crouch charge left -> explosive full-lane cavalry dash right -> vaulting dive slam!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.18) {
            var cu = Rig.smooth(0, 0.18, p)
            res.shiftX = -40 * cu
            res.squash = 0.16 * cu
            res.tilt = -0.12 * cu
        } else if (p < 0.34) {
            var t1 = Rig.smooth(0.18, 0.34, p)
            res.shiftX = Kit.mix(-40, 44, t1)
            res.liftY = Math.sin(Math.PI * t1) * 18
            res.tilt = 0.18 * Math.sin(Math.PI * t1)
            res.squash = -0.05 * Math.sin(Math.PI * t1)
        } else if (p < 0.50) {
            var t2 = (p - 0.34) / 0.16
            res.shiftX = Kit.mix(44, -18, Rig.smooth(0, 1, t2))
            res.liftY = Math.sin(Math.PI * t2) * 44
            res.tilt = -0.14 * Math.sin(Math.PI * t2)
            res.flipX = Kit.spinFlip(t2 * Math.PI * 2)
        } else if (p < 0.62) {
            var dU = (p - 0.50) / 0.12
            res.shiftX = Kit.mix(-18, 0, dU)
            res.liftY = (1 - dU * dU) * 18
            res.tilt = -0.08 * Math.sin(Math.PI * dU)
        } else if (p < 0.84) {
            var impT = (p - 0.62) / 0.22
            var decay = Math.max(0, 1 - impT / 0.55)
            res.shiftX = Math.sin((p - 0.62) * 90) * 5.5 * decay
            res.squash = impT < 0.42 ? Math.sin(Math.PI * impT / 0.42) * 0.18 : 0.04 * (1 - (impT - 0.42) / 0.58)
            res.tilt = -0.06 * decay
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
        }
        return true
    }
    if (action === 'practice') {
        // Tiance '枪舞傲血 · 战八方' (6.2s 3-act): 突·龙吟全屏奔袭(0..0.36) -> 战八方腾空大风车(0.36..0.72) -> 沧月坠枪破军震地(0.72..1.00)
        var tCyc = (actionTime % 6.2) / 6.2
        res.danceMode = 'practice'
        res.dancePhase = tCyc
        if (tCyc < 0.36) {
            var t1 = (tCyc / 0.36) * Math.PI * 2
            res.shiftX = enter * Math.sin(t1) * 46
            res.liftY = enter * Math.abs(Math.sin(t1 * 2)) * 18
            res.tilt = enter * Math.cos(t1) * 0.18
            res.flipX = Math.cos(t1) < 0 ? -1 : 1
        } else if (tCyc < 0.72) {
            var t2 = (tCyc - 0.36) / 0.36
            res.liftY = enter * (20 + Math.sin(Math.PI * t2) * 34)
            res.shiftX = enter * Math.sin(t2 * Math.PI * 4) * 18
            res.tilt = enter * Math.sin(t2 * Math.PI * 4) * 0.13
            res.flipX = Kit.spinFlip(t2 * Math.PI * 6)
        } else {
            var s3 = (tCyc - 0.72) / 0.28
            if (s3 < 0.32) {
                res.liftY = enter * (1 - Rig.smooth(0, 0.32, s3)) * 28
                res.tilt = enter * -0.07 * (s3 / 0.32)
            } else if (s3 < 0.58) {
                var st = (s3 - 0.32) / 0.26
                res.squash = enter * Math.sin(Math.PI * st) * 0.18
                res.shiftX = enter * Math.sin(st * 90) * 4.5 * (1 - st)
            } else {
                res.squash = enter * 0.04 * (1 - (s3 - 0.58) / 0.42)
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
        // Tiance '龙牙破阵': dynamic left/right lance lunges -> spin transition -> heroic planted spear grip + salute!
        var tp = kin.dancePhase
        var tEnv = Rig.smooth(0.08, 0.18, tp) * (1 - Rig.smooth(0.84, 0.94, tp))
        if (tp < 0.31) {
            target.x += (shoulder.x + (vLeft ? -52 : 36) - target.x) * tEnv
            target.y += (shoulder.y + (vLeft ? -6 : 8) - target.y) * tEnv
        } else if (tp < 0.52) {
            target.x += (shoulder.x + (vLeft ? -36 : 52) - target.x) * tEnv
            target.y += (shoulder.y + (vLeft ? 6 : -14) - target.y) * tEnv
        } else {
            target.x += (shoulder.x + (vLeft ? -40 : 38) - target.x) * tEnv
            target.y += (shoulder.y + (vLeft ? 6 : -14) - target.y) * tEnv
        }
        engaged = tEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        // Tiance '枪舞傲血·战八方': Act 1 alternating thrusts -> Act 2 whirlwind spin wings -> Act 3 leap slam!
        var tCyc = kin.dancePhase || ((ctx.actionTime % 6.2) / 6.2)
        if (tCyc < 0.36) {
            var tBeat = Math.floor((tCyc / 0.36) * 3)
            var tActLeft = tBeat !== 1
            target.x = shoulder.x + vSign * (vLeft === tActLeft ? 52 : 34)
            target.y = shoulder.y + (vLeft === tActLeft ? -6 : 8) - ctx.keyPulse * 4
        } else if (tCyc < 0.70) {
            var tOrb = ((tCyc - 0.36) / 0.34) * Math.PI * 4
            target.x = shoulder.x + vSign * (50 + Math.sin(tOrb) * 8)
            target.y = shoulder.y - 10 + Math.cos(tOrb + (vLeft ? 0 : Math.PI)) * 12
        } else {
            target.x = shoulder.x + (vLeft ? -42 : 38)
            target.y = shoulder.y + (vLeft ? (tCyc < 0.80 ? -16 : 8) : -14)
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
    var backSc = backPose ? backPose.scaleX : 0.90
    var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : -1
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
        slot.scale = backSc; slot.scaleYSign = backSy
    }

    var docked = true
    var tx = backPose ? backPose.x : 184
    var ty = backPose ? backPose.y : 254
    var ta = backPose ? backPose.angleDeg : -110
    var tScale = backSc, tSySign = backSy, front = false, directSnap = false
    state.legacy.strokes = []

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx; ty = s.groundY + 14; ta = 0; tScale = 0.84; tSySign = 1; front = true
    } else if (action === 'signature') {
        // 天策 '龙牙破阵·烈焰冲锋'：右手持枪连刺火龙锥 -> 腾空回旋火环横扫 -> 跃起震地插枪·冲天烈焰柱与三重炎阵光圈 -> 归鞘！
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var stampX = cx - 116, stampY = s.groundY - pw * 0.46 * 0.84
        var topPassY = Math.max(s.top + 52, crownTop - 28)
        var rhT = Kit.gripPoint(pose, 'right', cx + 48, feetY - 112)
        var lhT = Kit.gripPoint(pose, 'left', cx - 48, feetY - 112)
        if (p < 0.20) {
            var u0 = Rig.smooth(0, 0.20, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = Kit.mix(backPose.x, lhT.x - 36, u0) - a0 * 14
            ty = Kit.mix(backPose.y, lhT.y - 6, u0) - a0 * 12
            ta = Kit.mix(backPose.angleDeg, -172, u0)
            tScale = Kit.mix(backSc, 0.74, u0); tSySign = -1; front = u0 > 0.45
        } else if (p < 0.31) {
            var u1 = (p - 0.20) / 0.11
            var lung1 = Math.sin(Math.PI * Kit.clamp(u1 / 0.78, 0, 1))
            tx = Kit.clamp(lhT.x - 40 - lung1 * 22, 42, 418)
            ty = lhT.y - 4 - lung1 * 4
            ta = 186; tScale = 0.74; tSySign = -1; front = true
            var spX1 = Kit.clamp(tx - 64, 48, 412), tipX1 = Math.max(16, spX1 - 36 * lung1)
            Kit.pushBeam(state.legacy.strokes, spX1 + 42, ty + 2, tipX1, ty, '#e04838', '#fff4cf', 10.0, 0.94 * Math.max(0.28, lung1))
            Kit.pushRing(state.legacy.strokes, Math.max(44, tipX1 + 12), ty, 12 + 18 * u1, 22 + 18 * u1, '#ff8c38', '#ffe6a3', 3.4, (1 - u1 * 0.5) * 0.88)
            if (motion && state.legacy.sigStage < 1 && u1 >= 0.30) {
                state.legacy.sigStage = 1; state.glintAt = time
                state.spawnBurst(Math.max(46, tipX1, bloomSpec), ty, time)
            }
        } else if (p < 0.42) {
            var u2 = (p - 0.31) / 0.11
            if (u2 < 0.46) {
                var sw = Rig.smooth(0, 0.46, u2)
                tx = Kit.mix(cx - 108, cx + 98, sw)
                ty = Kit.mix(feetY - 124, topPassY, Math.sin(Math.PI * sw))
                ta = Kit.mix(186, 352, sw); tSySign = sw < 0.30 ? -1 : 1
                Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 124, 118, 54, -Math.PI, -Math.PI + sw * Math.PI, '#e04838', '#ffd84d', 7.2, 0.88)
            } else {
                var th2 = (u2 - 0.46) / 0.54
                var lung2 = Math.sin(Math.PI * Kit.clamp(th2 / 0.82, 0, 1))
                tx = Kit.clamp(rhT.x + 42 + lung2 * 22, 42, 418)
                ty = rhT.y - 4 - lung2 * 4
                ta = -8; tSySign = 1
                var spX2 = Kit.clamp(tx + 64, 48, 412), tipX2 = Math.min(444, spX2 + 34 * lung2)
                Kit.pushBeam(state.legacy.strokes, spX2 - 42, ty + 2, tipX2, ty - 2, '#e04838', '#fff4cf', 10.0, 0.94 * Math.max(0.28, lung2))
                Kit.pushRing(state.legacy.strokes, Math.min(416, tipX2 - 12), ty, 12 + 18 * th2, 22 + 18 * th2, '#ff8c38', '#ffe6a3', 3.4, (1 - th2 * 0.5) * 0.88)
                if (motion && state.legacy.sigStage < 2 && th2 >= 0.30) {
                    state.legacy.sigStage = 2; state.glintAt = time
                    state.spawnBurst(Math.min(414, tipX2, bloomSpec), ty, time)
                }
            }
            tScale = 0.74; front = true
        } else if (p < 0.52) {
            var u3 = Rig.smooth(0.42, 0.52, p)
            var lung3 = Math.sin(Math.PI * Kit.clamp(u3 / 0.85, 0, 1))
            tx = rhT.x + 46 + lung3 * 12; ty = rhT.y - 8 - lung3 * 28; ta = Kit.mix(-8, -42, u3)
            tScale = 0.76; tSySign = 1; front = true
            Kit.pushSlashArc(state.legacy.strokes, Kit.crescentArcPts(cx + 82, feetY - 142, 72, 92, -0.95, 0.50, 14),
                '#e04838', '#fff4cf', 9.0, 3.2, (1 - u3 * 0.55) * 0.92)
        } else if (p < 0.84) {
            if (p < 0.62) {
                var u4 = Rig.smooth(0.52, 0.62, p)
                if (u4 < 0.65) {
                    var u4a = u4 / 0.65
                    tx = Kit.mix(cx + 104, stampX, u4a); ty = topPassY - Math.sin(Math.PI * u4a) * 6; ta = Kit.mix(-42, -168, u4a)
                } else {
                    var u4b = (u4 - 0.65) / 0.35
                    tx = stampX; ty = Kit.mix(topPassY, stampY, u4b); ta = Kit.mix(-168, -90, u4b)
                }
                tScale = Kit.mix(0.76, 0.84, u4); tSySign = -1; front = true
            } else {
                var impT = (p - 0.62) / 0.22
                var decay = Math.max(0, 1 - impT / 0.55)
                tx = stampX; ty = stampY + Math.sin((p - 0.62) * 85) * 3.5 * decay
                ta = -90; tScale = 0.84; tSySign = -1; front = true
                if (motion && state.legacy.sigStage < 3 && p >= 0.62) {
                    state.legacy.sigStage = 3; state.glintAt = time
                    state.spawnDust(stampX, s.groundY, time); state.spawnDust(cx, s.groundY, time)
                    state.spawnBurst(stampX, stampY - 40, time, bloomSpec); state.spawnBurst(cx, crownTop - 8, time, bloomSpec)
                }
                var swOp = 1 - Rig.smooth(0.45, 1.0, impT)
                Kit.pushBeam(state.legacy.strokes, stampX, Math.max(s.top + 32, feetY - 216), stampX, s.groundY - 4,
                    '#e04838', '#fff4cf', 12.0, swOp * 0.94)
                Kit.pushRing(state.legacy.strokes, stampX, s.groundY - 3, 44 + impT * 88, 12 + impT * 22,
                    '#e04838', '#ffe6a3', 5.0, swOp * 0.92, 'rgba(224, 72, 56, 0.24)')
                Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 36 + impT * 80, 10 + impT * 20,
                    '#ff8c38', '#fffbe6', 4.0, swOp * 0.86)
                Kit.pushStarburst(state.legacy.strokes, stampX, s.groundY - 18, 36 + impT * 36, 13 + impT * 11, 8, impT * 1.4,
                    '#ffd84d', 2.8, swOp * 0.90, 'rgba(255, 140, 56, 0.20)')
            }
        } else {
            var u5 = Rig.smooth(0.84, 1.0, p)
            var a5 = Math.sin(Math.PI * u5)
            tx = Kit.mix(stampX, backPose.x, u5) - a5 * 18
            ty = Kit.mix(stampY, backPose.y, u5) - a5 * 16
            ta = Kit.mix(-90, backPose.angleDeg - 360, u5)
            tScale = Kit.mix(0.84, backSc, u5); tSySign = backSy; front = u5 < 0.25
        }
    } else if (practicing) {
        // 天策 '枪舞傲血·战八方' 3段枪阵：
        // Act 1 (0.00..0.36): 左右敏捷穿刺火龙连击(手联动) ->
        // Act 2 (0.36..0.70): 自转高速战八方火龙卷风环绕枪阵 ->
        // Act 3 (0.70..1.00): 破重围跃地插枪·冲天烈焰柱+三重炎环！
        docked = false
        var cyc = kin.dancePhase || ((sim.actionTime % 6.2) / 6.2)
        var cycleNum = Math.floor(sim.actionTime / 6.2)
        var topPassY2 = Math.max(s.top + 52, crownTop - 28)
        var rhP = Kit.gripPoint(pose, 'right', cx + 48, feetY - 110)
        var lhP = Kit.gripPoint(pose, 'left', cx - 48, feetY - 110)
        if (cyc < 0.36) {
            directSnap = cyc > 0.03
            var u1 = cyc / 0.36
            var beat = Math.floor(u1 * 3)
            var bFrac = (u1 * 3) % 1
            var gp = beat === 1 ? rhP : lhP
            var dirT = gp.x >= cx ? 1 : -1
            var lung = Math.sin(Math.PI * Kit.clamp(bFrac / 0.78, 0, 1))
            tx = Kit.clamp(cx + dirT * (88 + lung * 28), 44, 416)
            ty = Kit.clamp(gp.y - 6 - (beat === 2 ? 14 : 0) - lung * 6, 44, s.groundY - 16)
            ta = dirT > 0 ? (-6 - beat * 4) : (186 - beat * 4)
            tScale = 0.72; tSySign = dirT; front = true
            var tipX = Kit.clamp(tx + dirT * 56, 46, 414)
            var endX = Kit.clamp(tipX + dirT * (28 + 38 * lung), 18, 442)
            Kit.pushBeam(state.legacy.strokes, tx, ty, endX, ty - dirT * 4, '#e04838', '#fff4cf', 9.5, (1 - bFrac * 0.45) * 0.94)
            Kit.pushRing(state.legacy.strokes, Kit.clX(tipX + dirT * 18), ty, 12 + bFrac * 24, 18 + bFrac * 22, '#ff8c38', '#ffe6a3', 3.2, (1 - bFrac) * 0.88)
            if (motion && bFrac >= 0.24 && state.legacy.shotKey !== cycleNum * 10 + beat) {
                state.legacy.shotKey = cycleNum * 10 + beat; state.glintAt = time
                state.spawnBurst(endX, ty, time, bloomSpec)
            }
        } else if (cyc < 0.70) {
            var u2 = (cyc - 0.36) / 0.34
            var th = -Math.PI * 0.5 + u2 * Math.PI * 4.5
            var orx = 136, ory = 38, ocy = feetY - 114
            tx = cx + Math.cos(th) * orx
            ty = ocy + Math.sin(th) * ory
            ta = Math.atan2(Math.cos(th) * ory, -Math.sin(th) * orx) * 180 / Math.PI
            var depth = Math.sin(th)
            front = depth >= -0.35
            tScale = 0.72 + depth * 0.10
            tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
            Kit.pushSpiralArc(state.legacy.strokes, cx, ocy, orx, ory, th - 1.4, th + 0.18, '#e04838', '#fff4cf', 8.4, 0.94)
            Kit.pushSpiralArc(state.legacy.strokes, cx, Math.max(s.top + 84, crownTop - 16), 86, 24, th * 1.4, th * 1.4 + 2.4, '#ff8c38', '#ffe6a3', 5.0, 0.84)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 86 + Math.sin(u2 * Math.PI * 2) * 16, 21,
                '#e04838', '#ffd84d', 4.2, 0.84, 'rgba(224, 72, 56, 0.18)')
            if (motion && time - state.trailAt >= 0.068) {
                state.trailAt = time
                state.spawn({
                    kind: Math.random() < 0.45 ? 'star' : 'mote',
                    x: tx, y: ty, vx: (Math.random() - 0.5) * 20, vy: -18,
                    size: 2.3, born: time, life: 0.44, color: Math.random() < 0.5 ? '#e04838' : '#ffd84d', accent: '#fff6d6'
                })
            }
        } else {
            directSnap = true
            var u3 = (cyc - 0.70) / 0.30
            var pX = cx - 116, pGroundY = s.groundY - pw * 0.46 * 0.84
            if (u3 < 0.34) {
                var a3 = Rig.smooth(0, 0.34, u3)
                tx = Kit.mix(cx + 96, pX, a3)
                ty = Kit.mix(feetY - 122, topPassY2, Math.sin(Math.PI * a3))
                ta = Kit.mix(-12, -90, a3); tScale = Kit.mix(0.72, 0.84, a3); tSySign = -1
            } else if (u3 < 0.84) {
                var impP = Math.sin(Math.PI * Kit.clamp((u3 - 0.34) / 0.14, 0, 1)) * 3.5
                tx = pX; ty = pGroundY + impP; ta = -90; tScale = 0.84; tSySign = -1
                if (motion && state.legacy.auxKey !== cycleNum) {
                    state.legacy.auxKey = cycleNum; state.glintAt = time
                    state.spawnDust(pX, s.groundY, time); state.spawnBurst(pX, pGroundY - 38, time, bloomSpec)
                }
                var wU = (u3 - 0.34) / 0.50
                var wOp = 1 - Rig.smooth(0.45, 1.0, wU)
                Kit.pushBeam(state.legacy.strokes, pX, Math.max(s.top + 32, feetY - 216), pX, s.groundY - 4,
                    '#e04838', '#fff4cf', 12.0, wOp * 0.94)
                Kit.pushRing(state.legacy.strokes, pX, s.groundY - 3, 42 + wU * 88, 11 + wU * 22,
                    '#e04838', '#ffe6a3', 5.0, wOp * 0.92, 'rgba(224, 72, 56, 0.24)')
                Kit.pushRing(state.legacy.strokes, cx, s.groundY - 3, 32 + wU * 74, 9 + wU * 18,
                    '#ff8c38', '#fffbe6', 3.8, wOp * 0.86)
                Kit.pushStarburst(state.legacy.strokes, pX, s.groundY - 18, 34 + wU * 34, 13 + wU * 10, 8, wU * 1.4,
                    '#ffd84d', 2.8, wOp * 0.90)
            } else {
                var retU = Rig.smooth(0.84, 1.0, u3)
                tx = Kit.mix(pX, lhP.x - 38, retU); ty = Kit.mix(pGroundY, lhP.y - 6, retU)
                ta = Kit.mix(-90, 186, retU); tScale = Kit.mix(0.84, 0.72, retU); tSySign = -1
            }
            front = true
        }
    } else if (action === 'rest') {
        docked = false
        tx = cx - 4; ty = 356 + (motion ? Math.sin(time * 1.6) * 3.5 : 0)
        ta = motion ? Math.sin(time * 1.1) * 2.5 : 0; tScale = 0.84; tSySign = 1; front = true
        if (motion && time - state.trailAt >= 0.50) {
            state.trailAt = time
            state.spawn({
                kind: 'mote', x: tx + (Math.random() - 0.5) * 80, y: ty - 6,
                vx: (Math.random() - 0.5) * 6, vy: -14,
                size: 2.1, born: time, life: 0.72, color: '#e04838', accent: '#ffe6a3'
            })
        }
    } else if (action === 'finish') {
        docked = false
        directSnap = true
        var fp = Kit.clamp(sim.actionTime / 0.9, 0, 1)
        var arcF = Math.sin(Math.PI * fp)
        tx = backPose.x - arcF * 28
        ty = backPose.y - arcF * 22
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
        var k = Kit.approach(practicing ? 13 : 10, dt)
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
