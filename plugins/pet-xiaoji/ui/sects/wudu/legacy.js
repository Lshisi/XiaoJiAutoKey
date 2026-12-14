.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// wudu 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'wudu-chongdi'
var dustAt = 0.68
var bloomSpec = { count: 8,  phase: 0.22, rx: 14, ry: 10, speed: 44, speedAlt: 18, vyScale: 0.56, vyBias: -16, colors: ['#9a68e8', '#3ad0c4', '#e3c9ff', '#ffe58f'], accent: '#f6eeff', life: 0.84, lifeAlt: 0.14, kind: function(i) { return i % 3 === 2 ? 'star' : 'butterfly' }, size: function(i) { return i % 3 === 2 ? 2.6 : 2.9 } }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.56 && dancePhase < 0.84) || (action === 'practice' && dancePhase >= 0.70 && dancePhase < 0.94)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Wudu '千蝶吐瑞 · 圣手织天': nimble hop -> high spinning butterfly twirl -> exalted arms-wide lotus burst!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.11
        } else if (p < 0.56) {
            var wu = (p - 0.16) / 0.40
            res.liftY = 12 + Math.sin(Math.PI * wu) * 32
            res.shiftX = Math.sin(wu * Math.PI * 2) * 28
            res.tilt = Math.cos(wu * Math.PI * 2) * 0.11
            res.flipX = Kit.spinFlip(wu * Math.PI * 2)
        } else if (p < 0.84) {
            var wfu = (p - 0.56) / 0.28
            res.liftY = Math.sin(Math.PI * wfu) * 36
            res.squash = wfu > 0.65 ? Math.sin(Math.PI * (wfu - 0.65) / 0.35) * 0.12 : -0.05 * Math.sin(Math.PI * wfu)
            res.tilt = Math.sin(wfu * Math.PI * 2) * 0.07
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
        }
        return true
    }
    if (action === 'practice') {
        // Wudu '碧蝶引灵 · 蛊灵献祭' (6.4s 3-act): 蛊舞轻跳(0..0.36) -> 千蝶高速转(0.36..0.72) -> 凤凰蛊光莲绽(0.72..1.00)
        var wCyc = (actionTime % 6.4) / 6.4
        res.danceMode = 'practice'
        res.dancePhase = wCyc
        if (wCyc < 0.36) {
            var w1 = (wCyc / 0.36) * Math.PI * 2
            res.shiftX = enter * Math.sin(w1) * 34
            res.liftY = enter * (12 + Math.abs(Math.sin(w1 * 2)) * 14)
            res.tilt = enter * Math.sin(w1) * 0.11
        } else if (wCyc < 0.72) {
            var w2 = (wCyc - 0.36) / 0.36
            res.liftY = enter * (22 + Math.sin(Math.PI * w2) * 30)
            res.shiftX = enter * Math.sin(w2 * Math.PI * 2) * 16
            res.tilt = enter * Math.sin(w2 * Math.PI * 2) * 0.10
            res.flipX = Kit.spinFlip(w2 * Math.PI * 4)
        } else {
            var w3 = (wCyc - 0.72) / 0.28
            res.liftY = enter * Math.sin(Math.PI * w3) * 28
            res.squash = enter * (w3 > 0.65 ? Math.sin(Math.PI * (w3 - 0.65) / 0.35) * 0.10 : 0)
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
        // Wudu '千蝶吐瑞': left flipper holds flute near beak, right flipper conducts wide spirit wings + bloom lift!
        var wp = kin.dancePhase
        var wEnv = Rig.smooth(0.08, 0.18, wp) * (1 - Rig.smooth(0.84, 0.94, wp))
        if (vLeft) {
            target.x += (shoulder.x - 18 - target.x) * wEnv
            target.y += (shoulder.y - 10 + Math.sin(ctx.time * 5) * 4 - target.y) * wEnv
        } else {
            target.x += (shoulder.x + 48 + Math.cos(ctx.time * 5) * 8 - target.x) * wEnv
            target.y += (shoulder.y - 12 + Math.sin(ctx.time * 7) * 10 - target.y) * wEnv
        }
        engaged = wEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        // Wudu '碧蝶引灵': left cradles flute during Act 1 & 3 -> wide spinning butterfly dance in Act 2!
        var wCyc = kin.dancePhase || ((ctx.actionTime % 6.4) / 6.4)
        if (wCyc < 0.36 || wCyc >= 0.70) {
            if (vLeft) {
                target.x = shoulder.x - 18
                target.y = shoulder.y - 10 + Math.sin(ctx.time * 4.2) * 3.5
            } else {
                target.x = shoulder.x + 44
                target.y = shoulder.y - 10 + Math.cos(ctx.time * 5.2) * 10
            }
        } else {
            var wPhi = ((wCyc - 0.36) / 0.34) * Math.PI * 4
            target.x = shoulder.x + vSign * (48 + Math.sin(wPhi) * 8)
            target.y = shoulder.y - 8 - Math.cos(wPhi + (vLeft ? 0 : Math.PI)) * 12 - ctx.keyPulse * 4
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
    var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : -1
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
        slot.scale = backSc; slot.scaleYSign = backSy
    }

    var docked = true
    var tx = backPose ? backPose.x : 184
    var ty = backPose ? backPose.y : 254
    var ta = backPose ? backPose.angleDeg : -116
    var tScale = backSc, tSySign = backSy, front = false, directSnap = false
    state.legacy.strokes = []

    var playX = cx - 76, playY = feetY - 126, playAng = -24, playSc = 0.86

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx - 2; ty = s.groundY + 12; ta = 0; tScale = 0.86; tSySign = 1; front = true
    } else if (action === 'signature') {
        // 五毒 '千蝶吐瑞·灵蛊圣阵'：左手持笛引双螺旋紫青蛊带 -> 千蝶灵阵花海与三重治愈光轮+八芒蝶印 -> 归位！
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var lhW = Kit.gripPoint(pose, 'left', cx - 64, feetY - 118)
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = Kit.mix(backPose.x, lhW.x - 16, u0) - a0 * 18
            ty = Kit.mix(backPose.y, lhW.y - 10, u0) + a0 * 8
            ta = Kit.mix(backPose.angleDeg, playAng, u0)
            tScale = Kit.mix(backSc, playSc, u0); tSySign = 1; front = u0 > 0.42
        } else if (p < 0.56) {
            var u1 = (p - 0.18) / 0.38
            tx = lhW.x - 16 + Math.sin(u1 * Math.PI * 4) * 3
            ty = lhW.y - 10 + Math.sin(u1 * Math.PI * 6) * 2.5
            ta = playAng + Math.sin(u1 * Math.PI * 4) * 5
            tScale = playSc + Math.abs(Math.sin(u1 * Math.PI * 3)) * 0.04; tSySign = 1; front = true
            var stStage = p >= 0.48 ? 3 : p >= 0.36 ? 2 : p >= 0.22 ? 1 : 0
            if (motion && state.legacy.sigStage < stStage) {
                state.legacy.sigStage = stStage; state.glintAt = time
                state.spawnBurst(cx + (stStage % 2 === 1 ? -86 : 86, bloomSpec), feetY - 128, time)
            }
            var wOp = Math.sin(Math.PI * Kit.clamp(u1 / 0.95, 0, 1))
            var phaseW = p * Math.PI * 12
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 118, 122, 44, phaseW * 0.3, phaseW * 0.3 + 2.6, '#8a5de0', '#b9f5ef', 7.0, 0.90 * wOp)
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 118, 92, 32, phaseW * 0.3 + Math.PI, phaseW * 0.3 + Math.PI + 2.4, '#3ad0c4', '#f6eeff', 5.2, 0.84 * wOp)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 66 + u1 * 48, 16 + u1 * 12,
                '#3ad0c4', '#b9f5ef', 4.2, 0.80 * wOp, 'rgba(58, 208, 196, 0.16)')
        } else if (p < 0.84) {
            var u2 = (p - 0.56) / 0.28
            var liftKick = Math.sin(Math.PI * Kit.clamp(u2 / 0.45, 0, 1)) * 5
            tx = lhW.x - 16; ty = lhW.y - 10 - liftKick; ta = playAng - liftKick * 0.8
            tScale = playSc + (liftKick > 0 ? 0.05 : 0); tSySign = 1; front = true
            if (motion && state.legacy.sigStage < 4 && p >= 0.58) {
                state.legacy.sigStage = 4; state.glintAt = time
                state.spawnBurst(cx - 90, feetY - 134, time, bloomSpec)
                state.spawnBurst(cx + 90, feetY - 134, time, bloomSpec)
                state.spawnBurst(cx, crownTop - 16, time, bloomSpec)
            }
            var fOp = 1 - Rig.smooth(0.65, 1.0, u2)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx - 106), Math.max(s.top + 34, feetY - 210), Kit.clX(cx - 106), s.groundY - 4,
                '#8a5de0', '#b9f5ef', 9.2, fOp * 0.90)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx + 106), Math.max(s.top + 34, feetY - 210), Kit.clX(cx + 106), s.groundY - 4,
                '#3ad0c4', '#f6eeff', 9.2, fOp * 0.90)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 48 + u2 * 90, 13 + u2 * 22,
                '#8a5de0', '#ffffff', 5.2, fOp * 0.92, 'rgba(138, 93, 224, 0.22)')
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 26 + u2 * 56, 7 + u2 * 14,
                '#3ad0c4', '#b9f5ef', 3.4, fOp * 0.88)
            Kit.pushStarburst(state.legacy.strokes, cx, Math.max(84, crownTop - 10), 30 + u2 * 28, 12 + u2 * 8, 8, u2 * 1.5,
                '#e3c9ff', 2.8, fOp * 0.90, 'rgba(138, 93, 224, 0.20)')
        } else {
            var u3 = Rig.smooth(0.84, 1.0, p)
            var a3 = Math.sin(Math.PI * u3)
            tx = Kit.mix(lhW.x - 16, backPose.x, u3) - a3 * 22
            ty = Kit.mix(lhW.y - 10, backPose.y, u3) + a3 * 12
            ta = Kit.mix(playAng, backPose.angleDeg, u3)
            tScale = Kit.mix(playSc, backSc, u3); tSySign = backSy; front = u3 < 0.25
        }
    } else if (practicing) {
        // 五毒 '碧蝶引灵·迷仙引梦' 3段蛊笛舞阵：
        // Act 1 (0.00..0.36): 左手持笛吹奏引紫青雾丝带与地面蛊纹光环 ->
        // Act 2 (0.36..0.70): 自转翩跹碧蝶八字飞舞·双螺旋蝶翼光轨+转圈圣光阵 ->
        // Act 3 (0.70..1.00): 治愈光柱+八芒蝶印+三重涟漪光圈！
        docked = false
        directSnap = kin.dancePhase > 0.04
        var cyc = kin.dancePhase || ((sim.actionTime % 6.4) / 6.4)
        var cycleNum = Math.floor(sim.actionTime / 6.4)
        var lhP = Kit.gripPoint(pose, 'left', cx - 64, feetY - 118)
        if (cyc < 0.36) {
            var g1 = cyc / 0.36
            var ph1 = g1 * Math.PI * 6
            tx = lhP.x - 14 + Math.sin(time * 2.2) * 2
            ty = lhP.y - 10 + Math.sin(time * 3.8) * 2.5
            ta = playAng + Math.sin(time * 2.6) * 3.5
            tScale = playSc; tSySign = 1; front = true
            for (var s1 = -1; s1 <= 1; s1 += 2) {
                var rPts = []
                for (var i1 = 0; i1 <= 8; ++i1) {
                    var f1 = i1 / 8
                    rPts.push([cx + s1 * (110 + f1 * 20 + Math.sin(ph1 + f1 * 4) * 10), feetY - 66 - f1 * 124])
                }
                Kit.pushSlashArc(state.legacy.strokes, rPts, '#8a5de0', '#b9f5ef', 6.2, 2.4, 0.84 * Math.sin(Math.PI * Kit.clamp(g1, 0.05, 0.95)))
            }
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 66 + Math.sin(ph1 * 0.5) * 18, 16,
                '#3ad0c4', '#ffffff', 3.4, 0.76, 'rgba(58, 208, 196, 0.14)')
            if (motion && time - state.trailAt >= 0.20) {
                state.trailAt = time
                var side1 = Math.random() < 0.5 ? -1 : 1
                state.spawn({
                    kind: Math.random() < 0.62 ? 'butterfly' : 'note',
                    x: cx + side1 * (82 + Math.random() * 24), y: feetY - 108 - Math.random() * 24,
                    vx: side1 * (12 + Math.random() * 12), vy: -(24 + Math.random() * 16),
                    size: 2.6 + Math.random() * 0.5, born: time, life: 0.80,
                    color: Math.random() < 0.5 ? '#9a68e8' : '#3ad0c4', accent: '#f6eeff'
                })
            }
        } else if (cyc < 0.70) {
            var g2 = (cyc - 0.36) / 0.34
            var op2 = Math.sin(Math.PI * Kit.clamp(g2, 0.05, 0.95))
            var wavePhi = g2 * Math.PI * 4.0
            tx = cx + Math.cos(wavePhi) * 124
            ty = feetY - 122 + Math.sin(wavePhi) * 34
            ta = Math.atan2(Math.cos(wavePhi) * 34, -Math.sin(wavePhi) * 124) * 180 / Math.PI
            tScale = 0.82; tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1; front = Math.sin(wavePhi) >= -0.35
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 122, 128, 42, wavePhi - 1.2, wavePhi + 0.5, '#8a5de0', '#b9f5ef', 7.4, 0.92 * op2)
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 122, 94, 30, wavePhi + Math.PI - 1.0, wavePhi + Math.PI + 0.5, '#3ad0c4', '#f6eeff', 5.0, 0.86 * op2)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 86 + Math.sin(g2 * Math.PI * 3) * 18, 22,
                '#8a5de0', '#b9f5ef', 4.6, 0.86 * op2, 'rgba(138, 93, 224, 0.18)')
            var waveSlot = cycleNum * 10 + (g2 >= 0.5 ? 2 : 1)
            if (motion && state.legacy.shotKey !== waveSlot) {
                state.legacy.shotKey = waveSlot; state.glintAt = time
                state.spawnBurst(cx + (g2 >= 0.5 ? 84 : -84, bloomSpec), feetY - 130, time)
            }
        } else {
            var g3 = (cyc - 0.70) / 0.30
            var tRet = Rig.smooth(0, 0.42, g3)
            tx = Kit.mix(cx + 100, lhP.x - 14, tRet)
            ty = Kit.mix(feetY - 122, lhP.y - 10, tRet)
            ta = Kit.mix(-32, playAng, tRet)
            tScale = Kit.mix(0.82, playSc, tRet); tSySign = 1; front = true
            var op3 = 1 - Rig.smooth(0.65, 1.0, g3)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx - 104), Math.max(s.top + 36, feetY - 208), Kit.clX(cx - 104), s.groundY - 4,
                '#8a5de0', '#b9f5ef', 8.8, op3 * 0.90)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx + 104), Math.max(s.top + 36, feetY - 208), Kit.clX(cx + 104), s.groundY - 4,
                '#3ad0c4', '#f6eeff', 8.8, op3 * 0.90)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 46 + g3 * 84, 12 + g3 * 22,
                '#3ad0c4', '#ffffff', 5.0, op3 * 0.90, 'rgba(58, 208, 196, 0.22)')
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 26 + g3 * 54, 7 + g3 * 14,
                '#e3c9ff', '#ffffff', 3.2, op3 * 0.86)
            Kit.pushStarburst(state.legacy.strokes, cx, Math.max(82, crownTop - 10), 28 + g3 * 28, 12 + g3 * 8, 8, g3 * 1.5,
                '#b9f5ef', 2.8, op3 * 0.88)
        }
    } else if (action === 'rest') {
        docked = false
        tx = cx - 4; ty = 354 + (motion ? Math.sin(time * 1.6) * 3.0 : 0)
        ta = -8 + (motion ? Math.sin(time * 1.1) * 2.5 : 0); tScale = 0.86; tSySign = 1; front = true
        if (motion && time - state.trailAt >= 0.58) {
            state.trailAt = time
            state.spawn({
                kind: Math.random() < 0.65 ? 'butterfly' : 'mote',
                x: tx + (Math.random() - 0.5) * 60, y: ty - 14,
                vx: (Math.random() - 0.5) * 8, vy: -18,
                size: 2.3, born: time, life: 0.78, color: '#8a5de0', accent: '#b9f5ef'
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
