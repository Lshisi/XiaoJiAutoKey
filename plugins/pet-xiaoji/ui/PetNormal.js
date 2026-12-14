.pragma library
.import "PetAnatomy.js" as Anatomy
.import "PetRig.js" as Rig
.import "normal/NormalStrokeKit.js" as Kit
.import "normal/NormalState.js" as NormalState
.import "normal/NormalFormEngine.js" as FormEngine
.import "normal/NormalRegistry.js" as Registry

// 正常模式总入口（薄壳）：对外保持原有导出契约，内部按通用引擎 + 门派/技能模块分发。

var durations = NormalState.durations
var shapes = NormalState.shapes
var State = NormalState.State

function backMountedProps(pose, art) {
    return Kit.backMountedProps(pose, art)
}

function formHand(plan, index, shoulder, rest, pose) {
    return FormEngine.formHand(plan, index, shoulder, rest, pose)
}

function isHappyEye(art, action, kin) {
    return Registry.isHappyEye(art, action, kin)
}

function legacyHandPose(art, ctx) {
    return Registry.legacyHandPose(art, ctx)
}

// 先定重心及手势，再构造躯干矩阵。已升级门派走统一骨骼招式引擎，待升级门派委托各自 legacy 模块。
function bodyKinematics(action, actionTime, time, duration, motion, art, state, privacy) {
    var walkDir = action === 'walk-left' ? -1 : action === 'walk-right' ? 1 : 0
    var res = {
        shiftX: 0,
        liftY: 0,
        tilt: 0,
        squash: 0,
        flipX: 1,
        danceMode: '',
        dancePhase: 0,
        walkDir: walkDir,
        walkAirborne: 0,
        walkStep: -1,
        sigRide: 0,
        form: null
    }
    if (!motion) return res
    var kitId = art && art.normalKit ? art.normalKit.id : ''
    var form = Registry.getForm(kitId)
    if (form && !privacy) {
        if (action === 'signature' || action === 'practice') {
            FormEngine.planForm(res, form, action, actionTime, duration || durations.signature, art, state, time)
            return res
        }
        if (state) {
            FormEngine.recoverForm(state, res, action, time)
            if (res.form) return res
        }
    }
    if (form && privacy) return res
    var legacy = Registry.getLegacy(kitId)

    if (walkDir !== 0) {
        var freq = 2.65
        var cycle = actionTime * freq
        var stepIdx = Math.floor(cycle)
        var frac = cycle - stepIdx
        var air = Math.sin(Math.PI * Kit.clamp(frac / 0.72, 0, 1))
        var settle = frac >= 0.72 ? Math.sin(Math.PI * (frac - 0.72) / 0.28) : 0
        res.walkStep = stepIdx
        res.walkAirborne = air
        res.liftY = air * 22
        res.shiftX = Math.sin(cycle * Math.PI * 2) * 3.5 * walkDir
        res.tilt = walkDir * (0.065 * air + 0.025) + Math.sin(cycle * Math.PI * 2) * 0.025
        res.squash = settle * 0.11 - air * 0.045
    } else if (action === 'signature') {
        var p = Kit.clamp(actionTime / (duration || durations.signature), 0, 1)
        if (!legacy || !legacy.bodyKinematics(res, action, actionTime, time, duration, p, 1)) {
            var j1 = Math.sin(Math.PI * Kit.clamp(p / 0.42, 0, 1))
            var j2 = p > 0.46 ? Math.sin(Math.PI * Kit.clamp((p - 0.46) / 0.42, 0, 1)) : 0
            res.liftY = Math.max(j1 * 38, j2 * 44)
            res.shiftX = Math.sin(p * Math.PI * 2) * 12
            res.tilt = Math.sin(p * Math.PI * 4) * 0.11
            res.squash = p > 0.88 ? Math.sin(Math.PI * (p - 0.88) / 0.12) * 0.12 : 0
        }
    } else if (action === 'pamper') {
        res.dancePhase = Kit.clamp(actionTime / (duration || durations.pamper), 0, 1)
        var pe = Math.sin(Math.PI * res.dancePhase)
        res.liftY = Math.abs(Math.sin(time * 9.5)) * 11 * pe
        res.tilt = Math.sin(time * 11) * 0.085 * pe
        res.squash = (0.06 + Math.sin(time * 19) * 0.035) * pe
    } else if (action === 'dizzy') {
        var de = 1 - Rig.smooth(0.72, 1.0, Kit.clamp(actionTime / (duration || durations.dizzy), 0, 1))
        res.tilt = Math.sin(time * 10.5) * 0.13 * de
        res.shiftX = Math.sin(time * 5.2) * 6 * de
        res.squash = 0.05 * de
    } else if (action === 'practice') {
        var enter = Rig.smooth(0, 0.35, actionTime)
        if (!legacy || !legacy.bodyKinematics(res, action, actionTime, time, duration, 0, enter)) {
            var groove = Math.sin(time * 4.4)
            res.liftY = Math.max(0, groove) * 6.5
            res.tilt = Math.sin(time * 2.2) * 0.032
            res.squash = -groove * 0.022
        }
    } else if (action === 'rest' && form && form.restKinematics) {
        form.restKinematics(res, time)
    } else if (action === 'idle') {
        res.liftY = (Math.sin(time * 2.3) * 0.5 + 0.5) * 2.0
    }
    return res
}

// 手臂求解完成后更新道具、特效、粒子与气泡。
function step(state, sim, dt, pose, kin, motion) {
    var art = sim.art
    var kit = art.normalKit
    var kitId = kit ? kit.id : ''
    var form = Registry.getForm(kitId)
    var legacy = Registry.getLegacy(kitId)
    var s = Anatomy.normalScene
    var time = sim.time
    var action = sim.action
    var cx = s.centerX + (pose.originX - art.normalOrigin[0])
    var feetY = s.groundY + (pose.originY - art.normalOrigin[1])
    var elevation = Math.max(0, s.groundY - feetY)
    var crownTop = Rig.scene(pose, art.crownBounds[0] + art.crownBounds[2] * 0.5, art.crownBounds[1]).y

    if (action !== state.lastAction || sim.serial !== state.lastSerial) {
        state.lastAction = action
        state.lastSerial = sim.serial
        if (motion) state.onActionEnter(action, sim.serial, time, cx, s.groundY, crownTop, kin.form, !!form)
    }

    if ((!motion || sim.privacy) && form) {
        state.lastForm = null
        state.tipTrails = [[], []]
        state.contactMark = null
        state.bladesTogether = false
    } else if (kin.form && !kin.form.loop && !kin.form.recovery) {
        state.lastForm = null
    }
    if (motion && kin.walkDir !== 0 && kin.walkStep > state.walkStepIndex && kin.walkStep > 0) {
        state.walkStepIndex = kin.walkStep
        state.spawnDust(cx, s.groundY, time)
    }
    var dustAt = legacy ? legacy.dustAt : 0.89
    if (motion && !kin.form && action === 'signature' && !state.signatureDustDone && sim.actionTime >= durations.signature * dustAt) {
        state.signatureDustDone = true
        state.spawnDust(cx, s.groundY, time)
    }

    var practicing = action === 'practice' && !sim.privacy
    if (motion && practicing && !kin.form && Math.random() < dt * 4.2) {
        var col = kit ? kit.accent : '#9fe2f7'
        var col2 = kit ? kit.accentLight : '#ffffff'
        state.spawn({
            kind: 'mote',
            x: cx + (Math.random() - 0.5) * 184,
            y: s.groundY - 4 + (Math.random() - 0.5) * 16,
            vx: (Math.random() - 0.5) * 10,
            vy: -(30 + Math.random() * 24),
            size: 2.3 + Math.random() * 1.3,
            born: time,
            life: 0.85 + Math.random() * 0.4,
            color: Math.random() < 0.45 ? col2 : col,
            accent: col2
        })
    }

    var shScale = Kit.clamp(1 - elevation / 155, 0.46, 1.0)
    var shadow = {
        x: cx,
        y: s.groundY + 5,
        rx: 68 * shScale,
        ry: 15 * shScale,
        opacity: (action === 'sleep' ? 0.25 : 0.20) * shScale
    }

    var hasEffect = motion && !sim.privacy && kin.dancePhase < 1
        && (action === 'signature' || action === 'practice' || action === 'pamper')
    var sigAuraWindow = (form && form.auraSignatureWindow) ? form.auraSignatureWindow : 1.90
    var auraTarget = hasEffect ? 0 : practicing ? 0.88
        : (action === 'signature' && sim.actionTime < sigAuraWindow) ? 0.72
        : (action === 'rest' && kit) ? 0.30 : 0
    state.auraOpacity = motion
        ? state.auraOpacity + (auraTarget - state.auraOpacity) * Kit.approach(6, dt)
        : auraTarget
    if (motion && state.auraOpacity > 0.01)
        state.auraAngle = (state.auraAngle + dt * (practicing ? 38 + sim.heat * 28 : 14)) % 360
    var auraPulse = practicing ? (0.5 + 0.5 * Math.sin(time * 4.2)) * 0.14 + Math.min(0.22, sim.keyPulse * 0.22) : 0
    var aura = {
        visible: state.auraOpacity > 0.015,
        x: cx,
        y: s.groundY - 1,
        rx: 114 * (1 + auraPulse * 0.16),
        ry: 28 * (1 + auraPulse * 0.16),
        angle: state.auraAngle,
        opacity: Kit.clamp(state.auraOpacity * (0.85 + auraPulse), 0, 1),
        color: kit ? kit.accent : '#88cbe0',
        lightColor: kit ? kit.accentLight : '#eefaff',
        deepColor: kit ? kit.accentDeep : '#2b6a80',
        taiji: !!kit
    }

    if (motion && time >= state.nextGlint && action !== 'sleep') {
        state.glintAt = time
        state.nextGlint = time + 4.0 + Math.random() * 3.0
    }

    var props = []
    var parts = Kit.kitPropParts(kit)
    if (parts.length && art.rects[parts[0]]) {
        var backPoses = Kit.backMountedProps(pose, art)
        if (form) {
            props = kin.form ? FormEngine.stepForm(state, sim, pose, kin, backPoses, feetY, cx)
                             : FormEngine.restingProps(state, sim, backPoses, motion, dt, cx, form)
            for (var slotIndex = 0; slotIndex < props.length; ++slotIndex)
                state.propSlots[slotIndex].last = props[slotIndex]
        } else if (legacy) {
            props = legacy.stepProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
        }
    } else {
        state.legacy.strokes = []
    }
    if (!practicing && action !== 'signature') {
        state.legacy.strokes = []
    }

    var activeParticles = []
    for (var i = 0; i < state.particles.length; ++i) {
        var pt = state.particles[i]
        var age = time - pt.born
        if (age < 0) { activeParticles.push(pt); continue }
        if (age >= pt.life) continue
        activeParticles.push(pt)
    }
    state.particles = activeParticles

    var renderParticles = []
    for (var j = 0; j < activeParticles.length; ++j) {
        var p = activeParticles[j]
        var a = time - p.born
        if (a < 0) continue
        var u = a / p.life
        var op = u < 0.18 ? u / 0.18 : 1 - Rig.smooth(0.55, 1, u)
        renderParticles.push({
            kind: p.kind,
            x: p.x + p.vx * a + (p.kind === 'heart' ? Math.sin(a * 7) * 5 : 0),
            y: p.y + p.vy * a,
            size: p.size * (p.kind === 'dust' ? 0.7 + u * 0.6 : 0.85 + 0.25 * Math.sin(Math.PI * Math.min(1, u * 1.5))),
            opacity: Kit.clamp(op, 0, 1),
            color: p.color,
            accent: p.accent
        })
    }

    if (motion && action === 'dizzy') {
        var dEnv = 1 - Rig.smooth(0.75, 1, Kit.clamp(sim.actionTime / durations.dizzy, 0, 1))
        for (var k = 0; k < 2; ++k) {
            var theta = time * 6.8 + k * Math.PI
            renderParticles.push({
                kind: 'star',
                x: cx + Math.cos(theta) * 52,
                y: crownTop + 6 + Math.sin(theta) * 14,
                size: 3.4 + Math.sin(theta) * 0.7,
                opacity: Kit.clamp(dEnv * (0.72 + 0.28 * Math.sin(theta)), 0, 1),
                color: k === 0 ? '#ffe169' : '#fff7c2',
                accent: '#ffffff'
            })
        }
    }

    var bAge = time - state.bubbleAt
    var bOp = motion && state.bubbleText && bAge >= 0 && bAge < state.bubbleDuration
        ? Kit.clamp(bAge < 0.18 ? bAge / 0.18 : 1 - Rig.smooth(state.bubbleDuration - 0.35, state.bubbleDuration, bAge), 0, 1)
        : 0
    var bubbleExtraLift = (kit && action === 'signature') ? 44 : 0
    var bubble = {
        text: bOp > 0.02 ? state.bubbleText : '',
        opacity: bOp,
        x: cx,
        y: Math.max(s.top + 14, crownTop - 32 - bubbleExtraLift - (1 - bOp) * 6)
    }

    var strokes = kin.form ? kin.form.strokes
        : (legacy && !sim.privacy && (practicing || action === 'signature') ? state.legacy.strokes : [])

    return {
        shadow: shadow,
        aura: aura,
        effectAction: hasEffect && !(kin.form && kin.form.special && (kin.form.special.palms || kin.form.special.customEffect)) ? action : '',
        effectPhase: kin.dancePhase,
        pamperAnchor: hasEffect && action === 'pamper' ? Rig.scene(pose, art.profile[0], art.crownBounds[1]) : null,
        linkedForm: !!kin.form,
        scroll: kin.form && kin.form.scroll ? kin.form.scroll : null,
        strokes: strokes,
        props: props,
        particles: renderParticles,
        bubble: bubble,
        walkDir: kin.walkDir,
        walkAirborne: kin.walkAirborne,
        elevated: elevation
    }
}
