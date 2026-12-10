.pragma library
.import "PetAnatomy.js" as Anatomy
.import "PetRig.js" as Rig

// Shared normal-mode companion choreography, ground shadow, aura, multi-prop motion, and pixel particles.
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

function handPalmScene(pose, hand) {
    if (!hand || !hand.art) return null
    var r = Rig.rotate(hand.art.palmX || 0, hand.art.palmY || 0, (hand.angle || 0) * Math.PI / 180)
    return {
        x: pose.originX + (hand.x + r.x) * pose.art.scale,
        y: pose.originY + (hand.y + r.y) * pose.art.scale
    }
}

function makeHitRect(x, y, pw, ph, angleDeg, scale) {
    var rad = angleDeg * Math.PI / 180
    var cosA = Math.abs(Math.cos(rad)), sinA = Math.abs(Math.sin(rad))
    var bw = pw * scale * cosA + ph * scale * sinA + 28
    var bh = pw * scale * sinA + ph * scale * cosA + 28
    return { x: x - bw * 0.5, y: y - bh * 0.5, w: bw, h: bh }
}

// Compute back-slung weapon prop(s) pinned to the character's torso plate.
// Supports both single backMount (e.g. Chunyang) and multi backMounts (e.g. Qixiu twin swords).
function backMountedProps(pose, art, glint) {
    var kit = art && art.normalKit
    if (!kit || !kit.propPart || !art.rects[kit.propPart]) return []
    var mounts = kit.backMounts || (kit.backMount ? [kit.backMount] : [])
    if (!mounts.length) return []
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale
    var ph = pr[3] * art.scale
    var plateDeg = pose.plate ? pose.plate.angle * 180 / Math.PI : 0
    var out = []
    for (var i = 0; i < mounts.length; ++i) {
        var bm = mounts[i]
        var p = Rig.scene(pose, bm[0], bm[1])
        var ang = bm[2] + plateDeg
        var sy = bm.length > 3 ? bm[3] : 1
        var rad = ang * Math.PI / 180
        var hiltX = p.x - Math.cos(rad) * (pw * 0.42)
        var hiltY = p.y - Math.sin(rad) * (pw * 0.42)
        out.push({
            visible: true,
            part: kit.propPart,
            x: p.x,
            y: p.y,
            width: pw,
            height: ph,
            angleDeg: ang,
            scaleX: 1,
            scaleY: sy,
            front: false,
            glint: glint || 0,
            accent: kit.accentLight,
            docked: true,
            hitRect: { x: hiltX - 40, y: hiltY - 42, w: 80, h: 84 }
        })
    }
    return out
}

function backMountedProp(pose, art, glint) {
    var list = backMountedProps(pose, art, glint)
    return list.length ? list[0] : null
}

function State(art) {
    this.art = art
    this.reset()
}

State.prototype.reset = function() {
    var kit = this.art && this.art.normalKit
    var s = Anatomy.normalScene
    var count = kit && kit.propCount ? kit.propCount : (kit && kit.propPart ? 1 : 0)
    this.propSlots = []
    for (var i = 0; i < count; ++i) {
        this.propSlots.push({ init: false, x: s.centerX, y: 230, angle: 134, scale: 1, front: false })
    }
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
    this.signatureBloomDone = false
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

State.prototype.spawnButterflyBloom = function(cx, cy, time) {
    var colors = ['#f8a6be', '#fde49c', '#f4c8f0', '#ffeef5']
    for (var i = 0; i < 8; ++i) {
        var th = (i / 8) * Math.PI * 2 + 0.25
        var spd = 46 + (i % 2) * 20
        this.spawn({
            kind: i % 3 === 0 ? 'heart' : (i % 2 === 0 ? 'star' : 'mote'),
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.65 - 12,
            size: i % 3 === 0 ? 3.2 : 2.8,
            born: time,
            life: 0.78 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fff7fb'
        })
    }
}

State.prototype.onActionEnter = function(action, serial, time, cx, cy, crownY) {
    var kit = this.art && this.art.normalKit
    var accent = kit ? kit.accent : '#ffe078'
    this.walkStepIndex = -1
    this.signatureDustDone = false
    this.signatureBloomDone = false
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
        if (kit && kit.id === 'qixiu-chaidie') {
            this.spawnHeart(cx - 56, crownY + 28, time, 0.14)
            this.spawnHeart(cx + 56, crownY + 24, time, 0.30)
            this.spawnStar(cx - 72, cy - 86, time, '#f49cb8', 0.10)
            this.spawnStar(cx + 72, cy - 86, time, '#f7d996', 0.22)
        } else {
            this.spawnStar(cx - 56, cy - 28, time, accent, 0.12)
            this.spawnStar(cx + 58, cy - 34, time, '#eefaff', 0.22)
        }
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
        danceMode: '',
        dancePhase: 0,
        walkDir: walkDir,
        walkAirborne: 0,
        walkStep: -1,
        sigRide: 0,
        sigHoverX: 0,
        sigHoverY: 0
    }
    if (!motion) return res
    var kitId = art && art.normalKit ? art.normalKit.id : ''
    var isChunyang = kitId === 'chunyang-xianling'
    var isQixiu = kitId === 'qixiu-chaidie'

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
        if (isChunyang) {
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
        } else if (isQixiu) {
            // Qixiu '名动四方' (Yunshang Butterfly Bloom): cute upright hop + joyful sway under crossed butterfly swords!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
            } else if (p < 0.44) {
                var hopU = (p - 0.16) / 0.28
                res.liftY = Math.sin(Math.PI * hopU) * 28
                res.tilt = Math.sin(Math.PI * hopU * 2) * 0.075
                res.squash = -Math.sin(Math.PI * hopU) * 0.06
            } else if (p < 0.84) {
                var bt = (p - 0.44) / 0.40
                var envB = Math.sin(Math.PI * bt)
                res.shiftX = Math.sin(bt * Math.PI * 2) * 10
                res.liftY = Math.abs(Math.sin(bt * Math.PI * 2)) * 9 * envB
                res.tilt = Math.sin(bt * Math.PI * 2) * 0.08
                res.squash = (1 - Math.abs(Math.sin(bt * Math.PI * 2))) * 0.04 * envB
            } else {
                var ldq = (p - 0.84) / 0.16
                res.squash = Math.sin(Math.PI * ldq) * 0.09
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
        var enter = Rig.smooth(0, 0.35, actionTime)
        if (isChunyang) {
            res.liftY = enter * (19 + Math.sin(time * 2.5) * 5.5)
            res.tilt = Math.sin(time * 1.4) * 0.022 * enter
            res.squash = -Math.sin(time * 2.5) * 0.015 * enter
        } else if (isQixiu) {
            // Qixiu '云裳蝶舞': plump front-facing musical sway & light tiptoe bounce (zero flat 2D flipping!)
            var beat = actionTime * 3.6
            var stepBounce = Math.abs(Math.sin(beat))
            res.danceMode = 'practice'
            res.shiftX = enter * Math.sin(beat) * 9
            res.liftY = enter * stepBounce * 11
            res.tilt = enter * Math.sin(beat) * 0.075
            res.squash = enter * (1 - stepBounce) * 0.05
        } else {
            var groove = Math.sin(time * 4.4)
            res.liftY = Math.max(0, groove) * 6.5
            res.tilt = Math.sin(time * 2.2) * 0.032
            res.squash = -groove * 0.022
        }
    } else if (action === 'rest' && isQixiu) {
        res.danceMode = 'rest'
        res.tilt = Math.sin(time * 1.6) * 0.03
    } else if (action === 'idle') {
        res.liftY = (Math.sin(time * 2.3) * 0.5 + 0.5) * 2.0
    }
    return res
}

function stepChunyangProp(state, sim, dt, pose, kin, motion, cx, feetY, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0]
    var backPose = backPoses[0]
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg; slot.scale = 1
    }

    var docked = true
    var tx = backPose ? backPose.x : 78
    var ty = backPose ? backPose.y : 248
    var ta = backPose ? backPose.angleDeg : 134
    var tScale = 1, front = false, directSnap = false

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false; tx = cx - 8; ty = s.groundY + 14; ta = 0; front = true
    } else if (action === 'signature') {
        docked = false; directSnap = true
        var sp = clamp(sim.actionTime / durations.signature, 0, 1)
        var bx = backPose ? backPose.x : cx + 22, by = backPose ? backPose.y : 230, ba = backPose ? backPose.angleDeg : 134
        if (sp < 0.20) {
            var u0 = Rig.smooth(0, 0.20, sp)
            tx = mix(bx, cx - 14, u0) + Math.sin(Math.PI * u0) * 32
            ty = mix(by, s.groundY - 2, u0) + Math.sin(Math.PI * u0) * 18
            ta = mix(ba, 0, u0)
            front = u0 > 0.18 && u0 < 0.72
        } else if (sp < 0.88) {
            tx = cx - 14; ty = feetY - 1; ta = kin.tilt * 180 / Math.PI * 0.45; front = false
        } else {
            var u1 = Rig.smooth(0.88, 1.0, sp)
            tx = mix(cx - 14, bx, u1) + Math.sin(Math.PI * u1) * 26
            ty = mix(s.groundY - 2, by, u1) - Math.sin(Math.PI * u1) * 20
            ta = mix(0, ba, u1); front = false
        }
    } else if (practicing) {
        docked = false
        if (motion) state.orbitAngle += dt * (2.65 + sim.heat * 1.15)
        var th = state.orbitAngle, orx = 148, ory = 44, ocy = feetY - 124
        tx = cx + Math.cos(th) * orx
        ty = ocy + Math.sin(th) * ory
        var tvx = -Math.sin(th) * orx, tvy = Math.cos(th) * ory
        ta = Math.atan2(tvy, tvx) * 180 / Math.PI
        var depthWave = Math.sin(th)
        front = depthWave > 0
        tScale = 0.88 + depthWave * 0.14
        if (motion && time - state.trailAt >= 0.085) {
            state.trailAt = time
            var radT = ta * Math.PI / 180
            state.spawn({
                kind: Math.random() < 0.35 ? 'star' : 'mote',
                x: tx + Math.cos(radT) * (pw * 0.44 * tScale),
                y: ty + Math.sin(radT) * (pw * 0.44 * tScale),
                vx: -Math.cos(radT) * 24 + (Math.random() - 0.5) * 10,
                vy: -Math.sin(radT) * 24 - 8,
                size: 2.2 + Math.random() * 1.1,
                born: time, life: 0.42,
                color: front ? '#eefaff' : '#76c6e6', accent: '#ffffff'
            })
        }
    } else if (action === 'rest') {
        docked = false; tx = cx - 4; ty = 354 + (motion ? Math.sin(time * 1.6) * 4 : 0); ta = 0; front = true
    } else if (action === 'finish') {
        docked = false; directSnap = true
        var fp = clamp(sim.actionTime / 0.9, 0, 1)
        var fbx = backPose ? backPose.x : cx + 22, fby = backPose ? backPose.y : 230, fba = backPose ? backPose.angleDeg : 134
        var arc = Math.sin(Math.PI * fp)
        tx = fbx - arc * 56; ty = fby - arc * 36
        ta = fba - (1 - Rig.smooth(0, 1, fp)) * 360; front = false
    }

    if (docked) {
        var dist = Math.hypot(tx - slot.x, ty - slot.y)
        if (motion && dist > 6) {
            var rk = approach(13, dt)
            slot.x += (tx - slot.x) * rk; slot.y += (ty - slot.y) * rk
            slot.angle = angleApproach(slot.angle, ta, rk); slot.scale += (1 - slot.scale) * rk
        } else {
            slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = 1
        }
        slot.front = false
    } else if (motion && !directSnap) {
        var k = approach(practicing ? 14 : 11, dt)
        slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
        slot.angle = angleApproach(slot.angle, ta, k); slot.scale += (tScale - slot.scale) * k
        slot.front = front
    } else {
        slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = tScale; slot.front = front
    }

    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    return [{
        visible: true, part: kit.propPart,
        x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale,
        front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepQixiuProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    var results = []

    for (var i = 0; i < 2; ++i) {
        var slot = state.propSlots[i]
        var backPose = backPoses[i] || backPoses[0]
        var backSy = backPose ? backPose.scaleY : (i === 0 ? 1 : -1)
        if (!slot.init && backPose) {
            slot.init = true
            slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
            slot.scale = 1; slot.scaleYSign = backSy
        }
        var isLeft = i === 0
        var sign = isLeft ? -1 : 1
        var docked = true
        var tx = backPose ? backPose.x : cx + sign * 48
        var ty = backPose ? backPose.y : 200
        var ta = backPose ? backPose.angleDeg : (isLeft ? 53 : 127)
        var tScale = 1, tSySign = backSy, front = false, directSnap = false

        if (sim.privacy) {
            docked = true
        } else if (action === 'sleep' || sim.sleep > 0.55) {
            docked = false
            tx = cx + sign * 8; ty = s.groundY + 18
            ta = isLeft ? 7 : 173
            tSySign = isLeft ? 1 : -1
            front = true
        } else if (action === 'signature') {
            // '名动四方 · 蝶光莲纹': twin swords soar above her crown, cross into a luminous butterfly halo, bloom healing petals, then glide home!
            docked = false
            directSnap = true
            var p = kin.dancePhase
            var haloY = Math.max(s.top + 82, crownTop - 10)
            var crossX = cx + sign * 24
            var crossAng = isLeft ? -28 : -152
            var fanX = cx + sign * 128
            var fanY = feetY - 242
            var fanAng = isLeft ? -114 : -66
            if (p < 0.28) {
                var u0 = Rig.smooth(0, 0.28, p)
                var arc0 = Math.sin(Math.PI * u0)
                tx = mix(backPose.x, crossX, u0) + sign * arc0 * 44
                ty = mix(backPose.y, haloY, u0) - arc0 * 14
                ta = mix(backPose.angleDeg, crossAng, u0)
                tScale = mix(1, 0.84, u0)
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
                front = u0 > 0.35
            } else if (p < 0.52) {
                var u1 = (p - 0.28) / 0.24
                var pulse = Math.sin(Math.PI * u1)
                tx = crossX + sign * pulse * 8
                ty = haloY - pulse * 8
                ta = crossAng - sign * pulse * 5
                tScale = 0.84 + pulse * 0.07
                tSySign = isLeft ? 1 : -1
                front = true
            } else if (p < 0.78) {
                var u2 = Rig.smooth(0.52, 0.78, p)
                tx = mix(crossX, fanX, u2)
                ty = mix(haloY, fanY, u2) + Math.sin(Math.PI * u2) * 14
                ta = mix(crossAng, fanAng, u2)
                tScale = mix(0.84, 0.84, u2)
                tSySign = isLeft ? -1 : 1
                front = true
            } else {
                var u3 = Rig.smooth(0.78, 1.0, p)
                var arc3 = Math.sin(Math.PI * u3)
                tx = mix(fanX, backPose.x, u3) + sign * arc3 * 14
                ty = mix(fanY, backPose.y, u3) - arc3 * 18
                ta = mix(fanAng, backPose.angleDeg, u3)
                tScale = mix(0.84, 1, u3)
                tSySign = backSy
                front = false
            }
        } else if (practicing) {
            // '云裳蝶舞': twin 1:1 pixel swords hover symmetrically in unison like glowing butterfly wings clearly above her hands!
            docked = false
            var phase = time * (2.6 + sim.heat * 0.6)
            var wingBeat = Math.sin(phase)
            var wingSpread = Math.cos(phase)
            tx = cx + sign * (134 + wingSpread * 10)
            ty = feetY - 246 + wingBeat * 16
            ta = isLeft ? (-114 - wingSpread * 10) : (-66 + wingSpread * 10)
            tScale = 0.78 + wingBeat * 0.03
            tSySign = isLeft ? -1 : 1
            front = true
            if (motion && time - state.trailAt >= 0.075 && i === (Math.floor(time * 13) % 2)) {
                state.trailAt = time
                var radT = ta * Math.PI / 180
                var tipX = tx + Math.cos(radT) * (pw * 0.44 * tScale)
                var tipY = ty + Math.sin(radT) * (pw * 0.44 * tScale)
                state.spawn({
                    kind: Math.random() < 0.24 ? 'heart' : (Math.random() < 0.60 ? 'star' : 'mote'),
                    x: tipX, y: tipY,
                    vx: sign * (6 + Math.random() * 10) + (Math.random() - 0.5) * 10,
                    vy: -(12 + Math.random() * 14),
                    size: 2.3 + Math.random() * 0.8,
                    born: time, life: 0.52,
                    color: Math.random() < 0.5 ? '#f8a6be' : (Math.random() < 0.5 ? '#fde49c' : '#ffeef5'),
                    accent: '#fff7fb'
                })
            }
        } else if (action === 'finish') {
            docked = false
            directSnap = true
            var fp = clamp(sim.actionTime / 0.9, 0, 1)
            var arcF = Math.sin(Math.PI * fp)
            tx = backPose.x + sign * arcF * 34
            ty = backPose.y - arcF * 24
            ta = backPose.angleDeg + sign * (1 - Rig.smooth(0, 1, fp)) * 28
            tScale = 1; tSySign = backSy; front = false
        }

        if (docked) {
            var dist = Math.hypot(tx - slot.x, ty - slot.y)
            if (motion && dist > 6) {
                var rk = approach(12, dt)
                slot.x += (tx - slot.x) * rk; slot.y += (ty - slot.y) * rk
                slot.angle = angleApproach(slot.angle, ta, rk)
                slot.scale += (1 - slot.scale) * rk
            } else {
                slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = 1
            }
            slot.scaleYSign = backSy
            slot.front = false
        } else if (motion && !directSnap) {
            var k = approach(practicing ? 11 : 10, dt)
            slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
            slot.angle = angleApproach(slot.angle, ta, k)
            slot.scale += (tScale - slot.scale) * k
            slot.scaleYSign = tSySign
            slot.front = front
        } else {
            slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = tScale
            slot.scaleYSign = tSySign; slot.front = front
        }

        var syOut = slot.scale * (slot.scaleYSign || 1)
        var hr = docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
        results.push({
            visible: true, part: kit.propPart,
            x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: syOut,
            front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
            hitRect: hr
        })
    }
    return results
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
    if (motion && action === 'signature' && kit && kit.id === 'qixiu-chaidie' && !state.signatureBloomDone && sim.actionTime >= durations.signature * 0.36) {
        state.signatureBloomDone = true
        state.glintAt = time
        state.spawnButterflyBloom(cx, Math.max(s.top + 82, crownTop - 10), time)
    }
    if (motion && action === 'signature' && !state.signatureDustDone && sim.actionTime >= durations.signature * (kit && kit.id === 'qixiu-chaidie' ? 0.45 : 0.89)) {
        state.signatureDustDone = true
        state.spawnDust(cx, s.groundY, time)
    }

    var practicing = action === 'practice' && !sim.privacy
    var riding = action === 'signature' && kin.sigRide > 0.35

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

    var auraTarget = practicing ? 0.88
        : (action === 'signature' && sim.actionTime < (kit && kit.id === 'qixiu-chaidie' ? 1.85 : 1.35)) ? 0.72
        : (action === 'rest' && kit) ? 0.30 : 0
    state.auraOpacity = motion
        ? state.auraOpacity + (auraTarget - state.auraOpacity) * approach(6, dt)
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
        opacity: clamp(state.auraOpacity * (0.85 + auraPulse), 0, 1),
        color: kit ? kit.accent : '#88cbe0',
        lightColor: kit ? kit.accentLight : '#eefaff',
        deepColor: kit ? kit.accentDeep : '#2b6a80',
        taiji: !!(kit && (kit.id === 'chunyang-xianling' || kit.id === 'qixiu-chaidie'))
    }

    if (motion && time >= state.nextGlint && action !== 'sleep') {
        state.glintAt = time
        state.nextGlint = time + 4.0 + Math.random() * 3.0
    }

    var props = []
    if (kit && kit.propPart && art.rects[kit.propPart]) {
        var backPoses = backMountedProps(pose, art, 0)
        if (kit.id === 'qixiu-chaidie')
            props = stepQixiuProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
        else
            props = stepChunyangProp(state, sim, dt, pose, kin, motion, cx, feetY, practicing, backPoses)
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
        prop: props.length ? props[0] : null,
        props: props,
        particles: renderParticles,
        bubble: bubble,
        walkDir: kin.walkDir,
        walkAirborne: kin.walkAirborne,
        elevated: elevation
    }
}
