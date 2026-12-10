.pragma library
.import "PetAnatomy.js" as Anatomy
.import "PetRig.js" as Rig

// Shared normal-mode companion choreography, ground shadow, aura, prop motion, and pixel particles.
// Works across Qt QML (.pragma library) and the browser playground VM.

var durations = {
    pamper: 2.1,
    signature: 2.35,
    dizzy: 1.55,
    'walk-left': 3.2,
    'walk-right': 3.2
}

var defaultLines = {
    pamper: ['摸摸头，好舒服叽~', '再摸要变成圆团子啦！', '叽~ 开心到转圈！'],
    signature: ['看我露一手！', '元气满满叽！'],
    dizzy: ['转晕啦叽…', '天旋地转啦…'],
    practice: ['元气加油中！']
}

// Crisp pixel-art SVG paths (unit square centered around 0,0, scaled by size in QML & SVG).
var shapes = {
    heart: 'M-3 -2H-1V-1H1V-2H3V0H2V1H1V2H-1V1H-2V0H-3Z',
    heartShine: 'M-2 -1H-1V0H-2Z',
    star: 'M0 -3H1V-1H3V0H1V2H0V0H-2V-1H0Z',
    diamond: 'M0 -2H1V-1H2V0H1V1H0V0H-1V-1H0Z',
    dust: 'M-2 -1H1V0H2V1H-1V0H-2Z'
}

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)) }
function mix(a, b, t) { return a + (b - a) * t }
function approach(rate, dt) { return 1 - Math.exp(-rate * dt) }
function angleApproach(cur, target, alpha) {
    var diff = ((target - cur + 540) % 360) - 180
    return cur + diff * alpha
}

function pickLine(art, kind, serial) {
    var kit = art && art.normalKit
    var list = (kit && kit.lines && kit.lines[kind] && kit.lines[kind].length)
        ? kit.lines[kind] : (defaultLines[kind] || null)
    if (!list || !list.length) return ''
    return list[Math.abs(serial || 0) % list.length]
}

// Compute back-slung Xianling sword position/angle pinned to the character's torso plate.
// Used in both keyboard mode (pose.backProp) and normal mode whenever the sword is docked on back.
function backMountedProp(pose, art, glint) {
    var kit = art && art.normalKit
    if (!kit || !kit.propPart || !kit.backMount || !art.rects[kit.propPart]) return null
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale
    var ph = pr[3] * art.scale
    var bm = kit.backMount
    var p = Rig.scene(pose, bm[0], bm[1])
    var ang = bm[2] + (pose.plate ? pose.plate.angle * 180 / Math.PI : 0)
    // Exposed upper-right hilt/tassel hit box for direct clicking to draw the sword into signature!
    var rad = ang * Math.PI / 180
    var hiltX = p.x - Math.cos(rad) * (pw * 0.36)
    var hiltY = p.y - Math.sin(rad) * (pw * 0.36)
    return {
        visible: true,
        part: kit.propPart,
        x: p.x,
        y: p.y,
        width: pw,
        height: ph,
        angleDeg: ang,
        scaleX: 1,
        scaleY: 1,
        front: false,
        glint: glint || 0,
        accent: kit.accentLight,
        docked: true,
        hitRect: { x: hiltX - 42, y: hiltY - 46, w: 84, h: 92 }
    }
}

function State(art) {
    this.art = art
    this.reset()
}

State.prototype.reset = function() {
    var kit = this.art && this.art.normalKit
    var s = Anatomy.normalScene
    this.propInit = false
    this.propX = s.centerX
    this.propY = 230
    this.propAngle = 134
    this.propScale = 1
    this.propFront = false
    this.auraOpacity = 0
    this.auraAngle = 0
    this.orbitAngle = -0.55
    this.trailAt = -10
    this.slashTime = -10
    this.slashDir = 1
    this.nextGlint = 3.2
    this.glintAt = -10
    this.particles = []
    this.lastAction = ''
    this.lastSerial = -1
    this.walkStepIndex = -1
    this.signatureDustDone = false
    this.bubbleText = ''
    this.bubbleAt = -10
    this.bubbleDuration = 2.2
    this.kitId = kit ? kit.id : ''
    this.baseX = s.centerX
}

State.prototype.spawn = function(item) {
    if (this.particles.length >= 24) this.particles.shift()
    this.particles.push(item)
}

State.prototype.triggerBubble = function(text, time, duration) {
    if (!text) return
    this.bubbleText = text
    this.bubbleAt = time
    this.bubbleDuration = duration || 2.1
}

State.prototype.pulseOutput = function(time) {
    if (time - this.slashTime >= 0.48) {
        this.slashTime = time
        this.slashDir = -this.slashDir
        this.glintAt = time
    }
}

State.prototype.spawnDust = function(cx, cy, time) {
    for (var s = -1; s <= 1; s += 2) {
        this.spawn({
            kind: 'dust',
            x: cx + s * 32,
            y: cy - 2,
            vx: s * (26 + Math.random() * 14),
            vy: -(10 + Math.random() * 12),
            size: 3.4,
            born: time,
            life: 0.42,
            color: '#d9e3e8',
            accent: '#f5f9fb'
        })
    }
}

State.prototype.spawnHeart = function(x, y, time, delay) {
    this.spawn({
        kind: 'heart',
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 16,
        vy: -(38 + Math.random() * 14),
        size: 3.6 + Math.random() * 0.6,
        born: time + (delay || 0),
        life: 0.95,
        color: '#f27893',
        accent: '#ffe8ee'
    })
}

State.prototype.spawnStar = function(x, y, time, color, delay) {
    this.spawn({
        kind: 'star',
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 28,
        vy: -(24 + Math.random() * 24),
        size: 3.0 + Math.random() * 0.8,
        born: time + (delay || 0),
        life: 0.72,
        color: color || '#9be6ff',
        accent: '#ffffff'
    })
}

State.prototype.onActionEnter = function(action, serial, time, cx, cy, crownY) {
    var kit = this.art && this.art.normalKit
    var accent = kit ? kit.accent : '#ffe078'
    this.walkStepIndex = -1
    this.signatureDustDone = false
    if (action === 'practice') {
        this.orbitAngle = -0.52
        this.trailAt = time
        this.glintAt = time
    } else if (action === 'pet') {
        this.spawnHeart(cx + (Math.random() < 0.5 ? -44 : 44), crownY + 26, time, 0)
    } else if (action === 'pamper') {
        this.spawnHeart(cx - 46, crownY + 28, time, 0)
        this.spawnHeart(cx + 42, crownY + 22, time, 0.16)
        this.spawnHeart(cx + 6, crownY + 12, time, 0.34)
        this.spawnStar(cx - 60, crownY + 46, time, '#ffe27a', 0.08)
        this.spawnStar(cx + 62, crownY + 42, time, accent, 0.24)
        this.triggerBubble(pickLine(this.art, 'pamper', serial), time, 2.2)
    } else if (action === 'signature') {
        this.glintAt = time + 0.18
        this.spawnStar(cx - 56, cy - 28, time, accent, 0.12)
        this.spawnStar(cx + 58, cy - 34, time, '#eefaff', 0.22)
        this.triggerBubble(pickLine(this.art, 'signature', serial), time, 2.1)
    } else if (action === 'dizzy') {
        this.spawnDust(cx, cy, time)
        this.triggerBubble(pickLine(this.art, 'dizzy', serial), time, 1.7)
    } else if (action === 'land') {
        this.spawnDust(cx, cy, time)
    } else if (action === 'finish') {
        this.glintAt = time
        this.spawnStar(cx + 46, crownY + 34, time, accent, 0.06)
        this.spawnStar(cx - 42, crownY + 48, time, '#ffe484', 0.16)
    } else if (action === 'hop') {
        this.spawnDust(cx, cy, time)
    }
}

// Compute normal-mode body offsets/tilts before rig matrix is built.
function bodyKinematics(action, actionTime, time, duration, motion, art) {
    var walkDir = action === 'walk-left' ? -1 : action === 'walk-right' ? 1 : 0
    var res = {
        shiftX: 0,
        liftY: 0,
        tilt: 0,
        squash: 0,
        walkDir: walkDir,
        walkAirborne: 0,
        walkStep: -1,
        sigRide: 0,
        sigHoverX: 0,
        sigHoverY: 0
    }
    if (!motion) return res
    var hasSword = !!(art && art.normalKit && art.normalKit.id === 'chunyang-xianling')

    if (walkDir !== 0) {
        var freq = 2.65
        var cycle = actionTime * freq
        var stepIdx = Math.floor(cycle)
        var frac = cycle - stepIdx
        var air = Math.sin(Math.PI * clamp(frac / 0.72, 0, 1))
        var settle = frac >= 0.72 ? Math.sin(Math.PI * (frac - 0.72) / 0.28) : 0
        res.walkStep = stepIdx
        res.walkAirborne = air
        res.liftY = air * 22
        res.shiftX = Math.sin(cycle * Math.PI * 2) * 3.5 * walkDir
        res.tilt = walkDir * (0.065 * air + 0.025) + Math.sin(cycle * Math.PI * 2) * 0.025
        res.squash = settle * 0.11 - air * 0.045
    } else if (action === 'signature') {
        var p = clamp(actionTime / (duration || durations.signature), 0, 1)
        if (hasSword) {
            if (p < 0.18) {
                var c = Math.sin(Math.PI * p / 0.18)
                res.squash = c * 0.12
            } else if (p < 0.34) {
                var u = Rig.smooth(0.18, 0.34, p)
                res.sigRide = u
                res.liftY = u * 58
                res.squash = -Math.sin(Math.PI * u) * 0.08
                res.tilt = Math.sin(Math.PI * u) * -0.05
            } else if (p < 0.76) {
                var ht = (p - 0.34) / 0.42
                res.sigRide = 1
                res.sigHoverX = Math.sin(ht * Math.PI * 2) * 18
                res.sigHoverY = Math.sin(ht * Math.PI * 4) * 6.5
                res.shiftX = res.sigHoverX
                res.liftY = 58 - res.sigHoverY
                res.tilt = Math.cos(ht * Math.PI * 2) * 0.055
            } else if (p < 0.90) {
                var d = 1 - Rig.smooth(0.76, 0.90, p)
                res.sigRide = d
                res.liftY = d * 58
                res.tilt = (1 - d) * 0.03
            } else {
                var ld = (p - 0.90) / 0.10
                res.squash = Math.sin(Math.PI * ld) * 0.14
            }
        } else {
            var j1 = Math.sin(Math.PI * clamp(p / 0.42, 0, 1))
            var j2 = p > 0.46 ? Math.sin(Math.PI * clamp((p - 0.46) / 0.42, 0, 1)) : 0
            res.liftY = Math.max(j1 * 38, j2 * 44)
            res.shiftX = Math.sin(p * Math.PI * 2) * 12
            res.tilt = Math.sin(p * Math.PI * 4) * 0.11
            res.squash = p > 0.88 ? Math.sin(Math.PI * (p - 0.88) / 0.12) * 0.12 : 0
        }
    } else if (action === 'pamper') {
        var pe = Math.sin(Math.PI * clamp(actionTime / (duration || durations.pamper), 0, 1))
        res.liftY = Math.abs(Math.sin(time * 9.5)) * 11 * pe
        res.tilt = Math.sin(time * 11) * 0.085 * pe
        res.squash = (0.06 + Math.sin(time * 19) * 0.035) * pe
    } else if (action === 'dizzy') {
        var de = 1 - Rig.smooth(0.72, 1.0, clamp(actionTime / (duration || durations.dizzy), 0, 1))
        res.tilt = Math.sin(time * 10.5) * 0.13 * de
        res.shiftX = Math.sin(time * 5.2) * 6 * de
        res.squash = 0.05 * de
    } else if (action === 'practice') {
        // Serene meditative qi levitation while Xianling orbits 3D around Chunyang!
        var enter = Rig.smooth(0, 0.35, actionTime)
        if (hasSword) {
            res.liftY = enter * (19 + Math.sin(time * 2.5) * 5.5)
            res.tilt = Math.sin(time * 1.4) * 0.022 * enter
            res.squash = -Math.sin(time * 2.5) * 0.015 * enter
        } else {
            var groove = Math.sin(time * 4.4)
            res.liftY = Math.max(0, groove) * 6.5
            res.tilt = Math.sin(time * 2.2) * 0.032
            res.squash = -groove * 0.022
        }
    } else if (action === 'idle') {
        res.liftY = (Math.sin(time * 2.3) * 0.5 + 0.5) * 2.0
    }
    return res
}

function step(state, sim, dt, pose, kin, motion) {
    var art = sim.art
    var kit = art.normalKit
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
        if (motion) state.onActionEnter(action, sim.serial, time, cx, s.groundY, crownTop)
    }

    if (motion && kin.walkDir !== 0 && kin.walkStep > state.walkStepIndex && kin.walkStep > 0) {
        state.walkStepIndex = kin.walkStep
        state.spawnDust(cx, s.groundY, time)
    }
    if (motion && action === 'signature' && !state.signatureDustDone && sim.actionTime >= durations.signature * 0.89) {
        state.signatureDustDone = true
        state.spawnDust(cx, s.groundY, time)
    }

    var practicing = action === 'practice' && !sim.privacy
    var riding = action === 'signature' && kin.sigRide > 0.35

    // Delicate rising frost-cyan qi motes during practice / sword riding
    if (motion && (practicing || riding) && Math.random() < dt * (practicing ? 5.2 : 7.5)) {
        var col = kit ? kit.accent : '#9fe2f7'
        var col2 = kit ? kit.accentLight : '#ffffff'
        state.spawn({
            kind: 'mote',
            x: cx + (Math.random() - 0.5) * (riding ? 140 : 184),
            y: riding ? feetY + 10 : s.groundY - 4 + (Math.random() - 0.5) * 16,
            vx: (Math.random() - 0.5) * 10,
            vy: -(30 + Math.random() * 24),
            size: 2.3 + Math.random() * 1.3,
            born: time,
            life: 0.85 + Math.random() * 0.4,
            color: Math.random() < 0.45 ? col2 : col,
            accent: col2
        })
    }

    var shScale = clamp(1 - elevation / 155, 0.46, 1.0)
    var shadow = {
        x: cx,
        y: s.groundY + 5,
        rx: 68 * shScale,
        ry: 15 * shScale,
        opacity: (action === 'sleep' ? 0.25 : 0.20) * shScale
    }

    // Clean airy frost-cyan qi ground aura (no crooked static S-line)
    var auraTarget = practicing ? 0.88
        : (action === 'signature' && sim.actionTime < 1.15) ? 0.68
        : (action === 'rest' && kit) ? 0.30 : 0
    state.auraOpacity = motion
        ? state.auraOpacity + (auraTarget - state.auraOpacity) * approach(6, dt)
        : auraTarget
    if (motion && state.auraOpacity > 0.01)
        state.auraAngle = (state.auraAngle + dt * (practicing ? 34 + sim.heat * 28 : 14)) % 360
    var auraPulse = practicing ? (0.5 + 0.5 * Math.sin(time * 4.2)) * 0.14 + Math.min(0.22, sim.keyPulse * 0.22) : 0
    var aura = {
        visible: state.auraOpacity > 0.015,
        x: cx,
        y: s.groundY - 1,
        rx: 114 * (1 + auraPulse * 0.16),
        ry: 28 * (1 + auraPulse * 0.16),
        angle: state.auraAngle,
        opacity: clamp(state.auraOpacity * (0.85 + auraPulse), 0, 1),
        color: kit ? kit.accent : '#88cbe0',
        lightColor: kit ? kit.accentLight : '#eefaff',
        deepColor: kit ? kit.accentDeep : '#2b6a80',
        taiji: !!(kit && kit.id === 'chunyang-xianling')
    }

    // Unified single sword ('Xianling'): sits slung on back by default, flies off back for sword arts!
    var prop = null
    if (kit && kit.propPart && art.rects[kit.propPart]) {
        var backPose = backMountedProp(pose, art, 0)
        var pr = art.rects[kit.propPart]
        var pw = pr[2] * art.scale
        var ph = pr[3] * art.scale
        if (!state.propInit && backPose) {
            state.propInit = true
            state.propX = backPose.x
            state.propY = backPose.y
            state.propAngle = backPose.angleDeg
            state.propScale = 1
        }

        var docked = true
        var tx = backPose ? backPose.x : 78
        var ty = backPose ? backPose.y : 248
        var ta = backPose ? backPose.angleDeg : 134
        var tScale = 1
        var front = false
        var directSnap = false

        if (sim.privacy) {
            docked = true
        } else if (action === 'sleep' || sim.sleep > 0.55) {
            docked = false
            tx = cx - 8; ty = s.groundY + 14; ta = 0; front = true
        } else if (action === 'signature') {
            docked = false
            directSnap = true
            var sp = clamp(sim.actionTime / durations.signature, 0, 1)
            var bx = backPose ? backPose.x : cx + 22
            var by = backPose ? backPose.y : 230
            var ba = backPose ? backPose.angleDeg : 134
            if (sp < 0.20) {
                var u0 = Rig.smooth(0, 0.20, sp)
                tx = mix(bx, cx - 14, u0) + Math.sin(Math.PI * u0) * 32
                ty = mix(by, s.groundY - 2, u0) + Math.sin(Math.PI * u0) * 18
                ta = mix(ba, 0, u0)
                front = u0 > 0.18 && u0 < 0.72
            } else if (sp < 0.88) {
                tx = cx - 14
                ty = feetY - 1
                ta = kin.tilt * 180 / Math.PI * 0.45
                front = false
            } else {
                var u1 = Rig.smooth(0.88, 1.0, sp)
                tx = mix(cx - 14, bx, u1) + Math.sin(Math.PI * u1) * 26
                ty = mix(s.groundY - 2, by, u1) - Math.sin(Math.PI * u1) * 20
                ta = mix(0, ba, u1)
                front = false
            }
        } else if (practicing) {
            // 3D front-and-back orbital flying sword encircling Chunyang!
            docked = false
            if (motion) state.orbitAngle += dt * (2.65 + sim.heat * 1.15)
            var th = state.orbitAngle
            var orx = 148, ory = 44
            var ocy = feetY - 124
            tx = cx + Math.cos(th) * orx
            ty = ocy + Math.sin(th) * ory
            // Tangent vector of ellipse so the silver blade tip always leads the flight path!
            var tvx = -Math.sin(th) * orx
            var tvy = Math.cos(th) * ory
            ta = Math.atan2(tvy, tvx) * 180 / Math.PI
            var depthWave = Math.sin(th)
            front = depthWave > 0
            tScale = 0.88 + depthWave * 0.14
            // Spawn crisp frost-cyan trail sparkles along the orbiting blade tip
            if (motion && time - state.trailAt >= 0.085) {
                state.trailAt = time
                var radT = ta * Math.PI / 180
                var tipX = tx + Math.cos(radT) * (pw * 0.44 * tScale)
                var tipY = ty + Math.sin(radT) * (pw * 0.44 * tScale)
                state.spawn({
                    kind: Math.random() < 0.35 ? 'star' : 'mote',
                    x: tipX,
                    y: tipY,
                    vx: -Math.cos(radT) * 24 + (Math.random() - 0.5) * 10,
                    vy: -Math.sin(radT) * 24 - 8,
                    size: 2.2 + Math.random() * 1.1,
                    born: time,
                    life: 0.42,
                    color: front ? '#eefaff' : '#76c6e6',
                    accent: '#ffffff'
                })
            }
        } else if (action === 'rest') {
            docked = false
            tx = cx - 4; ty = 354 + (motion ? Math.sin(time * 1.6) * 4 : 0); ta = 0; front = true
        } else if (action === 'finish') {
            docked = false
            directSnap = true
            var fp = clamp(sim.actionTime / 0.9, 0, 1)
            var fbx = backPose ? backPose.x : cx + 22
            var fby = backPose ? backPose.y : 230
            var fba = backPose ? backPose.angleDeg : 134
            var arc = Math.sin(Math.PI * fp)
            tx = fbx - arc * 56
            ty = fby - arc * 36
            ta = fba - (1 - Rig.smooth(0, 1, fp)) * 360
            front = false
        }

        if (docked) {
            // Smoothly return to back if recently flying, then stay tightly locked to torso!
            var dist = Math.hypot(tx - state.propX, ty - state.propY)
            if (motion && dist > 6) {
                var rk = approach(13, dt)
                state.propX += (tx - state.propX) * rk
                state.propY += (ty - state.propY) * rk
                state.propAngle = angleApproach(state.propAngle, ta, rk)
                state.propScale += (1 - state.propScale) * rk
            } else {
                state.propX = tx; state.propY = ty; state.propAngle = ta; state.propScale = 1
            }
            state.propFront = false
        } else if (motion && !directSnap) {
            var k = approach(practicing ? 14 : 11, dt)
            state.propX += (tx - state.propX) * k
            state.propY += (ty - state.propY) * k
            state.propAngle = angleApproach(state.propAngle, ta, k)
            state.propScale += (tScale - state.propScale) * k
            state.propFront = front
        } else {
            state.propX = tx; state.propY = ty; state.propAngle = ta; state.propScale = tScale
            state.propFront = front
        }

        if (motion && time >= state.nextGlint && action !== 'sleep') {
            state.glintAt = time
            state.nextGlint = time + 4.0 + Math.random() * 3.0
        }
        var gAge = time - state.glintAt
        var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0

        var hitRect
        if (docked && backPose) {
            hitRect = backPose.hitRect
        } else {
            var rad = state.propAngle * Math.PI / 180
            var cosA = Math.abs(Math.cos(rad)), sinA = Math.abs(Math.sin(rad))
            var bw = pw * state.propScale * cosA + ph * state.propScale * sinA + 28
            var bh = pw * state.propScale * sinA + ph * state.propScale * cosA + 28
            hitRect = { x: state.propX - bw * 0.5, y: state.propY - bh * 0.5, w: bw, h: bh }
        }
        prop = {
            visible: true,
            part: kit.propPart,
            x: state.propX,
            y: state.propY,
            width: pw,
            height: ph,
            angleDeg: state.propAngle,
            scaleX: state.propScale,
            scaleY: state.propScale,
            front: state.propFront,
            glint: glint,
            accent: kit.accentLight,
            docked: docked,
            hitRect: hitRect
        }
    }

    // Step transient pixel particles + synthesize dizzy orbiting stars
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
            opacity: clamp(op, 0, 1),
            color: p.color,
            accent: p.accent
        })
    }

    if (motion && action === 'dizzy') {
        var dEnv = 1 - Rig.smooth(0.75, 1, clamp(sim.actionTime / durations.dizzy, 0, 1))
        for (var k = 0; k < 2; ++k) {
            var theta = time * 6.8 + k * Math.PI
            renderParticles.push({
                kind: 'star',
                x: cx + Math.cos(theta) * 52,
                y: crownTop + 6 + Math.sin(theta) * 14,
                size: 3.4 + Math.sin(theta) * 0.7,
                opacity: clamp(dEnv * (0.72 + 0.28 * Math.sin(theta)), 0, 1),
                color: k === 0 ? '#ffe169' : '#fff7c2',
                accent: '#ffffff'
            })
        }
    }

    var bAge = time - state.bubbleAt
    var bOp = motion && state.bubbleText && bAge >= 0 && bAge < state.bubbleDuration
        ? clamp(bAge < 0.18 ? bAge / 0.18 : 1 - Rig.smooth(state.bubbleDuration - 0.35, state.bubbleDuration, bAge), 0, 1)
        : 0
    var bubble = {
        text: bOp > 0.02 ? state.bubbleText : '',
        opacity: bOp,
        x: cx,
        y: Math.max(s.top + 22, crownTop - 32 - (1 - bOp) * 6)
    }

    return {
        shadow: shadow,
        aura: aura,
        prop: prop,
        particles: renderParticles,
        bubble: bubble,
        walkDir: kin.walkDir,
        walkAirborne: kin.walkAirborne,
        elevated: elevation
    }
}
