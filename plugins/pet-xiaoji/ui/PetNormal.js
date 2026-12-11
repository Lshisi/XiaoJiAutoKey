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
    dust: 'M-2 -1H1V0H2V1H-1V0H-2Z',
    ginkgo: 'M0 3H1V1H2V0H3V-2H2V-3H-2V-3H-3V-2H-3V0H-2V1H-1V3Z',
    note: 'M0 -3H2V-1H1V2H0V3H-2V2H-3V1H-2V0H0Z'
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

function kitPropParts(kit) {
    if (!kit) return []
    if (kit.propParts && kit.propParts.length) return kit.propParts
    if (!kit.propPart) return []
    var count = kit.propCount || 1
    var out = []
    for (var i = 0; i < count; ++i) out.push(kit.propPart)
    return out
}

// Compute back-slung weapon prop(s) pinned to the character's torso plate.
// Supports single backMount, symmetric twin backMounts, and heterogeneous propParts (e.g. Cangjian light + heavy swords).
function backMountedProps(pose, art, glint) {
    var kit = art && art.normalKit
    var parts = kitPropParts(kit)
    if (!parts.length) return []
    var mounts = kit.backMounts || (kit.backMount ? [kit.backMount] : [])
    if (!mounts.length) return []
    var plateDeg = pose.plate ? pose.plate.angle * 180 / Math.PI : 0
    var out = []
    for (var i = 0; i < mounts.length; ++i) {
        var part = parts[Math.min(i, parts.length - 1)]
        var pr = art.rects[part]
        if (!pr) continue
        var pw = pr[2] * art.scale
        var ph = pr[3] * art.scale
        var bm = mounts[i]
        var p = Rig.scene(pose, bm[0], bm[1])
        var ang = bm[2] + plateDeg
        var sy = bm.length > 3 ? bm[3] : 1
        var sc = bm.length > 4 ? bm[4] : 1
        var rad = ang * Math.PI / 180
        var hiltX, hiltY
        if (ph > pw) {
            var tipR = Rig.rotate(-pw * sc * 0.24, -ph * sc * 0.34, rad)
            hiltX = p.x + tipR.x
            hiltY = p.y + tipR.y
        } else {
            hiltX = p.x - Math.cos(rad) * (pw * sc * 0.42)
            hiltY = p.y - Math.sin(rad) * (pw * sc * 0.42)
        }
        out.push({
            visible: true,
            part: part,
            x: p.x,
            y: p.y,
            width: pw,
            height: ph,
            angleDeg: ang,
            scaleX: sc,
            scaleY: sy * sc,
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
    var count = kit ? kitPropParts(kit).length : 0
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
    this.wanhuaStage = 0
    this.wanhuaTapIndex = -1
    this.wanhuaSealKey = -1
    this.wanhuaWrite = { active: false, x: s.centerX, y: 368, handleX: s.centerX + 20, handleY: 340, admiring: false, cycU: 0 }
    this.wanhuaScroll = null
    this.wanhuaStrokes = []
    this.qixiuTrails = [[], []]
    this.qixiuAct3BloomKey = -1
    this.qixiuSigStage = 0
    this.qixiuHaloStrokes = []
    this.shaolinTrail = []
    this.shaolinAct3SlamKey = -1
    this.shaolinSigStage = 0
    this.shaolinStrokes = []
    this.cangjianTrails = [[], []]
    this.cangjianSlashKey = -1
    this.cangjianSwitchKey = -1
    this.cangjianSlamKey = -1
    this.cangjianSigStage = 0
    this.cangjianStrokes = []
    this.tianceSigStage = 0
    this.tianceThrustKey = -1
    this.tianceStampKey = -1
    this.tianceStrokes = []
    this.changgeSigStage = 0
    this.changgeChordKey = -1
    this.changgeStrokes = []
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

State.prototype.spawnInkBloom = function(cx, cy, time) {
    var colors = ['#b48ae6', '#e6cef9', '#fde49c', '#fff4fc']
    for (var i = 0; i < 8; ++i) {
        var th = (i / 8) * Math.PI * 2 + 0.15
        var spd = 42 + (i % 2) * 18
        this.spawn({
            kind: i % 3 === 0 ? 'heart' : (i % 2 === 0 ? 'star' : 'mote'),
            x: cx + Math.cos(th) * 12,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.62 - 14,
            size: i % 3 === 0 ? 3.0 : 2.7,
            born: time,
            life: 0.78 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fff9ff'
        })
    }
}

State.prototype.spawnZenBloom = function(cx, cy, time) {
    var colors = ['#ffd86b', '#fff4cf', '#f5b841', '#ffe89a']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.12
        var spd = 44 + (i % 2) * 22
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'mote',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 9,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.52 - 14,
            size: i % 2 === 0 ? 3.2 : 2.6,
            born: time,
            life: 0.72 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fffdf2'
        })
    }
}

State.prototype.spawnGinkgoBloom = function(cx, cy, time) {
    var colors = ['#ffd84d', '#f5a623', '#ffe87a', '#fff5cc']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.16
        var spd = 48 + (i % 2) * 22
        this.spawn({
            kind: i % 2 === 0 ? 'ginkgo' : 'star',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.56 - 16,
            size: i % 2 === 0 ? 3.2 : 2.8,
            born: time,
            life: 0.80 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fffdf2'
        })
    }
}

State.prototype.spawnFlameBloom = function(cx, cy, time) {
    var colors = ['#e64838', '#ff8c38', '#ffd84d', '#fff6d6']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.2
        var spd = 46 + (i % 2) * 22
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'mote',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.55 - 16,
            size: i % 2 === 0 ? 3.2 : 2.6,
            born: time,
            life: 0.74 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fff8e8'
        })
    }
}

State.prototype.spawnNoteBloom = function(cx, cy, time) {
    var colors = ['#39a38c', '#7ee0c8', '#ffd978', '#f0fffb']
    for (var i = 0; i < 9; ++i) {
        var th = (i / 9) * Math.PI * 2 + 0.15
        var spd = 40 + (i % 2) * 18
        this.spawn({
            kind: i % 3 === 2 ? 'star' : 'note',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.55 - 18,
            size: i % 3 === 2 ? 2.6 : 2.9,
            born: time,
            life: 0.82 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#f0fffb'
        })
    }
}

State.prototype.onActionEnter = function(action, serial, time, cx, cy, crownY) {
    var kit = this.art && this.art.normalKit
    var accent = kit ? kit.accent : '#ffe078'
    this.walkStepIndex = -1
    this.signatureDustDone = false
    this.signatureBloomDone = false
    this.wanhuaStage = 0
    this.wanhuaTapIndex = -1
    this.wanhuaSealKey = -1
    this.wanhuaWrite = { active: false, x: 248, y: 368, handleX: 268, handleY: 340, admiring: false, cycU: 0 }
    this.wanhuaScroll = null
    this.wanhuaStrokes = []
    this.qixiuTrails = [[], []]
    this.qixiuAct3BloomKey = -1
    this.qixiuSigStage = 0
    this.qixiuHaloStrokes = []
    this.shaolinTrail = []
    this.shaolinAct3SlamKey = -1
    this.shaolinSigStage = 0
    this.shaolinStrokes = []
    this.cangjianTrails = [[], []]
    this.cangjianSlashKey = -1
    this.cangjianSwitchKey = -1
    this.cangjianSlamKey = -1
    this.cangjianSigStage = 0
    this.cangjianStrokes = []
    this.tianceSigStage = 0
    this.tianceThrustKey = -1
    this.tianceStampKey = -1
    this.tianceStrokes = []
    this.changgeSigStage = 0
    this.changgeChordKey = -1
    this.changgeStrokes = []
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
        } else if (kit && kit.id === 'wanhua-hanmo') {
            this.spawnStar(cx - 64, crownY + 22, time, '#b48ae6', 0.10)
            this.spawnStar(cx + 58, crownY + 18, time, '#fde49c', 0.22)
        } else if (kit && kit.id === 'shaolin-chanzhang') {
            this.spawnStar(cx - 58, crownY + 18, time, '#ffd86b', 0.10)
            this.spawnStar(cx + 58, crownY + 18, time, '#fff4cf', 0.22)
        } else if (kit && kit.id === 'cangjian-shuangjian') {
            this.spawnStar(cx - 60, crownY + 20, time, '#ffd84d', 0.10)
            this.spawnStar(cx + 60, crownY + 20, time, '#fff5cc', 0.22)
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
    var isWanhua = kitId === 'wanhua-hanmo'
    var isShaolin = kitId === 'shaolin-chanzhang'
    var isCangjian = kitId === 'cangjian-shuangjian'
    var isTiance = kitId === 'tiance-changqiang'
    var isChangge = kitId === 'changge-guqin'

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
            // Qixiu '蝶光绽放': crouch -> buoyant circular-halo spin -> jubilant overhead cross & double-hop butterfly bloom!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.15) {
                res.squash = Math.sin(Math.PI * p / 0.15) * 0.11
            } else if (p < 0.52) {
                var cu = (p - 0.15) / 0.37
                res.liftY = 8 + Math.sin(Math.PI * cu) * 14
                res.shiftX = Math.sin(cu * Math.PI * 2) * 11
                res.tilt = Math.sin(cu * Math.PI * 2) * 0.08
                res.squash = -Math.sin(Math.PI * cu) * 0.05
            } else if (p < 0.82) {
                var bt = (p - 0.52) / 0.30
                var hop2 = Math.abs(Math.sin(bt * Math.PI * 2))
                res.liftY = hop2 * 24
                res.shiftX = Math.sin(bt * Math.PI * 2) * 9
                res.tilt = Math.sin(bt * Math.PI * 2) * 0.085
                res.squash = (1 - hop2) * 0.055 - hop2 * 0.03
            } else {
                var ldq = (p - 0.82) / 0.18
                res.squash = Math.sin(Math.PI * ldq) * 0.10
            }
        } else if (isWanhua) {
            // Wanhua '墨韵生花': 4-act grand calligraphy choreography (crouch -> buoyant circle-painting sway -> joyous blossom-dab hop -> settle)
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.14) {
                res.squash = Math.sin(Math.PI * p / 0.14) * 0.11
            } else if (p < 0.54) {
                var cu = (p - 0.14) / 0.40
                var cAng = cu * Math.PI * 2
                res.liftY = 10 + Math.sin(Math.PI * cu) * 14
                res.shiftX = -Math.sin(cAng) * 12
                res.tilt = -Math.sin(cAng) * 0.085
                res.squash = -Math.sin(Math.PI * cu) * 0.045
            } else if (p < 0.80) {
                var du = (p - 0.54) / 0.26
                res.liftY = Math.abs(Math.sin(du * Math.PI * 2)) * 18
                res.shiftX = Math.sin(du * Math.PI * 2) * 8
                res.tilt = Math.sin(du * Math.PI * 2) * 0.08
                res.squash = (1 - Math.abs(Math.sin(du * Math.PI * 2))) * 0.05
            } else {
                var wld = (p - 0.80) / 0.20
                res.squash = Math.sin(Math.PI * wld) * 0.09
            }
        } else if (isShaolin) {
            // Shaolin '金钟佛光': anticipation crouch -> serene levitation under golden bell -> snappy drop & grounded martial slam!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.12
            } else if (p < 0.52) {
                var su1 = (p - 0.16) / 0.36
                res.liftY = 18 + Math.sin(Math.PI * su1) * 6
                res.squash = -Math.sin(Math.PI * su1) * 0.045
                res.tilt = Math.sin(su1 * Math.PI * 2) * 0.025
            } else if (p < 0.64) {
                var su2 = (p - 0.52) / 0.12
                res.liftY = (1 - Rig.smooth(0, 0.7, su2)) * 18
                res.squash = su2 > 0.60 ? Math.sin(Math.PI * (su2 - 0.60) / 0.40) * 0.16 : 0
                res.tilt = -0.04 * Math.sin(Math.PI * su2)
            } else if (p < 0.84) {
                res.squash = 0.045 * (1 - (p - 0.64) / 0.20)
                res.tilt = -0.025 * (1 - (p - 0.64) / 0.20)
            } else {
                var sld = (p - 0.84) / 0.16
                res.squash = Math.sin(Math.PI * sld) * 0.07
            }
        } else if (isCangjian) {
            // Cangjian '鹤归孤山': deep crouch -> high leap & airborne charge -> heavy greatsword dive slam & ground tremor!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.22) {
                var cu = Rig.smooth(0, 0.22, p)
                res.squash = Math.sin(Math.PI * p / 0.22) * 0.14
                res.tilt = -0.05 * cu
            } else if (p < 0.48) {
                var jU = Rig.smooth(0.22, 0.42, p)
                res.liftY = jU * 62
                res.squash = -0.07 * Math.sin(Math.PI * jU)
                res.tilt = -0.075 * jU
            } else if (p < 0.57) {
                var dU = (p - 0.48) / 0.09
                res.liftY = (1 - dU * dU) * 62
                res.tilt = mix(-0.075, 0.065, dU)
                res.squash = -0.04 * (1 - dU)
            } else if (p < 0.84) {
                var impT = (p - 0.57) / 0.27
                var decay = Math.max(0, 1 - impT / 0.55)
                res.shiftX = Math.sin((p - 0.57) * 90) * 5.5 * decay
                res.squash = impT < 0.42 ? Math.sin(Math.PI * impT / 0.42) * 0.18 : 0.03 * (1 - (impT - 0.42) / 0.58)
                res.tilt = 0.065 * decay
            } else {
                var cld = (p - 0.84) / 0.16
                res.squash = Math.sin(Math.PI * cld) * 0.06
            }
        } else if (isTiance) {
            // Tiance '龙牙破阵': crouch windup -> triple lance thrusts (left/right/lift) -> planted spear ground shock!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.20) {
                var cu = Rig.smooth(0, 0.20, p)
                res.squash = Math.sin(Math.PI * p / 0.20) * 0.13
                res.tilt = -0.06 * cu
            } else if (p < 0.31) {
                var t1 = Math.sin(Math.PI * (p - 0.20) / 0.11)
                res.shiftX = -11 * t1
                res.tilt = -0.08 * t1
                res.liftY = 4 * t1
            } else if (p < 0.42) {
                var t2 = Math.sin(Math.PI * (p - 0.31) / 0.11)
                res.shiftX = 11 * t2
                res.tilt = 0.08 * t2
                res.liftY = 6 * t2
            } else if (p < 0.52) {
                var t3 = (p - 0.42) / 0.10
                res.liftY = Math.sin(Math.PI * t3 * 0.7) * 16
                res.shiftX = 6 * (1 - t3)
                res.tilt = -0.05 * t3
            } else if (p < 0.62) {
                var dU = (p - 0.52) / 0.10
                res.liftY = (1 - dU * dU) * 16
                res.shiftX = -4 * dU
                res.tilt = -0.04 * dU
            } else if (p < 0.84) {
                var impT = (p - 0.62) / 0.22
                var decay = Math.max(0, 1 - impT / 0.55)
                res.shiftX = Math.sin((p - 0.62) * 85) * 4.5 * decay
                res.squash = impT < 0.42 ? Math.sin(Math.PI * impT / 0.42) * 0.16 : 0.03 * (1 - (impT - 0.42) / 0.58)
                res.tilt = -0.045 * decay
            } else {
                var tld = (p - 0.84) / 0.16
                res.squash = Math.sin(Math.PI * tld) * 0.06
            }
        } else if (isChangge) {
            // Changge '高山流水': gentle anticipation -> serene levitation while playing guqin -> crescendo lift & soft settle!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.18) {
                res.squash = Math.sin(Math.PI * p / 0.18) * 0.08
            } else if (p < 0.56) {
                var cu = (p - 0.18) / 0.38
                var sway = Math.sin(cu * Math.PI * 3)
                res.liftY = Rig.smooth(0.18, 0.28, p) * 18 + Math.sin(cu * Math.PI * 2) * 3.5
                res.shiftX = sway * 6
                res.tilt = sway * 0.055
                res.squash = -Math.sin(Math.PI * cu) * 0.035
            } else if (p < 0.84) {
                var fu = (p - 0.56) / 0.28
                if (fu < 0.42) {
                    var fuA = fu / 0.42
                    res.liftY = 18 + Math.sin(Math.PI * fuA * 0.5) * 10
                    res.squash = -0.04 * fuA
                } else {
                    var fuB = (fu - 0.42) / 0.58
                    res.liftY = (1 - Rig.smooth(0, 0.45, fuB)) * 28
                    res.squash = fuB > 0.35 ? Math.sin(Math.PI * (fuB - 0.35) / 0.65) * 0.11 : 0
                }
                res.tilt = Math.sin(fu * Math.PI * 2) * 0.045
            } else {
                var gld = (p - 0.84) / 0.16
                res.squash = Math.sin(Math.PI * gld) * 0.05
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
            // Qixiu '云裳蝶舞' (6.0s 3-act flowing sword dance: 3D twin-orbit -> mirror ∞ butterfly -> overhead cross bloom)
            var qCyc = (actionTime % 6.0) / 6.0
            res.danceMode = 'practice'
            res.dancePhase = qCyc
            if (qCyc < 0.38) {
                var q1 = qCyc / 0.38
                var qBeat = q1 * Math.PI * 4
                res.shiftX = enter * Math.sin(qBeat) * 8
                res.liftY = enter * Math.abs(Math.sin(qBeat)) * 9
                res.tilt = enter * Math.sin(qBeat) * 0.07
                res.squash = enter * (1 - Math.abs(Math.sin(qBeat))) * 0.045
            } else if (qCyc < 0.72) {
                var q2 = (qCyc - 0.38) / 0.34
                var qPhi = q2 * Math.PI * 2
                res.shiftX = enter * Math.sin(qPhi * 2) * 11
                res.liftY = enter * (4 + Math.abs(Math.cos(qPhi * 2)) * 10)
                res.tilt = enter * Math.sin(qPhi * 2) * 0.085
                res.squash = enter * (1 - Math.abs(Math.cos(qPhi * 2))) * 0.04
            } else {
                var q3 = (qCyc - 0.72) / 0.28
                var qHop = Math.sin(Math.PI * clamp((q3 - 0.28) / 0.44, 0, 1))
                res.shiftX = enter * Math.sin(q3 * Math.PI * 2) * 5
                res.liftY = enter * (4 + qHop * 18)
                res.tilt = enter * Math.sin(q3 * Math.PI * 2) * 0.06
                res.squash = enter * (qHop > 0.05 ? -qHop * 0.05 : 0.04)
            }
        } else if (isWanhua) {
            // Wanhua '挥毫泼墨' (5.6s per Xuan-paper artwork cycle): focused writing sway -> proud seal-stamp hop!
            var cyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = cyc
            if (cyc >= 0.09 && cyc < 0.76) {
                var wu = (cyc - 0.09) / 0.67
                res.shiftX = enter * Math.sin(wu * Math.PI * 2) * 3
                res.tilt = enter * Math.sin(wu * Math.PI * 2) * 0.032
                res.liftY = enter * (1.5 + Math.abs(Math.sin(wu * Math.PI * 4)) * 2.5)
            } else if (cyc >= 0.76 && cyc < 0.92) {
                var au = (cyc - 0.76) / 0.16
                var ah = Math.abs(Math.sin(au * Math.PI * 2))
                res.liftY = enter * (2 + ah * 10)
                res.tilt = enter * Math.sin(au * Math.PI * 2) * 0.06
                res.squash = enter * (1 - ah) * 0.05
            } else {
                res.liftY = enter * 2
            }
        } else if (isShaolin) {
            // Shaolin '罗汉舞棍' (6.0s 3-act cycle): left-flank windmill -> rhythmic martial sweep -> ground slam!
            var sCyc = (actionTime % 6.0) / 6.0
            res.danceMode = 'practice'
            res.dancePhase = sCyc
            if (sCyc < 0.38) {
                var sc1 = sCyc / 0.38
                var sb1 = Math.sin(sc1 * Math.PI * 6)
                res.shiftX = enter * -5
                res.liftY = enter * Math.abs(sb1) * 6
                res.tilt = enter * (-0.03 + sb1 * 0.025)
                res.squash = enter * (1 - Math.abs(sb1)) * 0.035
            } else if (sCyc < 0.72) {
                var sc2 = (sCyc - 0.38) / 0.34
                var sphi = sc2 * Math.PI * 2
                res.shiftX = enter * Math.sin(sphi) * 11
                res.liftY = enter * Math.abs(Math.sin(sphi * 2)) * 9
                res.tilt = enter * Math.sin(sphi) * 0.065
                res.squash = enter * (1 - Math.abs(Math.sin(sphi * 2))) * 0.04
            } else {
                var sc3 = (sCyc - 0.72) / 0.28
                if (sc3 < 0.28) {
                    res.liftY = enter * Math.sin(Math.PI * sc3 / 0.28) * 14
                    res.tilt = enter * -0.05 * (sc3 / 0.28)
                } else if (sc3 < 0.48) {
                    res.squash = enter * Math.sin(Math.PI * (sc3 - 0.28) / 0.20) * 0.15
                    res.tilt = enter * -0.04
                } else {
                    res.squash = enter * 0.03 * (1 - (sc3 - 0.48) / 0.52)
                }
            }
        } else if (isCangjian) {
            // Cangjian '啸日换剑' (6.4s): 问水轻剑连斩(0..0.38) -> 啸日切剑(0.38..0.54) -> 山居重剑蓄势横劈收势(0.54..1.00)
            var cCyc = (actionTime % 6.4) / 6.4
            res.danceMode = 'practice'
            res.dancePhase = cCyc
            if (cCyc < 0.14) {
                res.shiftX = enter * -7
                res.tilt = enter * -0.065
                res.liftY = enter * Math.sin(Math.PI * (cCyc / 0.14)) * 10
            } else if (cCyc < 0.28) {
                var s12 = (cCyc - 0.14) / 0.14
                res.shiftX = enter * mix(-7, 8, Rig.smooth(0, 1, s12))
                res.tilt = enter * mix(-0.065, 0.075, Rig.smooth(0, 1, s12))
                res.liftY = enter * Math.sin(Math.PI * s12) * 12
            } else if (cCyc < 0.38) {
                res.shiftX = enter * -3
                res.liftY = enter * (3 + Math.sin(((cCyc - 0.28) / 0.10) * Math.PI * 2) * 3)
                res.tilt = enter * -0.025
            } else if (cCyc < 0.54) {
                var cc2 = (cCyc - 0.38) / 0.16
                res.liftY = enter * Math.sin(Math.PI * cc2) * 22
                res.squash = enter * -Math.sin(Math.PI * cc2) * 0.055
            } else if (cCyc < 0.64) {
                var cgU = Rig.smooth(0.54, 0.64, cCyc)
                res.shiftX = enter * -6 * cgU
                res.tilt = enter * -0.065 * cgU
                res.squash = enter * 0.06 * cgU
            } else if (cCyc < 0.78) {
                var yf = (cCyc - 0.64) / 0.14
                res.shiftX = enter * mix(-6, 10, Rig.smooth(0, 1, yf))
                res.tilt = enter * mix(-0.065, 0.08, Rig.smooth(0, 1, yf))
                res.liftY = enter * Math.sin(Math.PI * yf) * 7
            } else if (cCyc < 0.88) {
                var hU = Rig.smooth(0.78, 0.88, cCyc)
                res.shiftX = enter * mix(10, 0, hU)
                res.tilt = enter * mix(0.08, 0, hU)
                res.squash = enter * 0.04 * (1 - hU)
            } else {
                var rU = (cCyc - 0.88) / 0.12
                res.squash = enter * Math.sin(Math.PI * rU) * 0.03
            }
        } else if (isTiance) {
            // Tiance '枪舞傲血' (6.2s): 枪花护身(0..0.36) -> 左右破风连刺(0.36..0.70) -> 挑枪震地立威(0.70..1.00)
            var tCyc = (actionTime % 6.2) / 6.2
            res.danceMode = 'practice'
            res.dancePhase = tCyc
            if (tCyc < 0.36) {
                var tb = Math.sin((tCyc / 0.36) * Math.PI * 6)
                res.shiftX = enter * -5
                res.liftY = enter * Math.abs(tb) * 5
                res.tilt = enter * (-0.03 + tb * 0.025)
                res.squash = enter * (1 - Math.abs(tb)) * 0.035
            } else if (tCyc < 0.52) {
                var lU = ((tCyc - 0.36) / 0.16) * 2
                var lPulse = Math.sin(Math.PI * (lU % 1))
                res.shiftX = enter * -11 * lPulse
                res.tilt = enter * -0.075 * lPulse
                res.liftY = enter * 4 * lPulse
            } else if (tCyc < 0.70) {
                var rT = (tCyc - 0.52) / 0.18
                if (rT < 0.32) {
                    res.liftY = enter * Math.sin(Math.PI * rT / 0.32) * 14
                } else {
                    var rU2 = ((rT - 0.32) / 0.68) * 2
                    var rPulse = Math.sin(Math.PI * (rU2 % 1))
                    res.shiftX = enter * 11 * rPulse
                    res.tilt = enter * 0.075 * rPulse
                    res.liftY = enter * 4 * rPulse
                }
            } else {
                var s3 = (tCyc - 0.70) / 0.30
                if (s3 < 0.32) {
                    res.liftY = enter * Math.sin(Math.PI * s3 / 0.32) * 16
                    res.tilt = enter * -0.04 * (s3 / 0.32)
                } else if (s3 < 0.56) {
                    var st = (s3 - 0.32) / 0.24
                    res.squash = enter * Math.sin(Math.PI * st) * 0.15
                    res.tilt = enter * -0.04 * (1 - st)
                } else {
                    res.squash = enter * 0.03 * (1 - (s3 - 0.56) / 0.44)
                }
            }
        } else if (isChangge) {
            // Changge '平沙落雁' (6.4s): 轻拢慢捻(0..0.38) -> 徽音凌空(0.38..0.72) -> 余音涟漪收弦(0.72..1.00)
            var gCyc = (actionTime % 6.4) / 6.4
            res.danceMode = 'practice'
            res.dancePhase = gCyc
            if (gCyc < 0.38) {
                var g1 = (gCyc / 0.38) * Math.PI * 4
                res.shiftX = enter * Math.sin(g1) * 4.5
                res.tilt = enter * Math.sin(g1) * 0.045
                res.liftY = enter * (2 + Math.abs(Math.sin(g1)) * 4)
            } else if (gCyc < 0.72) {
                var g2 = (gCyc - 0.38) / 0.34
                var lEnv = Math.sin(Math.PI * g2)
                res.liftY = enter * (4 + lEnv * 14 + Math.sin(g2 * Math.PI * 4) * 2.5)
                res.shiftX = enter * Math.sin(g2 * Math.PI * 2) * 6
                res.tilt = enter * Math.sin(g2 * Math.PI * 2) * 0.05
                res.squash = enter * -lEnv * 0.03
            } else {
                var g3 = (gCyc - 0.72) / 0.28
                res.liftY = enter * (1 - Rig.smooth(0, 0.5, g3)) * 5
                res.squash = enter * Math.sin(Math.PI * clamp((g3 - 0.1) / 0.5, 0, 1)) * 0.05
            }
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

function round1(n) { return Math.round(n * 10) / 10 }

function polylineMetrics(pts) {
    var lens = [0], total = 0
    for (var i = 1; i < pts.length; ++i) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
        lens.push(total)
    }
    return { pts: pts, lens: lens, total: total }
}

function samplePolyline(pts, t) {
    var p0 = pts[0]
    if (pts.length <= 1) {
        var x = round1(p0[0]), y = round1(p0[1])
        return { d: 'M' + x + ' ' + y + 'L' + round1(x + 0.2) + ' ' + y, tipX: x, tipY: y, vx: 1, vy: 0 }
    }
    var m = polylineMetrics(pts)
    if (m.total < 0.1) {
        var rx = round1(p0[0]), ry = round1(p0[1])
        return { d: 'M' + rx + ' ' + ry + 'L' + round1(rx + 0.2) + ' ' + ry, tipX: rx, tipY: ry, vx: 1, vy: 0 }
    }
    var u = clamp(t, 0, 1)
    if (u <= 0) {
        var dx0 = pts[1][0] - p0[0], dy0 = pts[1][1] - p0[1], l0 = Math.hypot(dx0, dy0) || 1
        return { d: '', tipX: p0[0], tipY: p0[1], vx: dx0 / l0, vy: dy0 / l0 }
    }
    var targetLen = m.total * u
    var parts = ['M' + round1(p0[0]) + ' ' + round1(p0[1])]
    var tipX = p0[0], tipY = p0[1], vx = 1, vy = 0
    for (var i = 1; i < pts.length; ++i) {
        var a = pts[i - 1], b = pts[i]
        var segLen = m.lens[i] - m.lens[i - 1]
        var dx = b[0] - a[0], dy = b[1] - a[1], n = segLen || 1
        vx = dx / n; vy = dy / n
        if (m.lens[i] <= targetLen + 0.01) {
            parts.push('L' + round1(b[0]) + ' ' + round1(b[1]))
            tipX = b[0]; tipY = b[1]
        } else {
            var frac = segLen > 0 ? clamp((targetLen - m.lens[i - 1]) / segLen, 0, 1) : 1
            tipX = a[0] + dx * frac
            tipY = a[1] + dy * frac
            parts.push('L' + round1(tipX) + ' ' + round1(tipY))
            break
        }
    }
    return { d: parts.join(''), tipX: tipX, tipY: tipY, vx: vx, vy: vy }
}

function pointsToPath(pts) {
    if (!pts || pts.length < 2) return ''
    var parts = ['M' + round1(pts[0][0]) + ' ' + round1(pts[0][1])]
    for (var i = 1; i < pts.length; ++i) parts.push('L' + round1(pts[i][0]) + ' ' + round1(pts[i][1]))
    return parts.join('')
}

function pointsToSmoothPath(pts) {
    if (!pts || pts.length < 2) return ''
    if (pts.length === 2) return pointsToPath(pts)
    var parts = ['M' + round1(pts[0][0]) + ' ' + round1(pts[0][1])]
    for (var i = 1; i < pts.length - 1; ++i) {
        var mx = round1((pts[i][0] + pts[i + 1][0]) * 0.5)
        var my = round1((pts[i][1] + pts[i + 1][1]) * 0.5)
        parts.push('Q' + round1(pts[i][0]) + ' ' + round1(pts[i][1]) + ' ' + mx + ' ' + my)
    }
    var last = pts[pts.length - 1]
    parts.push('L' + round1(last[0]) + ' ' + round1(last[1]))
    return parts.join('')
}

function blossomClusterPts(cx, cy, r) {
    var out = []
    for (var k = 0; k <= 5; ++k) {
        var th = -Math.PI / 2 + (k * 2) * (Math.PI * 2 / 5)
        out.push([round1(cx + Math.cos(th) * r), round1(cy + Math.sin(th) * r)])
    }
    return out
}

var wanhuaWorks = [
    {
        seal: '花',
        sealX: 330,
        sealY: 384,
        strokes: [
            { pts: [[200, 349], [294, 347]], width: 4.8, color: '#2e1848' },
            { pts: [[227, 339], [225, 357]], width: 4.6, color: '#2e1848' },
            { pts: [[268, 338], [265, 356]], width: 4.6, color: '#2e1848' },
            { pts: [[229, 361], [216, 372], [203, 383]], width: 4.6, color: '#2e1848' },
            { pts: [[221, 371], [221, 397]], width: 4.8, color: '#2e1848' },
            { pts: [[285, 364], [270, 372], [254, 378]], width: 4.4, color: '#2e1848' },
            { pts: [[252, 361], [251, 386], [256, 394], [283, 394], [290, 385]], width: 4.8, color: '#2e1848' }
        ]
    },
    {
        seal: '梅',
        sealX: 332,
        sealY: 384,
        strokes: [
            { pts: [[164, 392], [204, 381], [246, 367], [288, 352], [314, 346]], width: 4.5, color: '#3a2059' },
            { pts: [[224, 374], [242, 354], [262, 342]], width: 3.2, color: '#3a2059' },
            { pts: [[258, 363], [284, 375], [304, 383]], width: 2.8, color: '#3a2059' },
            { pts: blossomClusterPts(262, 343, 5.2), width: 10.5, color: '#d97cc8' },
            { pts: blossomClusterPts(206, 378, 4.8), width: 9.8, color: '#b97ee8' },
            { pts: blossomClusterPts(298, 380, 4.6), width: 9.5, color: '#e592d6' },
            { pts: [[262, 343]], width: 4.5, color: '#ffd86b' },
            { pts: [[206, 378]], width: 4.2, color: '#ffd86b' },
            { pts: [[298, 380]], width: 4.0, color: '#ffd86b' }
        ]
    },
    {
        seal: '叽',
        sealX: 330,
        sealY: 384,
        strokes: [
            { pts: [[204, 353], [204, 384]], width: 4.8, color: '#2e1848' },
            { pts: [[204, 353], [230, 353], [229, 383]], width: 4.8, color: '#2e1848' },
            { pts: [[205, 382], [230, 382]], width: 4.6, color: '#2e1848' },
            { pts: [[250, 346], [250, 372], [241, 395]], width: 4.8, color: '#2e1848' },
            { pts: [[250, 346], [276, 346], [276, 386], [282, 394], [296, 394], [300, 384]], width: 4.8, color: '#2e1848' }
        ]
    }
]

function computeWorkTimings(work) {
    var totalW = 0, weights = []
    for (var i = 0; i < work.strokes.length; ++i) {
        var len = polylineMetrics(work.strokes[i].pts).total
        var w = Math.max(26, len) + 18
        weights.push(w)
        totalW += w
    }
    var acc = 0, out = []
    for (var j = 0; j < weights.length; ++j) {
        var s = acc / totalW
        acc += weights[j]
        out.push({ start: s, end: acc / totalW })
    }
    return out
}

var wanhuaTimings = wanhuaWorks.map(computeWorkTimings)

function pushTrail(buf, x, y, maxPts) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    var n = buf.length
    if (n === 0 || Math.hypot(x - buf[n - 1][0], y - buf[n - 1][1]) >= 3.2) {
        buf.push([x, y])
        if (buf.length > (maxPts || 16)) buf.shift()
    }
}

function brushTipScene(x, y, pw, ph, angleDeg, sx, sy) {
    var rad = angleDeg * Math.PI / 180
    var lx = -0.34 * pw * sx
    var ly = -0.41 * ph * sy
    return {
        x: x + Math.cos(rad) * lx - Math.sin(rad) * ly,
        y: y + Math.sin(rad) * lx + Math.cos(rad) * ly
    }
}

function brushCenterForTip(tipX, tipY, pw, ph, angleDeg, sx, sy) {
    var rad = angleDeg * Math.PI / 180
    var lx = -0.34 * pw * sx
    var ly = -0.41 * ph * sy
    return {
        x: tipX - (Math.cos(rad) * lx - Math.sin(rad) * ly),
        y: tipY - (Math.sin(rad) * lx + Math.cos(rad) * ly)
    }
}

function stepQixiuProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    var results = []
    var haloY = Math.max(s.top + 84, crownTop - 10)
    state.qixiuHaloStrokes = []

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
            // '蝶光绽放' 4-Act Showcase (zero face intrusion!):
            // 1) 360° dual-sword launch spin -> 2) twin-orbit 360° halo framing silhouette -> 3) wide outer sweep to overhead X-cross + wide open wings bloom -> 4) 360° return!
            docked = false
            directSnap = true
            var p = kin.dancePhase
            var circCy = 204, circRx = 132, circRy = 142
            var orbStartTh = -Math.PI * 0.5 + (isLeft ? 0 : Math.PI)
            var entryX = cx + Math.cos(orbStartTh) * circRx
            var entryY = circCy + Math.sin(orbStartTh) * circRy
            var entryAng = isLeft ? 0 : 180
            var crossX = cx + sign * 22
            var crossAng = isLeft ? -26 : -154
            var wingX = cx + sign * 124
            var wingY = feetY - 216
            var wingAng = isLeft ? -112 : -68

            if (p < 0.15) {
                var u0 = Rig.smooth(0, 0.15, p)
                var arc0 = Math.sin(Math.PI * u0)
                tx = mix(backPose.x, entryX, u0) + sign * arc0 * 44
                ty = mix(backPose.y, entryY, u0) - arc0 * 14
                ta = mix(backPose.angleDeg, entryAng + sign * 360, u0)
                tScale = mix(1, 0.60, u0)
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
                front = u0 > 0.30
            } else if (p < 0.52) {
                var u1 = Rig.smooth(0.15, 0.52, p)
                var th = orbStartTh + u1 * Math.PI * 2
                tx = cx + Math.cos(th) * circRx
                ty = circCy + Math.sin(th) * circRy
                var tvx = -Math.sin(th) * circRx
                var tvy = Math.cos(th) * circRy
                ta = Math.atan2(tvy, tvx) * 180 / Math.PI
                tScale = 0.60 + Math.sin(Math.PI * u1) * 0.04
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
                front = true
            } else if (p < 0.65) {
                // Sweep bottom sword UP around the OUTER right flank (cx + 122) so it stays inside canvas and NEVER crosses over her face!
                var u2 = Rig.smooth(0.52, 0.65, p)
                var flankArc = isLeft ? -Math.sin(Math.PI * u2) * 32 : Math.sin(Math.PI * u2) * 122
                tx = mix(entryX, crossX, u2) + flankArc
                ty = mix(entryY, haloY, u2) - Math.sin(Math.PI * u2) * 16
                ta = isLeft ? mix(0, crossAng, u2) : (u2 < 0.5 ? mix(-180, -90, u2 * 2) : mix(-90, crossAng, (u2 - 0.5) * 2))
                tScale = 0.64 + Math.sin(Math.PI * u2) * 0.05
                tSySign = isLeft ? 1 : -1
                front = true
                if (motion && state.qixiuSigStage < 1 && u2 >= 0.72) {
                    state.qixiuSigStage = 1
                    state.glintAt = time
                    state.spawnButterflyBloom(cx, haloY, time)
                }
            } else if (p < 0.82) {
                var u2b = Rig.smooth(0.65, 0.74, p)
                var pulse = Math.sin(Math.PI * clamp((p - 0.74) / 0.08, 0, 1))
                tx = mix(crossX, wingX, u2b)
                ty = mix(haloY, wingY, u2b) - pulse * 10
                ta = mix(crossAng, wingAng, u2b)
                tScale = 0.64 + pulse * 0.05
                tSySign = isLeft ? -1 : 1
                front = true
                if (motion && state.qixiuSigStage < 2 && p >= 0.70) {
                    state.qixiuSigStage = 2
                    state.glintAt = time
                    state.spawnButterflyBloom(cx - 134, feetY - 242, time)
                    state.spawnButterflyBloom(cx + 134, feetY - 242, time)
                }
            } else {
                var u3 = Rig.smooth(0.82, 1.0, p)
                var arc3 = Math.sin(Math.PI * u3)
                tx = mix(wingX, backPose.x, u3) + sign * arc3 * 16
                ty = mix(wingY, backPose.y, u3) - arc3 * 18
                ta = mix(wingAng, backPose.angleDeg + sign * 360, u3)
                tScale = mix(0.64, 1, u3)
                tSySign = backSy
                front = u3 < 0.30
            }

            if (p >= 0.15 && p < 0.88 && i === 0) {
                var hProgress = p < 0.52 ? Rig.smooth(0.15, 0.52, p) : 1
                var hOp = p < 0.76 ? 1 : 1 - Rig.smooth(0.76, 0.88, p)
                var steps = Math.max(2, Math.round(hProgress * 32))
                var ptsTop = [], ptsBot = []
                for (var hi = 0; hi <= steps; ++hi) {
                    var hTh = -Math.PI * 0.5 + (hi / steps) * hProgress * Math.PI * 2
                    ptsTop.push([cx + Math.cos(hTh) * circRx, circCy + Math.sin(hTh) * circRy])
                    ptsBot.push([cx + Math.cos(hTh + Math.PI) * circRx, circCy + Math.sin(hTh + Math.PI) * circRy])
                }
                var pathA = pointsToSmoothPath(ptsTop), pathB = pointsToSmoothPath(ptsBot)
                if (pathA) state.qixiuHaloStrokes.push({ d: pathA, color: '#f49cb8', width: 7.5, opacity: 0.44 * hOp })
                if (pathB) state.qixiuHaloStrokes.push({ d: pathB, color: '#d79ff7', width: 6.0, opacity: 0.36 * hOp })
            }
        } else if (practicing) {
            // '云裳蝶舞' 6.0s 3-Act Flowing Silk Sword Dance (face 100% clear, nimble 0.56 scale + smooth quadratic silk ribbons):
            // 1) Low waist 3D twin-orbit helix -> 2) Outer flank figure-8 butterfly curves -> 3) Overhead X-cross & sakura lotus bloom!
            docked = false
            var cyc = kin.dancePhase || ((sim.actionTime % 6.0) / 6.0)
            var cycleNum = Math.floor(sim.actionTime / 6.0)
            if (cyc < 0.38) {
                var u1 = cyc / 0.38
                var th = -Math.PI * 0.25 + u1 * Math.PI * 2 + (isLeft ? Math.PI : 0)
                var orx = 136, ory = 32, ocy = feetY - 82
                tx = cx + Math.cos(th) * orx
                ty = ocy + Math.sin(th) * ory
                var tvx1 = -Math.sin(th) * orx
                var tvy1 = Math.cos(th) * ory
                ta = Math.atan2(tvy1, tvx1) * 180 / Math.PI
                var depth = Math.sin(th)
                front = depth > 0
                tScale = 0.56 + depth * 0.06
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
            } else if (cyc < 0.72) {
                var u2 = (cyc - 0.38) / 0.34
                var phi = u2 * Math.PI * 2
                // Vertical figure-8 outside both flanks (vy bias prevents horizontal poking into body)
                tx = cx + sign * (134 + Math.sin(phi) * 16)
                ty = feetY - 166 - Math.sin(phi * 2) * 52
                var vx2 = sign * Math.cos(phi) * 16
                var vy2 = -Math.cos(phi * 2) * 104
                ta = Math.atan2(vy2, vx2) * 180 / Math.PI
                tScale = 0.56 + Math.cos(phi) * 0.03
                front = true
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
            } else {
                var u3 = (cyc - 0.72) / 0.28
                var crossX3 = cx + sign * 22, crossAng3 = isLeft ? -26 : -154
                var wingX3 = cx + sign * 126, wingY3 = feetY - 210, wingAng3 = isLeft ? -112 : -68
                if (u3 < 0.36) {
                    var s3a = Rig.smooth(0, 0.36, u3)
                    tx = mix(wingX3, crossX3, s3a)
                    ty = mix(wingY3, haloY, s3a) - Math.sin(Math.PI * s3a) * 14
                    ta = mix(wingAng3, crossAng3, s3a)
                    tScale = 0.62
                } else if (u3 < 0.70) {
                    var s3b = (u3 - 0.36) / 0.34
                    var hop3 = Math.sin(Math.PI * s3b)
                    tx = crossX3 + sign * hop3 * 8
                    ty = haloY - hop3 * 10
                    ta = crossAng3 - sign * hop3 * 6
                    tScale = 0.64 + hop3 * 0.05
                    if (motion && s3b >= 0.35 && state.qixiuAct3BloomKey !== cycleNum) {
                        state.qixiuAct3BloomKey = cycleNum
                        state.glintAt = time
                        state.spawnButterflyBloom(cx, haloY, time)
                    }
                } else {
                    var s3c = Rig.smooth(0.70, 1.0, u3)
                    tx = mix(crossX3, cx + sign * 108, s3c)
                    ty = mix(haloY, feetY - 110, s3c)
                    ta = mix(crossAng3, isLeft ? -145 : -35, s3c)
                    tScale = mix(0.64, 0.56, s3c)
                }
                tSySign = isLeft ? 1 : -1
                front = true
            }
            if (motion && time - state.trailAt >= 0.065 && i === (Math.floor(time * 14) % 2)) {
                state.trailAt = time
                var radT = ta * Math.PI / 180
                state.spawn({
                    kind: Math.random() < 0.28 ? 'heart' : (Math.random() < 0.65 ? 'star' : 'mote'),
                    x: tx + Math.cos(radT) * (pw * 0.44 * tScale),
                    y: ty + Math.sin(radT) * (pw * 0.44 * tScale),
                    vx: sign * (6 + Math.random() * 10) + (Math.random() - 0.5) * 10,
                    vy: -(12 + Math.random() * 14),
                    size: 2.3 + Math.random() * 0.8,
                    born: time, life: 0.56,
                    color: i === 0 ? '#f8a6be' : (Math.random() < 0.5 ? '#deb8ff' : '#fde49c'),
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
            var k = approach(practicing ? 12 : 10, dt)
            slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
            slot.angle = angleApproach(slot.angle, ta, k)
            slot.scale += (tScale - slot.scale) * k
            slot.scaleYSign = tSySign
            slot.front = front
        } else {
            slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = tScale
            slot.scaleYSign = tSySign; slot.front = front
        }

        if (!docked && motion && (practicing || (action === 'signature' && kin.dancePhase >= 0.08 && kin.dancePhase < 0.88))) {
            var bRad = slot.angle * Math.PI / 180
            var tipBx = slot.x + Math.cos(bRad) * (pw * 0.44 * slot.scale)
            var tipBy = slot.y + Math.sin(bRad) * (pw * 0.44 * slot.scale)
            pushTrail(state.qixiuTrails[i], tipBx, tipBy, 16)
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

function buildQixiuStrokes(state) {
    var out = []
    for (var hi = 0; hi < state.qixiuHaloStrokes.length; ++hi) out.push(state.qixiuHaloStrokes[hi])
    var cols = [['#f58eb2', '#fff0f6'], ['#d49bf5', '#fcf0ff']]
    for (var i = 0; i < 2; ++i) {
        var pts = state.qixiuTrails[i]
        var d = pointsToSmoothPath(pts)
        if (!d) continue
        out.push({ d: d, color: cols[i][0], width: 8.5, opacity: 0.38 })
        out.push({ d: d, color: cols[i][1], width: 3.0, opacity: 0.84 })
    }
    return out
}

function stepWanhuaProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0]
    var backPose = backPoses[0]
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
        slot.scale = 1; slot.scaleXSign = 1
    }

    var docked = true
    var tx = backPose ? backPose.x : 148
    var ty = backPose ? backPose.y : 190
    var ta = backPose ? backPose.angleDeg : -5
    var tScale = 1, tSxSign = 1, front = false, directSnap = false
    state.wanhuaScroll = null
    state.wanhuaStrokes = []
    state.wanhuaWrite.active = false
    state.wanhuaWrite.admiring = false

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx - 4; ty = s.groundY + 18; ta = -64; tScale = 0.92; tSxSign = 1; front = true
    } else if (action === 'signature') {
        // '墨韵生花' 4-Act Masterpiece with persistent painted glowing violet ink ring & outer flower dabs!
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var circCy = 198, circRx = 132, circRy = 148
        var topX = cx, topY = circCy - circRy
        if (p < 0.14) {
            var u0 = Rig.smooth(0, 0.14, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, topX, u0) - a0 * 28
            ty = mix(backPose.y, topY, u0) - a0 * 14
            ta = mix(backPose.angleDeg, -65.5 - 360, u0)
            tScale = mix(1, 0.82, u0); tSxSign = 1; front = u0 > 0.35
        } else if (p < 0.54) {
            var u1 = Rig.smooth(0.14, 0.54, p)
            var th = -Math.PI * 0.5 - u1 * Math.PI * 2
            tx = cx + Math.cos(th) * circRx
            ty = circCy + Math.sin(th) * circRy
            var tvx = Math.sin(th) * circRx
            var tvy = -Math.cos(th) * circRy
            ta = Math.atan2(tvy, tvx) * 180 / Math.PI + 114.5
            tScale = 0.82 + Math.sin(Math.PI * u1) * 0.05
            tSxSign = 1; front = true
            if (motion && time - state.trailAt >= 0.048) {
                state.trailAt = time
                var tipC = brushTipScene(tx, ty, pw, ph, ta, tScale, tScale)
                state.spawn({
                    kind: Math.random() < 0.24 ? 'heart' : (Math.random() < 0.62 ? 'star' : 'mote'),
                    x: tipC.x, y: tipC.y,
                    vx: -Math.sin(th) * 14 + (Math.random() - 0.5) * 10,
                    vy: Math.cos(th) * 10 - 10,
                    size: 2.5 + Math.random() * 0.9, born: time, life: 0.72,
                    color: Math.random() < 0.45 ? '#7c4eb8' : (Math.random() < 0.55 ? '#cda6f5' : '#fde49c'),
                    accent: '#fff9ff'
                })
            }
        } else if (p < 0.80) {
            var u2 = (p - 0.54) / 0.26
            if (u2 < 0.33) {
                var d1 = u2 / 0.33, jab1 = Math.sin(Math.PI * d1), m1 = Rig.smooth(0, 0.5, d1)
                tx = mix(topX, cx - 128, m1); ty = mix(topY, 154, m1) + jab1 * 14
                ta = -14 + jab1 * 14; tScale = 0.82 + jab1 * 0.05; tSxSign = -1; front = true
                if (motion && state.wanhuaStage < 1 && d1 >= 0.45) {
                    state.wanhuaStage = 1; state.glintAt = time
                    var t1 = brushTipScene(tx, ty, pw, ph, ta, -tScale, tScale)
                    state.spawnHeart(t1.x - 10, t1.y, time, 0)
                    state.spawnStar(t1.x + 12, t1.y - 8, time, '#fde49c', 0.04)
                    state.spawnStar(t1.x, t1.y + 8, time, '#b48ae6', 0.08)
                }
            } else if (u2 < 0.66) {
                var d2 = (u2 - 0.33) / 0.33, jab2 = Math.sin(Math.PI * d2), m2 = Rig.smooth(0, 0.5, d2)
                tx = mix(cx - 128, cx + 126, m2); ty = 154 - Math.sin(Math.PI * m2) * 96 + jab2 * 14
                ta = 14 - jab2 * 14; tScale = 0.82 + jab2 * 0.05; tSxSign = 1; front = true
                if (motion && state.wanhuaStage < 2 && d2 >= 0.45) {
                    state.wanhuaStage = 2; state.glintAt = time
                    var t2 = brushTipScene(tx, ty, pw, ph, ta, tScale, tScale)
                    state.spawnHeart(t2.x + 10, t2.y, time, 0)
                    state.spawnStar(t2.x - 12, t2.y - 8, time, '#fde49c', 0.04)
                    state.spawnStar(t2.x, t2.y + 8, time, '#cda6f5', 0.08)
                }
            } else {
                var d3 = (u2 - 0.66) / 0.34, jab3 = Math.sin(Math.PI * d3), m3 = Rig.smooth(0, 0.45, d3)
                tx = mix(cx + 126, cx, m3); ty = mix(154, topY, m3) + jab3 * 12
                ta = mix(14, -65, m3) - jab3 * 6; tScale = 0.82 + jab3 * 0.06; tSxSign = 1; front = true
                if (motion && state.wanhuaStage < 3 && d3 >= 0.40) {
                    state.wanhuaStage = 3; state.glintAt = time
                    state.spawnInkBloom(cx, 52, time)
                }
            }
        } else {
            var u3 = Rig.smooth(0.80, 1.0, p), a3 = Math.sin(Math.PI * u3)
            tx = mix(cx, backPose.x, u3) - a3 * 34
            ty = mix(topY, backPose.y, u3) - a3 * 10
            ta = mix(-65, backPose.angleDeg - 360, u3)
            tScale = mix(0.82, 1, u3); tSxSign = 1; front = u3 < 0.35
        }
        if (p >= 0.14) {
            var arcU = p < 0.54 ? Rig.smooth(0.14, 0.54, p) : 1
            var arcOp = p < 0.80 ? 1 : 1 - Rig.smooth(0.80, 1.0, p)
            var segs = Math.max(2, Math.round(arcU * 32))
            var arcPts = []
            for (var ai = 0; ai <= segs; ++ai) {
                var f = (ai / segs) * arcU
                var ath = -Math.PI * 0.5 - f * Math.PI * 2
                var ax = cx + Math.cos(ath) * circRx
                var ay = circCy + Math.sin(ath) * circRy
                var atan = Math.atan2(-Math.cos(ath) * circRy, Math.sin(ath) * circRx) * 180 / Math.PI + 114.5
                var sc = 0.82 + Math.sin(Math.PI * f) * 0.05
                var tp = brushTipScene(ax, ay, pw, ph, atan, sc, sc)
                arcPts.push([tp.x, tp.y])
            }
            var ringPath = pointsToPath(arcPts)
            if (ringPath) {
                state.wanhuaStrokes.push({ d: ringPath, color: '#6b3fa8', width: 7.5, opacity: 0.55 * arcOp })
                state.wanhuaStrokes.push({ d: ringPath, color: '#e6cffc', width: 3.0, opacity: 0.88 * arcOp })
            }
            if (p >= 0.58) state.wanhuaStrokes.push({ d: 'M130 164L130.2 164', color: '#cf7fd8', width: 11, opacity: 0.72 * arcOp })
            if (p >= 0.67) state.wanhuaStrokes.push({ d: 'M364 164L364.2 164', color: '#b48ae6', width: 11, opacity: 0.72 * arcOp })
            if (p >= 0.76) state.wanhuaStrokes.push({ d: 'M248 56L248.2 56', color: '#ffd86b', width: 12, opacity: 0.78 * arcOp })
        }
    } else if (practicing) {
        // '挥毫泼墨' Real Writing & Plum-Blossom Painting on an Unfurling Xuan-Paper Scroll (5.6s per work: 花 -> 折枝梅 -> 叽)!
        docked = false
        directSnap = true
        front = true
        tScale = 0.72
        tSxSign = 1
        var workDur = 5.6
        var cyc = (sim.actionTime % workDur) / workDur
        var cycleNum = Math.floor(sim.actionTime / workDur)
        var workIdx = cycleNum % wanhuaWorks.length
        var work = wanhuaWorks[workIdx]
        var timings = wanhuaTimings[workIdx]
        var scX = s.centerX, scY = 368, scW = 212, scH = 78
        var scOpen = cyc < 0.09 ? Rig.smooth(0, 0.09, cyc)
            : cyc < 0.92 ? 1
            : 1 - Rig.smooth(0.92, 1.0, cyc) * 0.78
        var scOp = cyc < 0.05 ? cyc / 0.05
            : cyc < 0.92 ? 1
            : 1 - Rig.smooth(0.92, 1.0, cyc)
        var sealVis = cyc >= 0.78
        var sealBounce = sealVis ? 1 + Math.sin(Math.PI * clamp((cyc - 0.78) / 0.10, 0, 1)) * 0.30 : 1

        state.wanhuaScroll = {
            visible: true,
            x: scX,
            y: scY,
            width: scW,
            height: scH,
            openProgress: scOpen,
            opacity: clamp(scOp, 0, 1),
            sealVisible: sealVis,
            sealX: work.sealX,
            sealY: work.sealY,
            sealText: work.seal,
            sealScale: sealBounce
        }

        var tipPos = { x: work.strokes[0].pts[0][0], y: work.strokes[0].pts[0][1] }
        var brushTilt = -115
        var writingPhase = false

        if (cyc < 0.09) {
            var uOpen = Rig.smooth(0, 0.09, cyc)
            var firstPt = work.strokes[0].pts[0]
            tipPos.x = mix(332, firstPt[0], uOpen)
            tipPos.y = mix(320, firstPt[1] - 10 * (1 - uOpen), uOpen)
            brushTilt = mix(-94, -115, uOpen)
        } else if (cyc < 0.76) {
            writingPhase = true
            var wU = (cyc - 0.09) / 0.67
            for (var si = 0; si < work.strokes.length; ++si) {
                var stSpec = work.strokes[si]
                var win = timings[si]
                if (wU >= win.end) {
                    var fullRes = samplePolyline(stSpec.pts, 1)
                    if (fullRes.d) state.wanhuaStrokes.push({ d: fullRes.d, color: stSpec.color, width: stSpec.width, opacity: clamp(scOp, 0, 1) })
                } else if (wU >= win.start) {
                    var loc = (wU - win.start) / (win.end - win.start)
                    if (loc <= 0.80) {
                        var strokeFrac = loc / 0.80
                        var curRes = samplePolyline(stSpec.pts, strokeFrac)
                        if (curRes.d) state.wanhuaStrokes.push({ d: curRes.d, color: stSpec.color, width: stSpec.width, opacity: clamp(scOp, 0, 1) })
                        tipPos.x = curRes.tipX
                        tipPos.y = curRes.tipY
                        brushTilt = -115 + clamp(curRes.vx * 6, -6, 6)
                        if (motion && time - state.trailAt >= 0.065) {
                            state.trailAt = time
                            state.spawn({
                                kind: Math.random() < 0.38 ? 'star' : 'mote',
                                x: tipPos.x, y: tipPos.y - 2,
                                vx: (Math.random() - 0.5) * 14,
                                vy: -(12 + Math.random() * 14),
                                size: 2.0 + Math.random() * 0.7, born: time, life: 0.45,
                                color: stSpec.color === '#2e1848' || stSpec.color === '#3a2059' ? '#a477e0' : stSpec.color,
                                accent: '#fff9ff'
                            })
                        }
                    } else {
                        var doneRes = samplePolyline(stSpec.pts, 1)
                        if (doneRes.d) state.wanhuaStrokes.push({ d: doneRes.d, color: stSpec.color, width: stSpec.width, opacity: clamp(scOp, 0, 1) })
                        var hopU = (loc - 0.80) / 0.20
                        var nextSpec = si + 1 < work.strokes.length ? work.strokes[si + 1] : null
                        var nextPt = nextSpec ? nextSpec.pts[0] : [work.sealX, work.sealY]
                        var hopLift = Math.sin(Math.PI * hopU) * 14
                        tipPos.x = mix(doneRes.tipX, nextPt[0], Rig.smooth(0, 1, hopU))
                        tipPos.y = mix(doneRes.tipY, nextPt[1], Rig.smooth(0, 1, hopU)) - hopLift
                        brushTilt = -115 + hopLift * 0.45
                    }
                }
            }
        } else {
            for (var si2 = 0; si2 < work.strokes.length; ++si2) {
                var stSpec2 = work.strokes[si2]
                var finRes = samplePolyline(stSpec2.pts, 1)
                if (finRes.d) state.wanhuaStrokes.push({ d: finRes.d, color: stSpec2.color, width: stSpec2.width, opacity: clamp(scOp, 0, 1) })
            }
            var sealKey = cycleNum
            if (motion && cyc >= 0.78 && state.wanhuaSealKey !== sealKey) {
                state.wanhuaSealKey = sealKey
                state.glintAt = time
                state.spawnStar(work.sealX - 10, work.sealY - 12, time, '#ffd86b', 0)
                state.spawnStar(work.sealX + 12, work.sealY - 8, time, '#e396d8', 0.06)
                state.spawnHeart(work.sealX, work.sealY - 14, time, 0.04)
            }
            var hoverU = clamp((cyc - 0.76) / 0.16, 0, 1)
            tipPos.x = 344 + Math.sin(hoverU * Math.PI * 2) * 4
            tipPos.y = 330 - Math.sin(Math.PI * hoverU) * 12
            brushTilt = -96
            state.wanhuaWrite.admiring = cyc >= 0.76 && cyc < 0.94
        }

        var cPos = brushCenterForTip(tipPos.x, tipPos.y, pw, ph, brushTilt, tScale, tScale)
        tx = cPos.x
        ty = cPos.y
        ta = brushTilt
        state.wanhuaWrite.active = true
        state.wanhuaWrite.x = tipPos.x
        state.wanhuaWrite.y = tipPos.y
        state.wanhuaWrite.handleX = tx + 10
        state.wanhuaWrite.handleY = ty - 12
        state.wanhuaWrite.cycU = cyc
        if (!writingPhase && motion && time - state.trailAt >= 0.25) state.trailAt = time
    } else if (action === 'rest') {
        docked = false
        tx = cx - 4; ty = 356 + (motion ? Math.sin(time * 1.6) * 3.5 : 0)
        ta = -64 + (motion ? Math.sin(time * 1.1) * 3.5 : 0); tScale = 0.90; tSxSign = 1; front = true
        if (motion && time - state.trailAt >= 0.48) {
            state.trailAt = time
            var tipR0 = brushTipScene(slot.x, slot.y, pw, ph, slot.angle, slot.scale, slot.scale)
            state.spawn({
                kind: 'mote', x: tipR0.x, y: tipR0.y,
                vx: (Math.random() - 0.5) * 8, vy: -14,
                size: 2.1, born: time, life: 0.72, color: '#cda6f5', accent: '#fff9ff'
            })
        }
    } else if (action === 'finish') {
        docked = false
        directSnap = true
        var fp = clamp(sim.actionTime / 0.9, 0, 1)
        var arcF = Math.sin(Math.PI * fp)
        tx = backPose.x - arcF * 30
        ty = backPose.y - arcF * 24
        ta = backPose.angleDeg - (1 - Rig.smooth(0, 1, fp)) * 28
        tScale = 1; tSxSign = 1; front = false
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
        slot.scaleXSign = 1
        slot.front = false
    } else if (motion && !directSnap) {
        var k = approach(practicing ? 11 : 10, dt)
        slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
        slot.angle = angleApproach(slot.angle, ta, k)
        slot.scale += (tScale - slot.scale) * k
        slot.scaleXSign = tSxSign
        slot.front = front
    } else {
        slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = tScale
        slot.scaleXSign = tSxSign; slot.front = front
    }

    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    var sxOut = slot.scale * (slot.scaleXSign || 1)
    return [{
        visible: true, part: kit.propPart,
        x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: sxOut, scaleY: slot.scale,
        front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepShaolinProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart]
    var pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0]
    var backPose = backPoses[0]
    if (!slot.init && backPose) {
        slot.init = true
        slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
        slot.scale = 1
    }

    var docked = true
    var tx = backPose ? backPose.x : 186
    var ty = backPose ? backPose.y : 272
    var ta = backPose ? backPose.angleDeg : 68
    var tScale = 1, front = false, directSnap = false
    state.shaolinStrokes = []

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx - 4; ty = s.groundY + 14; ta = 0; tScale = 0.88; front = true
    } else if (action === 'signature') {
        // '金钟佛光' 4-Act Showcase:
        // 1) 360° draw spin -> 2) Overhead helicopter spin + wide Golden Bell dome enclosing silhouette -> 3) Left-flank ground slam + golden shockwaves -> 4) 360° return!
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var haloY = Math.max(s.top + 78, crownTop - 20)
        var slamX = cx - 118, slamY = s.groundY - pw * 0.5 * 0.80
        if (p < 0.16) {
            var u0 = Rig.smooth(0, 0.16, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, cx, u0) - a0 * 28
            ty = mix(backPose.y, haloY, u0) - a0 * 14
            ta = mix(backPose.angleDeg, 0 + 360, u0)
            tScale = mix(1, 0.74, u0); front = u0 > 0.28
        } else if (p < 0.52) {
            var u1 = (p - 0.16) / 0.36
            tx = cx; ty = haloY
            ta = u1 * 900
            tScale = 0.76; front = true
            if (motion && time - state.trailAt >= 0.055) {
                state.trailAt = time
                var hRad = ta * Math.PI / 180
                for (var hs = -1; hs <= 1; hs += 2) {
                    state.spawn({
                        kind: Math.random() < 0.45 ? 'star' : 'mote',
                        x: tx + Math.cos(hRad) * hs * (pw * 0.46 * tScale),
                        y: ty + Math.sin(hRad) * hs * (pw * 0.46 * tScale),
                        vx: Math.cos(hRad) * hs * 16, vy: -14 + Math.random() * 10,
                        size: 2.3, born: time, life: 0.44,
                        color: Math.random() < 0.5 ? '#ffd86b' : '#fff4cf', accent: '#ffffff'
                    })
                }
            }
        } else if (p < 0.82) {
            // Sweep down-left along outer flank so staff NEVER crosses face
            var u2 = Rig.smooth(0.52, 0.62, p)
            var dropImpact = p >= 0.60 ? Math.sin(Math.PI * clamp((p - 0.60) / 0.08, 0, 1)) : 0
            tx = mix(cx, slamX, u2) - Math.sin(Math.PI * u2) * 28
            ty = mix(haloY, slamY, u2) + dropImpact * 5
            ta = mix(180, 90, u2)
            tScale = mix(0.76, 0.80, u2); front = true
            if (motion && state.shaolinSigStage < 1 && p >= 0.60) {
                state.shaolinSigStage = 1
                state.glintAt = time
                state.spawnDust(slamX, s.groundY, time)
                state.spawnZenBloom(slamX, s.groundY - 10, time)
                state.spawnZenBloom(cx, crownTop - 18, time)
            }
        } else {
            var u3 = Rig.smooth(0.82, 1.0, p)
            var a3 = Math.sin(Math.PI * u3)
            tx = mix(slamX, backPose.x, u3) - a3 * 22
            ty = mix(slamY, backPose.y, u3) - a3 * 18
            ta = mix(90, backPose.angleDeg + 360, u3)
            tScale = mix(0.80, 1, u3); front = u3 < 0.28
        }

        // Render wide rounded Golden Bell Dome ('金钟罩') enclosing entire silhouette + Base Lotus Ring / Shockwaves
        if (p >= 0.16 && p < 0.84) {
            var reveal = p < 0.44 ? Rig.smooth(0.16, 0.44, p) : 1
            var fade = p < 0.62 ? 1 : 1 - Rig.smooth(0.62, 0.84, p)
            var expand = p >= 0.60 ? 1 + Rig.smooth(0.60, 0.84, p) * 0.14 : 1
            var topY = Math.max(s.top + 60, haloY + 14)
            var botY = s.groundY - 2
            var maxHalfW = 128 * expand
            var archPts = []
            var samples = 28
            for (var bi = 0; bi <= samples; ++bi) {
                var frac = bi / samples
                var sxn = (frac - 0.5) * 2
                var ax = Math.abs(sxn)
                var domeProfile = 1 - Math.sqrt(Math.max(0, 1 - ax * ax))
                var bx = cx + sxn * maxHalfW * (0.94 + 0.06 * domeProfile) * Math.min(1, reveal * 1.15)
                var by = topY + (botY - topY) * domeProfile * reveal
                archPts.push([bx, by])
            }
            var domeD = pointsToSmoothPath(archPts)
            if (domeD) {
                state.shaolinStrokes.push({ d: domeD, color: '#f5b841', width: 8.0, opacity: 0.42 * fade })
                state.shaolinStrokes.push({ d: domeD, color: '#fff4cf', width: 2.8, opacity: 0.84 * fade })
            }
            if (p >= 0.36) {
                var baseFade = p < 0.62 ? Rig.smooth(0.36, 0.48, p) : fade
                var waveR = 114 * expand
                var basePts = []
                for (var ri = 0; ri <= 24; ++ri) {
                    var rth = (ri / 24) * Math.PI * 2
                    basePts.push([cx + Math.cos(rth) * waveR, s.groundY - 2 + Math.sin(rth) * 24 * expand])
                }
                var baseD = pointsToSmoothPath(basePts)
                if (baseD) state.shaolinStrokes.push({ d: baseD, color: '#ffd86b', width: 5.0, opacity: 0.50 * baseFade })
            }
        }
    } else if (practicing) {
        // '罗汉舞棍' 6.0s 3-Act Martial Routine:
        // 1) Left-flank windmill spin + golden spin-blur rings -> 2) 3D waist wrap-around + golden wind ribbon -> 3) Vertical ground slam + shockwave!
        docked = false
        var cyc = kin.dancePhase || ((sim.actionTime % 6.0) / 6.0)
        var cycleNum = Math.floor(sim.actionTime / 6.0)
        if (cyc < 0.38) {
            state.shaolinTrail = []
            var u1 = cyc / 0.38
            var hubX = cx - 122, hubY = feetY - 122
            tx = hubX; ty = hubY
            ta = u1 * 1080
            tScale = 0.72; front = true
            directSnap = u1 > 0.08
            // Twin golden windmill spin-blur arcs
            for (var ai = 0; ai < 2; ++ai) {
                var rad = ai === 0 ? 58 : 42
                var startA = u1 * Math.PI * 6 + ai * Math.PI
                var arcPts = []
                for (var si = 0; si <= 10; ++si) {
                    var ath = startA + (si / 10) * Math.PI * 1.15
                    arcPts.push([hubX + Math.cos(ath) * rad, hubY + Math.sin(ath) * rad])
                }
                var ad = pointsToSmoothPath(arcPts)
                if (ad) state.shaolinStrokes.push({
                    d: ad,
                    color: ai === 0 ? '#f7be42' : '#fff4cf',
                    width: ai === 0 ? 6.5 : 3.2,
                    opacity: ai === 0 ? 0.50 : 0.78
                })
            }
            if (motion && time - state.trailAt >= 0.065) {
                state.trailAt = time
                var wRad = ta * Math.PI / 180
                state.spawn({
                    kind: Math.random() < 0.4 ? 'star' : 'mote',
                    x: hubX + Math.cos(wRad) * (pw * 0.45 * tScale),
                    y: hubY + Math.sin(wRad) * (pw * 0.45 * tScale),
                    vx: (Math.random() - 0.5) * 20, vy: -(10 + Math.random() * 14),
                    size: 2.2, born: time, life: 0.42, color: '#ffd86b', accent: '#fff4cf'
                })
            }
        } else if (cyc < 0.72) {
            var u2 = (cyc - 0.38) / 0.34
            var th = -Math.PI * 0.5 + u2 * Math.PI * 2
            var orx = 126, ory = 30, ocy = feetY - 88
            tx = cx + Math.cos(th) * orx
            ty = ocy + Math.sin(th) * ory
            var tvx = -Math.sin(th) * orx, tvy = Math.cos(th) * ory
            ta = Math.atan2(tvy, tvx) * 180 / Math.PI
            var depth = Math.sin(th)
            front = depth > 0
            tScale = 0.72 + depth * 0.06
            if (motion) {
                var radS = slot.angle * Math.PI / 180
                var tipSx = slot.x + Math.cos(radS) * (pw * 0.46 * slot.scale)
                var tipSy = slot.y + Math.sin(radS) * (pw * 0.46 * slot.scale)
                pushTrail(state.shaolinTrail, tipSx, tipSy, 16)
            }
            var windD = pointsToSmoothPath(state.shaolinTrail)
            if (windD) {
                state.shaolinStrokes.push({ d: windD, color: '#f5b841', width: 9.0, opacity: 0.42 })
                state.shaolinStrokes.push({ d: windD, color: '#fff5cc', width: 3.2, opacity: 0.86 })
            }
        } else {
            state.shaolinTrail = []
            var u3 = (cyc - 0.72) / 0.28
            var pX = cx - 118, pGroundY = s.groundY - pw * 0.5 * 0.80
            if (u3 < 0.28) {
                var s3a = Rig.smooth(0, 0.28, u3)
                tx = mix(cx - 122, pX, s3a)
                ty = mix(feetY - 122, feetY - 134, s3a) - Math.sin(Math.PI * s3a) * 18
                ta = mix(72, 90, s3a)
                tScale = mix(0.72, 0.80, s3a)
            } else if (u3 < 0.44) {
                var s3b = Rig.smooth(0.28, 0.44, u3)
                tx = pX
                ty = mix(feetY - 134, pGroundY, s3b)
                ta = 90; tScale = 0.80
            } else if (u3 < 0.84) {
                var imp = u3 < 0.56 ? Math.sin(Math.PI * (u3 - 0.44) / 0.12) * 4 : 0
                tx = pX; ty = pGroundY + imp; ta = 90; tScale = 0.80
            } else {
                var s3c = Rig.smooth(0.84, 1.0, u3)
                tx = mix(pX, cx - 122, s3c)
                ty = mix(pGroundY, feetY - 122, s3c)
                ta = mix(90, 0, s3c)
                tScale = mix(0.80, 0.72, s3c)
            }
            front = true
            if (motion && u3 >= 0.40 && state.shaolinAct3SlamKey !== cycleNum) {
                state.shaolinAct3SlamKey = cycleNum
                state.glintAt = time
                state.spawnDust(pX, s.groundY, time)
                state.spawnZenBloom(pX, s.groundY - 8, time)
            }
            if (u3 >= 0.40 && u3 < 0.90) {
                var swU = (u3 - 0.40) / 0.50
                var swOp = 1 - Rig.smooth(0.45, 1.0, swU)
                var swRx = 26 + swU * 54, swRy = 8 + swU * 14
                var ringPts = []
                for (var wi = 0; wi <= 20; ++wi) {
                    var wth = (wi / 20) * Math.PI * 2
                    ringPts.push([pX + Math.cos(wth) * swRx, s.groundY - 2 + Math.sin(wth) * swRy])
                }
                var wd = pointsToSmoothPath(ringPts)
                if (wd) state.shaolinStrokes.push({ d: wd, color: '#ffd86b', width: 4.8, opacity: 0.65 * swOp })
            }
        }
    } else if (action === 'rest') {
        docked = false
        tx = cx - 2; ty = 354 + (motion ? Math.sin(time * 1.6) * 3.5 : 0)
        ta = motion ? Math.sin(time * 1.1) * 2.5 : 0; tScale = 0.88; front = true
        if (motion && time - state.trailAt >= 0.52) {
            state.trailAt = time
            state.spawn({
                kind: 'mote', x: tx + (Math.random() - 0.5) * 80, y: ty - 6,
                vx: (Math.random() - 0.5) * 6, vy: -14,
                size: 2.1, born: time, life: 0.72, color: '#ffd86b', accent: '#fff4cf'
            })
        }
    } else if (action === 'finish') {
        docked = false
        directSnap = true
        var fp = clamp(sim.actionTime / 0.9, 0, 1)
        var arcF = Math.sin(Math.PI * fp)
        tx = backPose.x - arcF * 28
        ty = backPose.y - arcF * 24
        ta = backPose.angleDeg - (1 - Rig.smooth(0, 1, fp)) * 360
        tScale = 1; front = false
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
        slot.front = false
    } else if (motion && !directSnap) {
        var k = approach(practicing ? 13 : 10, dt)
        slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
        slot.angle = angleApproach(slot.angle, ta, k)
        slot.scale += (tScale - slot.scale) * k
        slot.front = front
    } else {
        slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = tScale
        slot.front = front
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

function crescentArcPts(cx, cy, rx, ry, a0, a1, n) {
    var out = []
    for (var i = 0; i <= n; ++i) {
        var th = a0 + (a1 - a0) * (i / n)
        out.push([cx + Math.cos(th) * rx, cy + Math.sin(th) * ry])
    }
    return out
}

function pushSlashArc(strokes, pts, outerCol, innerCol, outerW, innerW, op) {
    var d = pointsToSmoothPath(pts)
    if (!d || op <= 0.01) return
    strokes.push({ d: d, color: outerCol, width: outerW, opacity: op * 0.50 })
    strokes.push({ d: d, color: innerCol, width: innerW, opacity: op * 0.92 })
}

function stepCangjianProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var parts = kitPropParts(kit)
    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    var results = []
    state.cangjianStrokes = []

    for (var i = 0; i < 2; ++i) {
        var part = parts[Math.min(i, parts.length - 1)]
        var pr = art.rects[part]
        var pw = pr[2] * art.scale, ph = pr[3] * art.scale
        var slot = state.propSlots[i]
        var backPose = backPoses[i] || backPoses[0]
        var backSc = backPose ? backPose.scaleX : 0.72
        var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : (i === 0 ? 1 : -1)
        if (!slot.init && backPose) {
            slot.init = true
            slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
            slot.scale = backSc; slot.scaleYSign = backSy
        }
        var isLight = i === 0
        var sign = isLight ? -1 : 1
        var docked = true
        var tx = backPose ? backPose.x : cx + sign * 42
        var ty = backPose ? backPose.y : 220
        var ta = backPose ? backPose.angleDeg : (isLight ? 52 : 128)
        var tScale = backSc, tSySign = backSy, front = false, directSnap = false

        if (sim.privacy) {
            docked = true
        } else if (action === 'sleep' || sim.sleep > 0.55) {
            docked = false
            if (isLight) { tx = cx - 8; ty = s.groundY + 18; ta = 6; tScale = 0.62; tSySign = 1 }
            else { tx = cx + 2; ty = s.groundY + 13; ta = -2; tScale = 0.66; tSySign = -1 }
            front = true
        } else if (action === 'signature') {
            // '鹤归孤山' 4-Act Heavy Greatsword Leap & Ground Slam:
            // Light sword stays neatly docked on left back while 重剑 leaps high on right, charges in mid-air, and slams vertically into ground!
            if (isLight) {
                docked = true
            } else {
                docked = false
                directSnap = true
                var p = kin.dancePhase
                var slamX = cx + 104, slamY = s.groundY - pw * 0.5 * 0.78
                var drawY = s.groundY - 166
                var apexY0 = Math.max(s.top + 72, (s.groundY - 62) - 192)
                if (p < 0.22) {
                    var u0 = Rig.smooth(0, 0.22, p)
                    var a0 = Math.sin(Math.PI * u0)
                    tx = mix(backPose.x, cx + 116, u0) + a0 * 18
                    ty = mix(backPose.y, drawY, u0) - a0 * 16
                    ta = mix(backPose.angleDeg, -62, u0)
                    tScale = mix(backSc, 0.74, u0)
                    tSySign = -1; front = u0 > 0.58
                } else if (p < 0.48) {
                    var u1 = Rig.smooth(0.22, 0.45, p)
                    var leapArc = Math.sin(Math.PI * clamp((p - 0.22) / 0.26, 0, 1))
                    tx = mix(cx + 116, cx + 122, u1)
                    ty = Math.max(s.top + 72, mix(drawY, feetY - 196, u1))
                    ta = mix(-62, -78, u1)
                    tScale = 0.74 + leapArc * 0.03
                    tSySign = -1; front = true
                    if (motion && p >= 0.28 && time - state.trailAt >= 0.055) {
                        state.trailAt = time
                        var rCh = ta * Math.PI / 180
                        state.spawn({
                            kind: Math.random() < 0.58 ? 'ginkgo' : 'star',
                            x: tx + Math.cos(rCh) * (pw * 0.42 * tScale) + (Math.random() - 0.5) * 14,
                            y: ty + Math.sin(rCh) * (pw * 0.42 * tScale) + (Math.random() - 0.5) * 14,
                            vx: (Math.random() - 0.5) * 28,
                            vy: -(18 + Math.random() * 20),
                            size: 2.7 + Math.random() * 0.6, born: time, life: 0.58,
                            color: Math.random() < 0.55 ? '#ffd84d' : '#f5a623', accent: '#fffdf2'
                        })
                    }
                } else if (p < 0.84) {
                    if (p < 0.57) {
                        var u2 = Rig.smooth(0.48, 0.57, p)
                        tx = mix(cx + 122, slamX, u2) + Math.sin(Math.PI * u2) * 14
                        ty = mix(apexY0, slamY, u2 * u2)
                        ta = mix(-78, 90, u2)
                        tScale = 0.76; tSySign = -1; front = true
                    } else {
                        var impT = (p - 0.57) / 0.27
                        var decay = Math.max(0, 1 - impT / 0.55)
                        var imp = Math.sin((p - 0.57) * 85) * 4 * decay
                        tx = slamX + Math.sin((p - 0.57) * 90) * 2.5 * decay
                        ty = slamY + imp
                        ta = 90; tScale = 0.78; tSySign = -1; front = true
                    }
                    if (motion && state.cangjianSigStage < 1 && p >= 0.56) {
                        state.cangjianSigStage = 1
                        state.glintAt = time
                        state.spawnDust(slamX, s.groundY, time)
                        state.spawnDust(cx, s.groundY, time)
                        state.spawnGinkgoBloom(slamX, s.groundY - 12, time)
                        state.spawnGinkgoBloom(cx, crownTop - 8, time)
                    }
                } else {
                    var u3 = Rig.smooth(0.84, 1.0, p)
                    var a3 = Math.sin(Math.PI * u3)
                    tx = mix(slamX, backPose.x, u3) + a3 * 18
                    ty = mix(slamY, backPose.y, u3) - a3 * 22
                    ta = mix(90, backPose.angleDeg + 360, u3)
                    tScale = mix(0.78, backSc, u3); tSySign = backSy; front = u3 < 0.28
                }

                // Airborne golden charge aura (0.30..0.48)
                if (p >= 0.30 && p < 0.48) {
                    var chU = (p - 0.30) / 0.18
                    var chOp = Math.sin(Math.PI * clamp(chU, 0, 1))
                    var chR = 46 - chU * 14
                    var tipCx = tx + Math.cos(ta * Math.PI / 180) * (pw * 0.25 * tScale)
                    var tipCy = ty + Math.sin(ta * Math.PI / 180) * (pw * 0.25 * tScale)
                    pushSlashArc(state.cangjianStrokes, crescentArcPts(tipCx, tipCy, chR, chR, -0.4 + chU * 2.2, 2.8 + chU * 2.2, 14),
                        '#f5a623', '#fffbe6', 6.5, 2.4, chOp * 0.88)
                }
                // Heavy vertical crescent cleave wave (0.48..0.65) outside right flank
                if (p >= 0.48 && p < 0.65) {
                    var cOp = 1 - Rig.smooth(0.57, 0.65, p)
                    var cPts = crescentArcPts(cx + 80, feetY - 138, 82, 110, -1.05, 0.78, 16)
                    pushSlashArc(state.cangjianStrokes, cPts, '#f5a623', '#fffbe6', 13.0, 4.4, cOp)
                }
                // Twin ground shockwave rings + 3 radial sword-qi cracks on earth (0.56..0.84), staying inside scene
                if (p >= 0.56 && p < 0.84) {
                    var swU = (p - 0.56) / 0.28
                    var swOp = 1 - Rig.smooth(0.32, 1.0, swU)
                    for (var wi = 0; wi < 2; ++wi) {
                        var rxW = Math.min(94, (22 + wi * 18) + swU * 54)
                        var wd = pointsToSmoothPath(crescentArcPts(slamX, s.groundY - 2, rxW, rxW * 0.27, 0, Math.PI * 2, 20))
                        if (wd) state.cangjianStrokes.push({ d: wd, color: wi === 0 ? '#ffd84d' : '#fff5cc', width: wi === 0 ? 5.6 : 2.8, opacity: 0.80 * swOp })
                    }
                    var crReach = clamp(swU * 3.0, 0.15, 1)
                    var cracks = [
                        [[slamX - 8, s.groundY + 1], [slamX - 36 * crReach, s.groundY + 7 * crReach], [slamX - 66 * crReach, s.groundY + 12 * crReach]],
                        [[slamX - 10, s.groundY - 2], [slamX - 48 * crReach, s.groundY - 1 * crReach], [slamX - 82 * crReach, s.groundY + 4 * crReach]],
                        [[slamX + 10, s.groundY - 1], [slamX + 38 * crReach, s.groundY - 5 * crReach], [slamX + 68 * crReach, s.groundY - 8 * crReach]]
                    ]
                    for (var ci = 0; ci < cracks.length; ++ci) {
                        pushSlashArc(state.cangjianStrokes, cracks[ci], '#f5a623', '#fffbe6', 4.6, 2.0, swOp * 0.85)
                    }
                }
            }
        } else if (practicing) {
            // '啸日换剑' 6.4s 3-Act Signature Stance Switch:
            // Act 1 (0.00..0.38 问水诀): 轻剑 left upward slash -> overhead pass -> right cleave -> poise (重剑 on back)
            // Act 2 (0.38..0.54 啸日切剑): 轻剑 docks left, 重剑 draws right high guard + 啸日 golden sun-ring burst!
            // Act 3 (0.54..1.00 山居剑意): 重剑 charge -> sweeping amber cleave wave -> poised hold -> clean re-dock
            var cyc = kin.dancePhase || ((sim.actionTime % 6.4) / 6.4)
            var cycleNum = Math.floor(sim.actionTime / 6.4)
            if (cyc < 0.38) {
                if (!isLight) {
                    docked = true
                } else {
                    docked = false; directSnap = cyc > 0.03
                    if (cyc < 0.14) {
                        var s1 = Rig.smooth(0, 0.14, cyc)
                        tx = cx - 112 - Math.sin(Math.PI * s1) * 10
                        ty = mix(feetY - 108, feetY - 178, s1)
                        ta = mix(148, 240, s1)
                        tScale = 0.68; tSySign = 1; front = true
                        pushSlashArc(state.cangjianStrokes, crescentArcPts(cx - 72, feetY - 144, 76, 86, 2.35, 2.35 + 1.50 * s1, 14),
                            '#ffd84d', '#fffbe6', 8.5, 3.0, 0.92)
                        if (motion && s1 >= 0.58 && state.cangjianSlashKey !== cycleNum * 10 + 1) {
                            state.cangjianSlashKey = cycleNum * 10 + 1
                            state.glintAt = time
                            state.spawnGinkgoBloom(cx - 122, feetY - 164, time)
                        }
                    } else if (cyc < 0.28) {
                        var s2 = Rig.smooth(0.14, 0.28, cyc)
                        var topPassY = Math.max(s.top + 48, crownTop - 28)
                        var baseY2 = mix(feetY - 178, feetY - 116, s2)
                        var archLift = Math.pow(Math.sin(Math.PI * s2), 0.42)
                        tx = cx - Math.cos(Math.PI * s2) * 114
                        ty = mix(baseY2, topPassY, archLift)
                        ta = mix(240, 406, s2)
                        if (s2 >= 0.48) {
                            var sb = (s2 - 0.48) / 0.52
                            pushSlashArc(state.cangjianStrokes, crescentArcPts(cx + 76, feetY - 144, 74, 86, -0.82, -0.82 + 1.55 * sb, 14),
                                '#ffd84d', '#fffbe6', 8.5, 3.0, 0.92)
                        }
                        tScale = 0.68; tSySign = 1; front = true
                        if (motion && s2 >= 0.72 && state.cangjianSlashKey !== cycleNum * 10 + 2) {
                            state.cangjianSlashKey = cycleNum * 10 + 2
                            state.glintAt = time
                            state.spawnGinkgoBloom(cx + 122, feetY - 140, time)
                        }
                    } else {
                        var s3 = (cyc - 0.28) / 0.10
                        tx = mix(cx + 114, cx - 108, Rig.smooth(0, 0.65, s3))
                        ty = mix(feetY - 116, feetY - 144, Rig.smooth(0, 0.65, s3)) - Math.sin(Math.PI * Math.min(1, s3 / 0.65)) * 16
                        ta = mix(46, 236, Rig.smooth(0, 0.65, s3))
                        tScale = 0.68; tSySign = 1; front = true
                        var rProg = clamp(s3, 0, 1)
                        var rRx = 42 + rProg * 86
                        var rd = pointsToSmoothPath(crescentArcPts(cx, s.groundY - 2, rRx, rRx * 0.24, 0, Math.PI * 2, 20))
                        if (rd) state.cangjianStrokes.push({ d: rd, color: '#ffd84d', width: 4.5, opacity: (1 - rProg) * 0.76 })
                    }
                }
            } else if (cyc < 0.54) {
                var u2 = (cyc - 0.38) / 0.16
                if (isLight) {
                    docked = true
                } else {
                    docked = false; directSnap = true
                    var e2 = Rig.smooth(0, 1, u2)
                    tx = mix(backPose.x, cx + 118, e2) + Math.sin(Math.PI * e2) * 22
                    ty = mix(backPose.y, feetY - 190, e2) - Math.sin(Math.PI * e2) * 18
                    ta = mix(backPose.angleDeg, -64, e2)
                    tScale = mix(backSc, 0.72, e2); tSySign = -1; front = e2 > 0.68
                    if (motion && u2 >= 0.42 && state.cangjianSwitchKey !== cycleNum) {
                        state.cangjianSwitchKey = cycleNum
                        state.glintAt = time
                        state.spawnGinkgoBloom(cx + 86, feetY - 168, time)
                    }
                    for (var xi = 0; xi < 2; ++xi) {
                        var xR = (26 + xi * 16) + u2 * 74
                        var xd = pointsToSmoothPath(crescentArcPts(cx, feetY - 134, xR, xR * 0.38, 0, Math.PI * 2, 20))
                        if (xd) state.cangjianStrokes.push({ d: xd, color: xi === 0 ? '#f5a623' : '#fff5cc', width: xi === 0 ? 6.0 : 2.8, opacity: (1 - u2) * 0.85 })
                    }
                }
            } else {
                if (isLight) {
                    docked = true
                } else {
                    docked = false; directSnap = true
                    if (cyc < 0.64) {
                        var cgU = Rig.smooth(0.54, 0.64, cyc)
                        tx = mix(cx + 118, cx + 114, cgU)
                        ty = mix(feetY - 190, feetY - 196, cgU)
                        ta = mix(-64, -78, cgU)
                        tScale = 0.72 + cgU * 0.03; tSySign = -1; front = true
                        var cgR = 36 - cgU * 12
                        pushSlashArc(state.cangjianStrokes, crescentArcPts(tx + 10, ty - 28, cgR, cgR, cgU * 3.0, cgU * 3.0 + 3.2, 12),
                            '#f5a623', '#fffbe6', 5.5, 2.2, Math.sin(Math.PI * cgU) * 0.85)
                    } else if (cyc < 0.78) {
                        var yfU = Rig.smooth(0.64, 0.78, cyc)
                        tx = mix(cx + 114, cx + 116, yfU) + Math.sin(Math.PI * yfU) * 12
                        ty = mix(feetY - 196, feetY - 110, yfU)
                        ta = mix(-78, 48, yfU)
                        tScale = 0.72; tSySign = -1; front = true
                        pushSlashArc(state.cangjianStrokes, crescentArcPts(cx + 80, feetY - 144, 82, 108, -1.05, -1.05 + 1.82 * yfU, 16),
                            '#f5a623', '#fffbe6', 14.0, 4.6, 0.94)
                        pushSlashArc(state.cangjianStrokes, crescentArcPts(cx + 88, feetY - 144, 96, 120, -0.94, -0.94 + 1.60 * yfU, 14),
                            '#ffd84d', '#fffbe6', 6.0, 2.0, 0.62 * yfU)
                        if (motion && yfU >= 0.52 && state.cangjianSlashKey !== cycleNum * 10 + 3) {
                            state.cangjianSlashKey = cycleNum * 10 + 3
                            state.glintAt = time
                            state.spawnDust(cx + 112, s.groundY, time)
                            state.spawnGinkgoBloom(cx + 126, feetY - 122, time)
                        }
                    } else if (cyc < 0.88) {
                        var hU = (cyc - 0.78) / 0.10
                        tx = cx + 116; ty = feetY - 110; ta = 48
                        tScale = 0.72; tSySign = -1; front = true
                        pushSlashArc(state.cangjianStrokes, crescentArcPts(cx + 80, feetY - 144, 82, 108, -1.05, 0.77, 16),
                            '#f5a623', '#fffbe6', 12.0, 3.8, (1 - hU) * 0.72)
                    } else {
                        var retU = Rig.smooth(0.88, 1.0, cyc)
                        tx = mix(cx + 116, backPose.x, retU)
                        ty = mix(feetY - 110, backPose.y, retU) - Math.sin(Math.PI * retU) * 18
                        ta = mix(48, backPose.angleDeg, retU)
                        tScale = mix(0.72, backSc, retU); tSySign = backSy; front = retU < 0.25
                    }
                }
            }
            if (motion && !docked && time - state.trailAt >= 0.068) {
                state.trailAt = time
                var radC = ta * Math.PI / 180
                state.spawn({
                    kind: Math.random() < 0.52 ? 'ginkgo' : 'star',
                    x: tx + Math.cos(radC) * (pw * 0.44 * tScale),
                    y: ty + Math.sin(radC) * (pw * 0.44 * tScale),
                    vx: (Math.random() - 0.5) * 22, vy: -(16 + Math.random() * 18),
                    size: 2.6, born: time, life: 0.54,
                    color: isLight ? '#fff5cc' : '#f5a623', accent: '#fffdf2'
                })
            }
        } else if (action === 'finish') {
            docked = false; directSnap = true
            var fp = clamp(sim.actionTime / 0.9, 0, 1)
            var arcF = Math.sin(Math.PI * fp)
            tx = backPose.x + sign * arcF * 28; ty = backPose.y - arcF * 22
            ta = backPose.angleDeg + sign * (1 - Rig.smooth(0, 1, fp)) * 360
            tScale = backSc; tSySign = backSy; front = false
        }

        if (docked) {
            var dist = Math.hypot(tx - slot.x, ty - slot.y)
            if (motion && dist > 6) {
                var rk = approach(13, dt)
                slot.x += (tx - slot.x) * rk; slot.y += (ty - slot.y) * rk
                slot.angle = angleApproach(slot.angle, ta, rk)
                slot.scale += (backSc - slot.scale) * rk
            } else {
                slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = backSc
            }
            slot.scaleYSign = backSy
            slot.front = false
        } else if (motion && !directSnap) {
            var k = approach(practicing ? 12 : 10, dt)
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
            visible: true, part: part,
            x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: syOut,
            front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
            hitRect: hr
        })
    }
    return results
}

function stepTianceProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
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
    state.tianceStrokes = []

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx; ty = s.groundY + 14; ta = 0; tScale = 0.84; tSySign = 1; front = true
    } else if (action === 'signature') {
        // '龙牙破阵' 4-Act Crimson-Lance Showcase:
        // 1) Draw left -> 2) Three-beat blazing lance thrusts (left -> overhead arc to right -> rising dragon) -> 3) Planted spear ground slam & flame rings -> 4) 360° return!
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var stampX = cx - 128, stampY = s.groundY - pw * 0.5 * 0.84
        var topPassY = Math.max(s.top + 52, crownTop - 28)
        if (p < 0.20) {
            var u0 = Rig.smooth(0, 0.20, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, cx - 108, u0) - a0 * 14
            ty = mix(backPose.y, feetY - 124, u0) - a0 * 12
            ta = mix(backPose.angleDeg, -168, u0)
            tScale = mix(backSc, 0.72, u0)
            tSySign = -1; front = u0 > 0.62
        } else if (p < 0.31) {
            var u1 = (p - 0.20) / 0.11
            var lung1 = Math.sin(Math.PI * clamp(u1 / 0.78, 0, 1))
            tx = cx - 104 - lung1 * 16
            ty = feetY - 124 - lung1 * 4
            ta = 188
            tScale = 0.72; tSySign = -1; front = true
            var spX1 = tx - 70
            var tipX1 = Math.max(12, spX1 - 30 * lung1)
            pushSlashArc(state.tianceStrokes, [[spX1 + 44, ty + 3], [mix(spX1 + 44, tipX1, 0.68), ty + 1], [tipX1, ty]],
                '#e04838', '#fff4cf', 9.0, 3.2, 0.92 * Math.max(0.25, lung1))
            pushSlashArc(state.tianceStrokes, crescentArcPts(Math.max(46, cx - 122), feetY - 128, 18 + 24 * u1, 30 + 20 * u1, 2.1, 4.2, 12),
                '#ff8c38', '#ffe6a3', 5.5, 2.0, (1 - u1) * 0.85)
            if (motion && state.tianceSigStage < 1 && u1 >= 0.32) {
                state.tianceSigStage = 1
                state.glintAt = time
                state.spawnFlameBloom(cx - 142, feetY - 126, time)
            }
        } else if (p < 0.42) {
            var u2 = (p - 0.31) / 0.11
            if (u2 < 0.48) {
                var sw = Rig.smooth(0, 0.48, u2)
                if (sw < 0.30) {
                    var swA = sw / 0.30
                    tx = cx - 114
                    ty = mix(feetY - 124, topPassY, swA)
                    ta = mix(188, 352, swA)
                } else {
                    var swB = (sw - 0.30) / 0.70
                    tx = mix(cx - 114, cx + 104, swB)
                    ty = topPassY - Math.sin(Math.PI * swB) * 6
                    ta = 352
                }
                tSySign = sw < 0.30 ? -1 : 1
            } else {
                var th2 = (u2 - 0.48) / 0.52
                var lung2 = Math.sin(Math.PI * clamp(th2 / 0.82, 0, 1))
                tx = cx + 102 + lung2 * 14
                ty = feetY - 126 - lung2 * 4
                ta = -10
                tSySign = 1
                var spX2 = tx + 70
                var tipX2 = Math.min(448, spX2 + 26 * lung2)
                pushSlashArc(state.tianceStrokes, [[spX2 - 44, ty + 4], [mix(spX2 - 44, tipX2, 0.68), ty - 2], [tipX2, ty - 4]],
                    '#e04838', '#fff4cf', 9.0, 3.2, 0.92 * Math.max(0.25, lung2))
                pushSlashArc(state.tianceStrokes, crescentArcPts(Math.min(414, cx + 120), feetY - 128, 18 + 22 * th2, 28 + 20 * th2, -1.05, 1.05, 12),
                    '#ff8c38', '#ffe6a3', 5.5, 2.0, (1 - th2) * 0.85)
                if (motion && state.tianceSigStage < 2 && th2 >= 0.32) {
                    state.tianceSigStage = 2
                    state.glintAt = time
                    state.spawnFlameBloom(cx + 140, feetY - 128, time)
                }
            }
            tScale = 0.72; front = true
        } else if (p < 0.52) {
            var u3 = Rig.smooth(0.42, 0.52, p)
            var lung3 = Math.sin(Math.PI * clamp(u3 / 0.85, 0, 1))
            tx = cx + 104 + lung3 * 12
            ty = feetY - 126 - lung3 * 28
            ta = mix(-10, -40, u3)
            tScale = 0.72; tSySign = 1; front = true
            pushSlashArc(state.tianceStrokes, crescentArcPts(cx + 82, feetY - 142, 70, 90, -0.95, 0.45, 14),
                '#e04838', '#fff4cf', 8.5, 3.0, (1 - u3 * 0.65) * 0.90)
        } else if (p < 0.84) {
            if (p < 0.62) {
                var u4 = Rig.smooth(0.52, 0.62, p)
                if (u4 < 0.65) {
                    var u4a = u4 / 0.65
                    tx = mix(cx + 104, stampX, u4a)
                    ty = topPassY - Math.sin(Math.PI * u4a) * 6
                    ta = mix(-40, -168, u4a)
                } else {
                    var u4b = (u4 - 0.65) / 0.35
                    tx = stampX
                    ty = mix(topPassY, stampY, u4b)
                    ta = mix(-168, -90, u4b)
                }
                tScale = mix(0.72, 0.84, u4)
                tSySign = -1; front = true
            } else {
                var impT = (p - 0.62) / 0.22
                var decay = Math.max(0, 1 - impT / 0.55)
                var imp = Math.sin((p - 0.62) * 85) * 3.5 * decay
                tx = stampX; ty = stampY + imp; ta = -90; tScale = 0.84; tSySign = -1; front = true
                if (motion && state.tianceSigStage < 3 && p >= 0.62) {
                    state.tianceSigStage = 3
                    state.glintAt = time
                    state.spawnDust(stampX, s.groundY, time)
                    state.spawnDust(cx, s.groundY, time)
                    state.spawnFlameBloom(stampX, stampY - 40, time)
                    state.spawnFlameBloom(cx, crownTop - 8, time)
                }
                var swU = impT
                var swOp = 1 - Rig.smooth(0.32, 1.0, swU)
                for (var wi = 0; wi < 2; ++wi) {
                    var rxW = Math.min(82, (22 + wi * 16) + swU * 46)
                    var wd = pointsToSmoothPath(crescentArcPts(stampX, s.groundY - 2, rxW, rxW * 0.27, 0, Math.PI * 2, 20))
                    if (wd) state.tianceStrokes.push({ d: wd, color: wi === 0 ? '#e04838' : '#ffe6a3', width: wi === 0 ? 5.6 : 2.6, opacity: 0.80 * swOp })
                }
                // Symmetric rising flame plumes along OUTER left & right flanks (never crossing face!)
                var osc = Math.sin(p * Math.PI * 16) * 6
                for (var fs = -1; fs <= 1; fs += 2) {
                    var fPts = [
                        [cx + fs * 124, feetY - 52],
                        [cx + fs * (138 + osc * 0.4), feetY - 104],
                        [cx + fs * (128 - osc * 0.4), feetY - 148],
                        [cx + fs * (138 + osc * 0.3), feetY - 188]
                    ]
                    pushSlashArc(state.tianceStrokes, fPts, '#e04838', '#ffd84d', 6.5, 2.4, swOp * 0.82)
                }
            }
        } else {
            var u5 = Rig.smooth(0.84, 1.0, p)
            var a5 = Math.sin(Math.PI * u5)
            tx = mix(stampX, backPose.x, u5) - a5 * 18
            ty = mix(stampY, backPose.y, u5) - a5 * 16
            ta = mix(-90, backPose.angleDeg - 360, u5)
            tScale = mix(0.80, backSc, u5); tSySign = backSy; front = u5 < 0.25
        }
    } else if (practicing) {
        // '枪舞傲血' 6.2s 3-Act Crimson-Lance Routine:
        // Act 1 (0.00..0.36): Left-flank windmill spear twirl + crimson flame arcs ->
        // Act 2 (0.36..0.70): Left twin thrust -> overhead pass -> right twin thrust ->
        // Act 3 (0.70..1.00): Overhead sweep back to left planted spear stance & ground shockwave!
        docked = false
        var cyc = kin.dancePhase || ((sim.actionTime % 6.2) / 6.2)
        var cycleNum = Math.floor(sim.actionTime / 6.2)
        var topPassY2 = Math.max(s.top + 52, crownTop - 28)
        if (cyc < 0.36) {
            var u1 = cyc / 0.36
            var hubX = cx - 134, hubY = feetY - 134
            tx = hubX; ty = hubY
            ta = u1 * 1080
            tScale = 0.66; tSySign = -1; front = true
            directSnap = u1 > 0.08
            for (var ai = 0; ai < 2; ++ai) {
                var rad = ai === 0 ? 52 : 36
                var startA = u1 * Math.PI * 6 + ai * Math.PI
                var arcPts = []
                for (var si = 0; si <= 10; ++si) {
                    var ath = startA + (si / 10) * Math.PI * 1.15
                    arcPts.push([hubX + Math.cos(ath) * rad, hubY + Math.sin(ath) * rad])
                }
                var ad = pointsToSmoothPath(arcPts)
                if (ad) state.tianceStrokes.push({
                    d: ad,
                    color: ai === 0 ? '#e04838' : '#ffe6a3',
                    width: ai === 0 ? 6.5 : 3.0,
                    opacity: ai === 0 ? 0.56 : 0.84
                })
            }
            if (motion && time - state.trailAt >= 0.068) {
                state.trailAt = time
                var wRad = ta * Math.PI / 180
                state.spawn({
                    kind: Math.random() < 0.45 ? 'star' : 'mote',
                    x: hubX + Math.cos(wRad) * (pw * 0.45 * tScale),
                    y: hubY + Math.sin(wRad) * (pw * 0.45 * tScale),
                    vx: (Math.random() - 0.5) * 20, vy: -(12 + Math.random() * 14),
                    size: 2.3, born: time, life: 0.44,
                    color: Math.random() < 0.5 ? '#e04838' : '#ffd84d', accent: '#fff6d6'
                })
            }
        } else if (cyc < 0.52) {
            directSnap = true
            var lSub = ((cyc - 0.36) / 0.16) * 2
            var lIdx = Math.floor(lSub)
            var lFrac = lSub - lIdx
            var lungL = Math.sin(Math.PI * clamp(lFrac / 0.78, 0, 1))
            tx = cx - 104 - lungL * 16
            ty = feetY - 124 - lIdx * 10
            ta = 186 - lIdx * 8
            tScale = 0.70; tSySign = -1; front = true
            var tipLx = tx - 68
            var endLx = Math.max(12, tipLx - 28 * lungL)
            pushSlashArc(state.tianceStrokes, [[tipLx + 42, ty + 2], [mix(tipLx + 42, endLx, 0.68), ty], [endLx, ty - 2]],
                '#e04838', '#fff4cf', 8.5, 3.0, 0.90 * Math.max(0.25, lungL))
            if (motion && lFrac >= 0.30 && state.tianceThrustKey !== cycleNum * 10 + lIdx) {
                state.tianceThrustKey = cycleNum * 10 + lIdx
                state.glintAt = time
                state.spawnFlameBloom(cx - 140, ty, time)
            }
        } else if (cyc < 0.70) {
            directSnap = true
            var rSub = (cyc - 0.52) / 0.18
            if (rSub < 0.34) {
                var swU = Rig.smooth(0, 0.34, rSub)
                if (swU < 0.32) {
                    var swUa = swU / 0.32
                    tx = cx - 114
                    ty = mix(feetY - 134, topPassY2, swUa)
                    ta = mix(178, 352, swUa)
                } else {
                    var swUb = (swU - 0.32) / 0.68
                    tx = mix(cx - 114, cx + 102, swUb)
                    ty = topPassY2 - Math.sin(Math.PI * swUb) * 6
                    ta = 352
                }
                tSySign = swU < 0.32 ? -1 : 1
            } else {
                var rPair = ((rSub - 0.34) / 0.66) * 2
                var rIdx = Math.floor(rPair)
                var rFrac = rPair - rIdx
                var lungR = Math.sin(Math.PI * clamp(rFrac / 0.80, 0, 1))
                tx = cx + 102 + lungR * 14
                ty = feetY - 126 - rIdx * 10
                ta = -8 - rIdx * 8
                tSySign = 1
                var tipRx = tx + 68
                var endRx = Math.min(448, tipRx + 26 * lungR)
                pushSlashArc(state.tianceStrokes, [[tipRx - 42, ty + 2], [mix(tipRx - 42, endRx, 0.68), ty - 2], [endRx, ty - 4]],
                    '#e04838', '#fff4cf', 8.5, 3.0, 0.90 * Math.max(0.25, lungR))
                if (motion && rFrac >= 0.30 && state.tianceThrustKey !== cycleNum * 10 + 4 + rIdx) {
                    state.tianceThrustKey = cycleNum * 10 + 4 + rIdx
                    state.glintAt = time
                    state.spawnFlameBloom(cx + 138, ty, time)
                }
            }
            tScale = 0.70; front = true
        } else {
            directSnap = true
            var u3 = (cyc - 0.70) / 0.30
            var pX = cx - 128, pGroundY = s.groundY - pw * 0.5 * 0.84
            if (u3 < 0.34) {
                var a3 = Rig.smooth(0, 0.34, u3)
                if (a3 < 0.65) {
                    var a3a = a3 / 0.65
                    tx = mix(cx + 102, pX, a3a)
                    ty = topPassY2 - Math.sin(Math.PI * a3a) * 6
                    ta = mix(-16, -168, a3a)
                } else {
                    var a3b = (a3 - 0.65) / 0.35
                    tx = pX
                    ty = mix(topPassY2, pGroundY, a3b)
                    ta = mix(-168, -90, a3b)
                }
                tScale = mix(0.70, 0.84, a3)
                tSySign = -1
            } else if (u3 < 0.82) {
                var impP = Math.sin(Math.PI * clamp((u3 - 0.34) / 0.14, 0, 1)) * 3.5
                tx = pX; ty = pGroundY + impP; ta = -90; tScale = 0.84; tSySign = -1
                if (motion && state.tianceStampKey !== cycleNum) {
                    state.tianceStampKey = cycleNum
                    state.glintAt = time
                    state.spawnDust(pX, s.groundY, time)
                    state.spawnFlameBloom(pX, pGroundY - 38, time)
                }
                var wU = (u3 - 0.34) / 0.48
                var wOp = 1 - Rig.smooth(0.35, 1.0, wU)
                for (var wi2 = 0; wi2 < 2; ++wi2) {
                    var rx2 = Math.min(82, (20 + wi2 * 16) + wU * 44)
                    var wd2 = pointsToSmoothPath(crescentArcPts(pX, s.groundY - 2, rx2, rx2 * 0.27, 0, Math.PI * 2, 20))
                    if (wd2) state.tianceStrokes.push({ d: wd2, color: wi2 === 0 ? '#e04838' : '#ffe6a3', width: wi2 === 0 ? 5.0 : 2.4, opacity: 0.76 * wOp })
                }
            } else {
                var retU = Rig.smooth(0.82, 1.0, u3)
                tx = mix(pX, cx - 134, retU)
                ty = mix(pGroundY, feetY - 134, retU)
                ta = mix(-90, 0, retU)
                tScale = mix(0.84, 0.66, retU); tSySign = -1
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
        var fp = clamp(sim.actionTime / 0.9, 0, 1)
        var arcF = Math.sin(Math.PI * fp)
        tx = backPose.x - arcF * 28
        ty = backPose.y - arcF * 22
        ta = backPose.angleDeg - (1 - Rig.smooth(0, 1, fp)) * 360
        tScale = backSc; tSySign = backSy; front = false
    }

    if (docked) {
        var dist = Math.hypot(tx - slot.x, ty - slot.y)
        if (motion && dist > 6) {
            var rk = approach(12, dt)
            slot.x += (tx - slot.x) * rk; slot.y += (ty - slot.y) * rk
            slot.angle = angleApproach(slot.angle, ta, rk)
            slot.scale += (backSc - slot.scale) * rk
        } else {
            slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = backSc
        }
        slot.scaleYSign = backSy
        slot.front = false
    } else if (motion && !directSnap) {
        var k = approach(practicing ? 13 : 10, dt)
        slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
        slot.angle = angleApproach(slot.angle, ta, k)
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
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepChanggeProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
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
    state.changgeStrokes = []

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false
        tx = cx - 2; ty = s.groundY + 12; ta = 0; tScale = 0.88; tSySign = 1; front = true
    } else if (action === 'signature') {
        // '高山流水' 4-Act Guqin Melody Showcase:
        // 1) Draw guqin to belly cradle -> 2) Serene levitation playing with outer jade-gold sound waves & note bursts -> 3) Finale chord expanding '音域' resonance rings -> 4) Graceful return!
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var playX = cx - 2, playY = feetY - 82
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, playX, u0) - a0 * 22
            ty = mix(backPose.y, playY, u0) + a0 * 14
            ta = mix(backPose.angleDeg, -14, u0)
            tScale = mix(backSc, 0.94, u0)
            tSySign = 1; front = u0 > 0.42
        } else if (p < 0.56) {
            var u1 = (p - 0.18) / 0.38
            tx = playX
            ty = playY + Math.sin(u1 * Math.PI * 6) * 2.5
            ta = -14 + Math.sin(u1 * Math.PI * 4) * 3.5
            tScale = 0.94 + Math.abs(Math.sin(u1 * Math.PI * 3)) * 0.04
            tSySign = 1; front = true
            var beatStage = p >= 0.48 ? 3 : p >= 0.36 ? 2 : p >= 0.22 ? 1 : 0
            if (motion && state.changgeSigStage < beatStage) {
                state.changgeSigStage = beatStage
                state.glintAt = time
                state.spawnNoteBloom(cx + (beatStage % 2 === 1 ? -76 : 76), feetY - 120, time)
            }
            // Symmetric outer jade-gold sound wave ribbons flanking LEFT & RIGHT wings (never crossing face!)
            var wOp = Math.sin(Math.PI * clamp(u1 / 0.95, 0, 1))
            var phaseW = p * Math.PI * 14
            for (var ws = -1; ws <= 1; ws += 2) {
                var wavePts = []
                for (var wi = 0; wi <= 8; ++wi) {
                    var wf = wi / 8
                    wavePts.push([
                        cx + ws * (114 + wf * 24 + Math.sin(phaseW + wf * 5) * 10),
                        feetY - 66 - wf * 136
                    ])
                }
                pushSlashArc(state.changgeStrokes, wavePts, '#39a38c', '#d8fff4', 6.5, 2.5, 0.86 * wOp)
            }
            var rRx = 62 + u1 * 48
            var rD = pointsToSmoothPath(crescentArcPts(cx, s.groundY - 2, rRx, rRx * 0.25, 0, Math.PI * 2, 20))
            if (rD) state.changgeStrokes.push({ d: rD, color: '#7ee0c8', width: 4.5, opacity: 0.65 * wOp })
        } else if (p < 0.84) {
            var u2 = (p - 0.56) / 0.28
            var liftKick = Math.sin(Math.PI * clamp(u2 / 0.45, 0, 1)) * 5
            tx = playX
            ty = playY - liftKick
            ta = -14 - liftKick * 0.8
            tScale = 0.96 + (liftKick > 0 ? 0.04 : 0)
            tSySign = 1; front = true
            if (motion && state.changgeSigStage < 4 && p >= 0.58) {
                state.changgeSigStage = 4
                state.glintAt = time
                state.spawnNoteBloom(cx - 88, feetY - 134, time)
                state.spawnNoteBloom(cx + 88, feetY - 134, time)
                state.spawnNoteBloom(cx, crownTop - 14, time)
            }
            var fOp = 1 - Rig.smooth(0.32, 1.0, u2)
            for (var fi = 0; fi < 2; ++fi) {
                var rxF = 44 + fi * 22 + u2 * 70
                var fd = pointsToSmoothPath(crescentArcPts(cx, s.groundY - 2, rxF, rxF * 0.26, 0, Math.PI * 2, 20))
                if (fd) state.changgeStrokes.push({ d: fd, color: fi === 0 ? '#39a38c' : '#ffd978', width: fi === 0 ? 5.8 : 2.8, opacity: 0.84 * fOp })
            }
            for (var fs = -1; fs <= 1; fs += 2) {
                var aPts = crescentArcPts(cx + fs * 76, feetY - 136, 56 + u2 * 20, 88 + u2 * 16, fs < 0 ? 2.1 : -1.05, fs < 0 ? 4.2 : 1.05, 14)
                pushSlashArc(state.changgeStrokes, aPts, '#39a38c', '#fff7d6', 7.0, 2.6, 0.86 * fOp)
            }
        } else {
            var u3 = Rig.smooth(0.84, 1.0, p)
            var a3 = Math.sin(Math.PI * u3)
            tx = mix(playX, backPose.x, u3) - a3 * 22
            ty = mix(playY, backPose.y, u3) + a3 * 12
            ta = mix(-14, backPose.angleDeg, u3)
            tScale = mix(0.94, backSc, u3); tSySign = backSy; front = u3 < 0.26
        }
    } else if (practicing) {
        // '平沙落雁' 6.4s 3-Act Serene Guqin Loop (belly-cradled faithful to changge_ref):
        // Act 1 (0.00..0.38): Gentle plucking + rising outer sound ribbons & notes ->
        // Act 2 (0.38..0.72): Levitation '音域' resonance rings & symmetric outer chord arcs ->
        // Act 3 (0.72..1.00): Soft echoing ripples settling smoothly into next phrase!
        docked = false
        directSnap = kin.dancePhase > 0.04
        var cyc = kin.dancePhase || ((sim.actionTime % 6.4) / 6.4)
        var cycleNum = Math.floor(sim.actionTime / 6.4)
        var beat = Math.sin(time * 3.8)
        tx = cx - 2 + Math.sin(time * 1.9) * 2
        ty = feetY - 82 + beat * 2.5
        ta = -14 + Math.sin(time * 2.4) * 3.5
        tScale = 0.94 + Math.abs(beat) * 0.03
        tSySign = 1; front = true
        if (cyc < 0.38) {
            var g1 = cyc / 0.38
            var ph1 = g1 * Math.PI * 6
            for (var s1 = -1; s1 <= 1; s1 += 2) {
                var rPts = []
                for (var i1 = 0; i1 <= 8; ++i1) {
                    var f1 = i1 / 8
                    rPts.push([cx + s1 * (112 + f1 * 18 + Math.sin(ph1 + f1 * 4) * 8), feetY - 68 - f1 * 122])
                }
                pushSlashArc(state.changgeStrokes, rPts, '#39a38c', '#d8fff4', 5.5, 2.2, 0.78 * Math.sin(Math.PI * clamp(g1, 0.05, 0.95)))
            }
            if (motion && time - state.trailAt >= 0.22) {
                state.trailAt = time
                var side1 = Math.random() < 0.5 ? -1 : 1
                state.spawn({
                    kind: Math.random() < 0.72 ? 'note' : 'star',
                    x: cx + side1 * (76 + Math.random() * 28),
                    y: feetY - 102 - Math.random() * 24,
                    vx: side1 * (10 + Math.random() * 12),
                    vy: -(24 + Math.random() * 16),
                    size: 2.6 + Math.random() * 0.5, born: time, life: 0.78,
                    color: Math.random() < 0.55 ? '#39a38c' : '#ffd978', accent: '#f0fffb'
                })
            }
        } else if (cyc < 0.72) {
            var g2 = (cyc - 0.38) / 0.34
            var op2 = Math.sin(Math.PI * g2)
            for (var ri = 0; ri < 2; ++ri) {
                var rx2 = 54 + ri * 26 + g2 * 44
                var rd2 = pointsToSmoothPath(crescentArcPts(cx, s.groundY - 2, rx2, rx2 * 0.25, 0, Math.PI * 2, 20))
                if (rd2) state.changgeStrokes.push({ d: rd2, color: ri === 0 ? '#39a38c' : '#d8fff4', width: ri === 0 ? 5.2 : 2.4, opacity: 0.80 * op2 })
            }
            for (var s2 = -1; s2 <= 1; s2 += 2) {
                var aPts2 = crescentArcPts(cx + s2 * 76, feetY - 134, 54 + Math.sin(g2 * Math.PI * 2) * 8, 86, s2 < 0 ? 2.15 : -1.0, s2 < 0 ? 4.15 : 1.0, 12)
                pushSlashArc(state.changgeStrokes, aPts2, '#7ee0c8', '#fff7d6', 6.0, 2.2, 0.74 * op2)
            }
            var chordSlot = cycleNum * 10 + (g2 >= 0.5 ? 2 : 1)
            if (motion && state.changgeChordKey !== chordSlot) {
                state.changgeChordKey = chordSlot
                state.glintAt = time
                state.spawnNoteBloom(cx + (g2 >= 0.5 ? 80 : -80), feetY - 128, time)
            }
        } else {
            var g3 = (cyc - 0.72) / 0.28
            var op3 = 1 - Rig.smooth(0.25, 1.0, g3)
            for (var ei = 0; ei < 2; ++ei) {
                var rx3 = 46 + ((g3 + ei * 0.35) % 1) * 84
                var ed3 = pointsToSmoothPath(crescentArcPts(cx, s.groundY - 2, rx3, rx3 * 0.24, 0, Math.PI * 2, 20))
                if (ed3) state.changgeStrokes.push({ d: ed3, color: ei === 0 ? '#7ee0c8' : '#ffd978', width: 4.4, opacity: 0.74 * op3 })
            }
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
        var fp = clamp(sim.actionTime / 0.9, 0, 1)
        var arcF = Math.sin(Math.PI * fp)
        tx = backPose.x - arcF * 24
        ty = backPose.y - arcF * 18
        ta = backPose.angleDeg - (1 - Rig.smooth(0, 1, fp)) * 360
        tScale = backSc; tSySign = backSy; front = false
    }

    if (docked) {
        var dist = Math.hypot(tx - slot.x, ty - slot.y)
        if (motion && dist > 6) {
            var rk = approach(12, dt)
            slot.x += (tx - slot.x) * rk; slot.y += (ty - slot.y) * rk
            slot.angle = angleApproach(slot.angle, ta, rk)
            slot.scale += (backSc - slot.scale) * rk
        } else {
            slot.x = tx; slot.y = ty; slot.angle = ta; slot.scale = backSc
        }
        slot.scaleYSign = backSy
        slot.front = false
    } else if (motion && !directSnap) {
        var k = approach(practicing ? 12 : 10, dt)
        slot.x += (tx - slot.x) * k; slot.y += (ty - slot.y) * k
        slot.angle = angleApproach(slot.angle, ta, k)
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
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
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
    if (motion && action === 'signature' && !state.signatureDustDone && sim.actionTime >= durations.signature * (kit && kit.id === 'qixiu-chaidie' ? 0.82 : kit && kit.id === 'wanhua-hanmo' ? 0.80 : kit && kit.id === 'shaolin-chanzhang' ? 0.60 : kit && kit.id === 'cangjian-shuangjian' ? 0.57 : kit && kit.id === 'tiance-changqiang' ? 0.62 : kit && kit.id === 'changge-guqin' ? 0.68 : 0.89)) {
        state.signatureDustDone = true
        state.spawnDust(cx, s.groundY, time)
    }

    var practicing = action === 'practice' && !sim.privacy
    var riding = action === 'signature' && kin.sigRide > 0.35

    if (motion && (practicing || riding) && Math.random() < dt * (practicing ? 4.2 : 7.5)) {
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
        : (action === 'signature' && sim.actionTime < (kit && (kit.id === 'qixiu-chaidie' || kit.id === 'wanhua-hanmo' || kit.id === 'shaolin-chanzhang' || kit.id === 'cangjian-shuangjian' || kit.id === 'tiance-changqiang' || kit.id === 'changge-guqin') ? 1.90 : 1.35)) ? 0.72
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
        taiji: !!(kit && (kit.id === 'chunyang-xianling' || kit.id === 'qixiu-chaidie' || kit.id === 'wanhua-hanmo' || kit.id === 'shaolin-chanzhang' || kit.id === 'cangjian-shuangjian' || kit.id === 'tiance-changqiang' || kit.id === 'changge-guqin'))
    }

    if (motion && time >= state.nextGlint && action !== 'sleep') {
        state.glintAt = time
        state.nextGlint = time + 4.0 + Math.random() * 3.0
    }

    var props = []
    var parts = kitPropParts(kit)
    if (parts.length && art.rects[parts[0]]) {
        var backPoses = backMountedProps(pose, art, 0)
        if (kit.id === 'qixiu-chaidie')
            props = stepQixiuProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
        else
            state.qixiuTrails = [[], []]
        if (kit.id === 'wanhua-hanmo')
            props = stepWanhuaProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
        else {
            state.wanhuaScroll = null
            state.wanhuaStrokes = []
            state.wanhuaWrite.active = false
            if (kit.id === 'shaolin-chanzhang')
                props = stepShaolinProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'cangjian-shuangjian')
                props = stepCangjianProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'tiance-changqiang')
                props = stepTianceProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'changge-guqin')
                props = stepChanggeProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id !== 'qixiu-chaidie')
                props = stepChunyangProp(state, sim, dt, pose, kin, motion, cx, feetY, practicing, backPoses)
        }
    } else {
        state.qixiuTrails = [[], []]
        state.wanhuaScroll = null
        state.wanhuaStrokes = []
        state.shaolinTrail = []
        state.shaolinStrokes = []
        state.cangjianTrails = [[], []]
        state.cangjianStrokes = []
        state.tianceStrokes = []
        state.changgeStrokes = []
    }
    if (!practicing && action !== 'signature') {
        state.qixiuTrails = [[], []]
        state.qixiuHaloStrokes = []
        state.shaolinTrail = []
        state.shaolinStrokes = []
        state.cangjianTrails = [[], []]
        state.cangjianStrokes = []
        state.tianceStrokes = []
        state.changgeStrokes = []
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
    var bubbleExtraLift = (kit && (kit.id === 'qixiu-chaidie' || kit.id === 'wanhua-hanmo' || kit.id === 'shaolin-chanzhang' || kit.id === 'cangjian-shuangjian' || kit.id === 'tiance-changqiang' || kit.id === 'changge-guqin') && action === 'signature') ? 44 : 0
    var bubble = {
        text: bOp > 0.02 ? state.bubbleText : '',
        opacity: bOp,
        x: cx,
        y: Math.max(s.top + 14, crownTop - 32 - bubbleExtraLift - (1 - bOp) * 6)
    }

    var strokes = []
    if (kit && kit.id === 'wanhua-hanmo' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.wanhuaStrokes
    else if (kit && kit.id === 'qixiu-chaidie' && !sim.privacy && (practicing || action === 'signature'))
        strokes = buildQixiuStrokes(state)
    else if (kit && kit.id === 'shaolin-chanzhang' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.shaolinStrokes
    else if (kit && kit.id === 'cangjian-shuangjian' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.cangjianStrokes
    else if (kit && kit.id === 'tiance-changqiang' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.tianceStrokes
    else if (kit && kit.id === 'changge-guqin' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.changgeStrokes

    return {
        shadow: shadow,
        aura: aura,
        scroll: (kit && kit.id === 'wanhua-hanmo' && !sim.privacy && practicing) ? state.wanhuaScroll : null,
        strokes: strokes,
        prop: props.length ? props[0] : null,
        props: props,
        particles: renderParticles,
        bubble: bubble,
        walkDir: kin.walkDir,
        walkAirborne: kin.walkAirborne,
        elevated: elevation
    }
}
