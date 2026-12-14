.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "../../normal/NormalState.js" as NormalState

// changge 旧版正常模式动作与特效模块（待按门派骨骼与三招牌技能重构时整文件替换）。

var kitId = 'changge-guqin'
var dustAt = 0.68
var bloomSpec = { count: 9,  phase: 0.15, rx: 14, ry: 10, speed: 40, speedAlt: 18, vyScale: 0.55, vyBias: -18, colors: ['#39a38c', '#7ee0c8', '#ffd978', '#f0fffb'], accent: '#f0fffb', life: 0.82, lifeAlt: 0.14, kind: function(i) { return i % 3 === 2 ? 'star' : 'note' }, size: function(i) { return i % 3 === 2 ? 2.6 : 2.9 } }

function happyEye(action, dancePhase) {
    return (action === 'signature' && dancePhase >= 0.18 && dancePhase < 0.84) || (action === 'practice' && dancePhase >= 0.36 && dancePhase < 0.88)
}

function bodyKinematics(res, action, actionTime, time, duration, p, enter) {
    if (action === 'signature') {
        // Changge '高山流水 · 阳春白雪': buoyant soaring levitation -> graceful aerial figure-8 & turn -> resonant chord landing!
        res.danceMode = 'signature'
        res.dancePhase = p
        if (p < 0.16) {
            res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
        } else if (p < 0.56) {
            var cu = (p - 0.16) / 0.40
            res.liftY = Rig.smooth(0, 0.28, cu) * 44 + Math.sin(cu * Math.PI * 2) * 6
            res.shiftX = Math.sin(cu * Math.PI * 2) * 26
            res.tilt = Math.cos(cu * Math.PI * 2) * 0.095
            res.squash = -Math.sin(Math.PI * cu) * 0.05
        } else if (p < 0.84) {
            var fu = (p - 0.56) / 0.28
            if (fu < 0.50) {
                var fuA = fu / 0.50
                res.liftY = 44 + Math.sin(Math.PI * fuA) * 14
                res.flipX = Kit.spinFlip(fuA * Math.PI * 2)
            } else {
                var fuB = (fu - 0.50) / 0.50
                res.liftY = (1 - Rig.smooth(0, 0.60, fuB)) * 44
                res.squash = fuB > 0.45 ? Math.sin(Math.PI * (fuB - 0.45) / 0.55) * 0.12 : 0
            }
            res.tilt = Math.sin(fu * Math.PI * 2) * 0.06
        } else {
            res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
        }
        return true
    }
    if (action === 'practice') {
        // Changge '平沙落雁 · 青霄飞羽' (6.4s 3-act): 抚弦飘摇(0..0.36) -> 青霄飞羽高空转(0.36..0.72) -> 落雁鹤翼大音域(0.72..1.00)
        var gCyc = (actionTime % 6.4) / 6.4
        res.danceMode = 'practice'
        res.dancePhase = gCyc
        if (gCyc < 0.36) {
            var g1 = (gCyc / 0.36) * Math.PI * 2
            res.shiftX = enter * Math.sin(g1) * 32
            res.liftY = enter * (16 + Math.abs(Math.sin(g1)) * 12)
            res.tilt = enter * Math.cos(g1) * 0.10
        } else if (gCyc < 0.72) {
            var g2 = (gCyc - 0.36) / 0.36
            res.liftY = enter * (28 + Math.sin(Math.PI * g2) * 28)
            res.shiftX = enter * Math.sin(g2 * Math.PI * 2) * 18
            res.tilt = enter * Math.sin(g2 * Math.PI * 2) * 0.09
            res.flipX = Kit.spinFlip(g2 * Math.PI * 2)
        } else {
            var g3 = (gCyc - 0.72) / 0.28
            res.liftY = enter * Math.sin(Math.PI * g3) * 24
            res.squash = enter * (g3 > 0.65 ? Math.sin(Math.PI * (g3 - 0.65) / 0.35) * 0.09 : 0)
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
        // Changge '高山流水': draw guqin cleanly then cradle & pluck expressively across chest strings + crescendo raise!
        var gp = kin.dancePhase
        var gEnv = Rig.smooth(0.08, 0.18, gp) * (1 - Rig.smooth(0.84, 0.94, gp))
        if (gp >= 0.56) {
            target.x += (shoulder.x + vSign * 44 - target.x) * gEnv
            target.y += (shoulder.y - 14 + Math.sin(ctx.time * 10 + vSign) * 8 - target.y) * gEnv
        } else if (vLeft) {
            target.x += (shoulder.x + 20 + Math.sin(ctx.time * 4.5) * 4 - target.x) * gEnv
            target.y += (shoulder.y + 18 + Math.cos(ctx.time * 4.5) * 4 - target.y) * gEnv
        } else {
            target.x += (shoulder.x - 20 - target.x) * gEnv
            target.y += (shoulder.y + 10 + Math.sin(ctx.time * 10.5) * 9 - target.y) * gEnv
        }
        engaged = gEnv > 0.08
        return engaged
    }
    if (ctx.action === 'practice') {
        // Changge '平沙落雁': Act 1 cradle & pluck -> Act 2 levitating spin conduct -> Act 3 finale raise!
        var cgCyc = kin.dancePhase || ((ctx.actionTime % 6.4) / 6.4)
        if (cgCyc < 0.36) {
            if (vLeft) {
                target.x = shoulder.x + 20 + Math.sin(ctx.time * 3.8) * 4
                target.y = shoulder.y + 18 + Math.cos(ctx.time * 3.8) * 3.5 - ctx.keyPulse * 3
            } else {
                target.x = shoulder.x - 20
                target.y = shoulder.y + 10 + Math.sin(ctx.time * 8.4) * 8.5 - ctx.keyPulse * 4
            }
        } else if (cgCyc < 0.70) {
            var cgPhi = ((cgCyc - 0.36) / 0.34) * Math.PI * 4
            target.x = shoulder.x + vSign * (44 + Math.sin(cgPhi) * 8)
            target.y = shoulder.y - 10 + Math.cos(cgPhi + (vLeft ? 0 : Math.PI)) * 12 - ctx.keyPulse * 4
        } else {
            target.x = shoulder.x + vSign * 46
            target.y = shoulder.y - 16 + Math.sin(ctx.time * 10 + vSign) * 6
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
    var backSc = backPose ? backPose.scaleX : 0.94
    var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : -1
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
        slot.scale = backSc; slot.scaleYSign = backSy
    }

    var docked = true
    var tx = backPose ? backPose.x : 184
    var ty = backPose ? backPose.y : 254
    var ta = backPose ? backPose.angleDeg : -112
    var tScale = backSc, tSySign = backSy, front = false, directSnap = false
    state.legacy.strokes = []

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx - 2; ty = s.groundY + 12; ta = 0; tScale = 0.88; tSySign = 1; front = true
    } else if (action === 'signature') {
        // 长歌 '高山流水·五音音域'：怀抱古琴双翼拂弦 -> 飘升双螺旋翡金音带与绕身音刃环 -> 高潮翠玉光柱+五音音阵光圈+八芒星爆发 -> 归鞘！
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var playX = cx - 2, playY = feetY - 82
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = Kit.mix(backPose.x, playX, u0) - a0 * 22
            ty = Kit.mix(backPose.y, playY, u0) + a0 * 14
            ta = Kit.mix(backPose.angleDeg, -14, u0)
            tScale = Kit.mix(backSc, 0.94, u0); tSySign = 1; front = u0 > 0.42
        } else if (p < 0.56) {
            var u1 = (p - 0.18) / 0.38
            tx = playX; ty = playY + Math.sin(u1 * Math.PI * 6) * 2.5
            ta = -14 + Math.sin(u1 * Math.PI * 4) * 3.5
            tScale = 0.94 + Math.abs(Math.sin(u1 * Math.PI * 3)) * 0.04; tSySign = 1; front = true
            var beatStage = p >= 0.48 ? 3 : p >= 0.36 ? 2 : p >= 0.22 ? 1 : 0
            if (motion && state.legacy.sigStage < beatStage) {
                state.legacy.sigStage = beatStage; state.glintAt = time
                state.spawnBurst(cx + (beatStage % 2 === 1 ? -76 : 76, bloomSpec), feetY - 120, time)
            }
            var wOp = Math.sin(Math.PI * Kit.clamp(u1 / 0.95, 0, 1))
            var phaseW = p * Math.PI * 14
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 118, 118, 42, phaseW * 0.3, phaseW * 0.3 + 2.6, '#39a38c', '#d8fff4', 6.8, 0.90 * wOp)
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 118, 92, 32, phaseW * 0.3 + Math.PI, phaseW * 0.3 + Math.PI + 2.4, '#ffd978', '#ffffff', 4.6, 0.84 * wOp)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 66 + u1 * 50, 16 + u1 * 12,
                '#39a38c', '#d8fff4', 4.2, 0.82 * wOp, 'rgba(57, 163, 140, 0.18)')
        } else if (p < 0.84) {
            var u2 = (p - 0.56) / 0.28
            var liftKick = Math.sin(Math.PI * Kit.clamp(u2 / 0.45, 0, 1)) * 5
            tx = playX; ty = playY - liftKick; ta = -14 - liftKick * 0.8
            tScale = 0.96 + (liftKick > 0 ? 0.04 : 0); tSySign = 1; front = true
            if (motion && state.legacy.sigStage < 4 && p >= 0.58) {
                state.legacy.sigStage = 4; state.glintAt = time
                state.spawnBurst(cx - 88, feetY - 134, time, bloomSpec)
                state.spawnBurst(cx + 88, feetY - 134, time, bloomSpec)
                state.spawnBurst(cx, crownTop - 14, time, bloomSpec)
            }
            var fOp = 1 - Rig.smooth(0.65, 1.0, u2)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx - 106), Math.max(s.top + 34, feetY - 210), Kit.clX(cx - 106), s.groundY - 4,
                '#39a38c', '#d8fff4', 9.5, fOp * 0.92)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx + 106), Math.max(s.top + 34, feetY - 210), Kit.clX(cx + 106), s.groundY - 4,
                '#39a38c', '#d8fff4', 9.5, fOp * 0.92)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 48 + u2 * 88, 13 + u2 * 22,
                '#39a38c', '#ffffff', 5.2, fOp * 0.92, 'rgba(57, 163, 140, 0.22)')
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 26 + u2 * 56, 7 + u2 * 14,
                '#ffd978', '#fffbe6', 3.4, fOp * 0.88)
            Kit.pushStarburst(state.legacy.strokes, cx, Math.max(84, crownTop - 10), 30 + u2 * 28, 12 + u2 * 8, 8, u2 * 1.6,
                '#7ee0c8', 2.8, fOp * 0.90, 'rgba(126, 224, 200, 0.20)')
        } else {
            var u3 = Rig.smooth(0.84, 1.0, p)
            var a3 = Math.sin(Math.PI * u3)
            tx = Kit.mix(playX, backPose.x, u3) - a3 * 22
            ty = Kit.mix(playY, backPose.y, u3) + a3 * 12
            ta = Kit.mix(-14, backPose.angleDeg, u3)
            tScale = Kit.mix(0.94, backSc, u3); tSySign = backSy; front = u3 < 0.26
        }
    } else if (practicing) {
        // 长歌 '平沙落雁·宫商角徵羽' 3段古琴音阵：
        // Act 1 (0.00..0.36): 怀琴拨弦引双侧翡金音带与地面音波 ->
        // Act 2 (0.36..0.70): 自转飘浮指挥五音旋转光环+绕身新月音刃 ->
        // Act 3 (0.70..1.00): 尾音合奏翠玉光柱+八芒星阵+三重涟漪！
        docked = false
        directSnap = kin.dancePhase > 0.04
        var cyc = kin.dancePhase || ((sim.actionTime % 6.4) / 6.4)
        var cycleNum = Math.floor(sim.actionTime / 6.4)
        var beat = Math.sin(time * 3.8)
        tx = cx - 2 + Math.sin(time * 1.9) * 2
        ty = feetY - 82 + beat * 2.5
        ta = -14 + Math.sin(time * 2.4) * 3.5
        tScale = 0.94 + Math.abs(beat) * 0.03; tSySign = 1; front = true
        if (cyc < 0.36) {
            var g1 = cyc / 0.36
            var ph1 = g1 * Math.PI * 6
            for (var s1 = -1; s1 <= 1; s1 += 2) {
                var rPts = []
                for (var i1 = 0; i1 <= 8; ++i1) {
                    var f1 = i1 / 8
                    rPts.push([cx + s1 * (110 + f1 * 20 + Math.sin(ph1 + f1 * 4) * 10), feetY - 66 - f1 * 124])
                }
                Kit.pushSlashArc(state.legacy.strokes, rPts, '#39a38c', '#d8fff4', 6.2, 2.4, 0.84 * Math.sin(Math.PI * Kit.clamp(g1, 0.05, 0.95)))
            }
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 68 + Math.sin(ph1 * 0.5) * 20, 17,
                '#7ee0c8', '#ffffff', 3.4, 0.74, 'rgba(126, 224, 200, 0.14)')
            if (motion && time - state.trailAt >= 0.20) {
                state.trailAt = time
                var side1 = Math.random() < 0.5 ? -1 : 1
                state.spawn({
                    kind: Math.random() < 0.72 ? 'note' : 'star',
                    x: cx + side1 * (76 + Math.random() * 28), y: feetY - 102 - Math.random() * 24,
                    vx: side1 * (10 + Math.random() * 12), vy: -(24 + Math.random() * 16),
                    size: 2.6 + Math.random() * 0.5, born: time, life: 0.78,
                    color: Math.random() < 0.55 ? '#39a38c' : '#ffd978', accent: '#f0fffb'
                })
            }
        } else if (cyc < 0.70) {
            var g2 = (cyc - 0.36) / 0.34
            var op2 = Math.sin(Math.PI * Kit.clamp(g2, 0.05, 0.95))
            var ang2 = g2 * Math.PI * 4.5
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 120, 134, 42, ang2 - 1.2, ang2 + 0.6, '#39a38c', '#d8fff4', 7.4, 0.92 * op2)
            Kit.pushSpiralArc(state.legacy.strokes, cx, feetY - 120, 102, 30, ang2 + Math.PI - 1.0, ang2 + Math.PI + 0.5, '#ffd978', '#fffbe6', 5.0, 0.86 * op2)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 86 + Math.sin(g2 * Math.PI * 3) * 18, 22,
                '#39a38c', '#d8fff4', 4.6, 0.86 * op2, 'rgba(57, 163, 140, 0.18)')
            Kit.pushRing(state.legacy.strokes, cx, feetY - 156, 62, 18, '#7ee0c8', '#ffffff', 3.2, 0.76 * op2)
            var chordSlot = cycleNum * 10 + (g2 >= 0.5 ? 2 : 1)
            if (motion && state.legacy.shotKey !== chordSlot) {
                state.legacy.shotKey = chordSlot; state.glintAt = time
                state.spawnBurst(cx + (g2 >= 0.5 ? 80 : -80, bloomSpec), feetY - 128, time)
            }
        } else {
            var g3 = (cyc - 0.70) / 0.30
            var op3 = 1 - Rig.smooth(0.65, 1.0, g3)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx - 104), Math.max(s.top + 36, feetY - 208), Kit.clX(cx - 104), s.groundY - 4,
                '#39a38c', '#d8fff4', 8.8, op3 * 0.90)
            Kit.pushBeam(state.legacy.strokes, Kit.clX(cx + 104), Math.max(s.top + 36, feetY - 208), Kit.clX(cx + 104), s.groundY - 4,
                '#39a38c', '#d8fff4', 8.8, op3 * 0.90)
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 48 + g3 * 84, 12 + g3 * 22,
                '#7ee0c8', '#ffffff', 5.0, op3 * 0.90, 'rgba(126, 224, 200, 0.22)')
            Kit.pushRing(state.legacy.strokes, cx, s.groundY - 2, 26 + g3 * 54, 7 + g3 * 14,
                '#ffd978', '#fffbe6', 3.2, op3 * 0.86)
            Kit.pushStarburst(state.legacy.strokes, cx, Math.max(82, crownTop - 10), 28 + g3 * 28, 12 + g3 * 8, 8, g3 * 1.5,
                '#ffd978', 2.8, op3 * 0.88)
        }
    } else if (action === 'rest') {
        docked = false
        tx = cx - 2; ty = 354 + (motion ? Math.sin(time * 1.6) * 3.0 : 0)
        ta = -8 + (motion ? Math.sin(time * 1.1) * 2.5 : 0); tScale = 0.90; tSySign = 1; front = true
        if (motion && time - state.trailAt >= 0.58) {
            state.trailAt = time
            state.spawn({
                kind: Math.random() < 0.65 ? 'note' : 'mote',
                x: tx + (Math.random() - 0.5) * 60, y: ty - 14,
                vx: (Math.random() - 0.5) * 8, vy: -18,
                size: 2.3, born: time, life: 0.78, color: '#39a38c', accent: '#ffd978'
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
