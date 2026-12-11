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
    note: 'M0 -3H2V-1H1V2H0V3H-2V2H-3V1H-2V0H0Z',
    butterfly: 'M-3 -2H-1V-1H1V-2H3V0H2V1H3V2H1V1H-1V2H-3V1H-2V0H-3Z'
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
    this.wuduSigStage = 0
    this.wuduWaveKey = -1
    this.wuduStrokes = []
    this.tangmenSigStage = 0
    this.tangmenShotKey = -1
    this.tangmenStrokes = []
    this.mingjiaoSigStage = 0
    this.mingjiaoShotKey = -1
    this.mingjiaoStrokes = []
    this.gaibangSigStage = 0
    this.gaibangShotKey = -1
    this.gaibangStrokes = []
    this.lingxuegeSigStage = 0
    this.lingxuegeShotKey = -1
    this.lingxuegeStrokes = []
    this.cangyunSigStage = 0
    this.cangyunShotKey = -1
    this.cangyunStrokes = []
    this.badaoSigStage = 0
    this.badaoShotKey = -1
    this.badaoStrokes = []
    this.penglaiSigStage = 0
    this.penglaiShotKey = -1
    this.penglaiStrokes = []
    this.yantianzongSigStage = 0
    this.yantianzongShotKey = -1
    this.yantianzongStrokes = []
    this.yaozongSigStage = 0
    this.yaozongShotKey = -1
    this.yaozongStrokes = []
    this.daozongSigStage = 0
    this.daozongShotKey = -1
    this.daozongStrokes = []
    this.wanlingSigStage = 0
    this.wanlingShotKey = -1
    this.wanlingStrokes = []
    this.duanshiSigStage = 0
    this.duanshiShotKey = -1
    this.duanshiStrokes = []
    this.wuxianglouSigStage = 0
    this.wuxianglouShotKey = -1
    this.wuxianglouStrokes = []
    this.chunyangSigStage = 0
    this.chunyangShotKey = -1
    this.chunyangStrokes = []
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

State.prototype.spawnSpiritButterflies = function(cx, cy, time) {
    var colors = ['#9a68e8', '#3ad0c4', '#e3c9ff', '#ffe58f']
    for (var i = 0; i < 8; ++i) {
        var th = (i / 8) * Math.PI * 2 + 0.22
        var spd = 44 + (i % 2) * 18
        this.spawn({
            kind: i % 3 === 2 ? 'star' : 'butterfly',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.56 - 16,
            size: i % 3 === 2 ? 2.6 : 2.9,
            born: time,
            life: 0.84 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#f6eeff'
        })
    }
}

State.prototype.spawnBoltSparks = function(cx, cy, time) {
    var colors = ['#46d6c4', '#ffd978', '#e8fffb', '#2b7d75']
    for (var i = 0; i < 9; ++i) {
        var th = (i / 9) * Math.PI * 2 + 0.18
        var spd = 46 + (i % 2) * 20
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'diamond',
            x: cx + Math.cos(th) * 12,
            y: cy + Math.sin(th) * 9,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.56 - 14,
            size: i % 2 === 0 ? 3.0 : 2.8,
            born: time,
            life: 0.68 + (i % 2) * 0.12,
            color: colors[i % colors.length],
            accent: '#ffffff'
        })
    }
}

State.prototype.spawnSunMoonSparks = function(cx, cy, time) {
    var colors = ['#ff6b2b', '#ffd95e', '#38c9e8', '#d8f8ff']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.20
        var spd = 46 + (i % 2) * 22
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'mote',
            x: cx + Math.cos(th) * 13,
            y: cy + Math.sin(th) * 9,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.55 - 15,
            size: i % 2 === 0 ? 3.2 : 2.6,
            born: time,
            life: 0.72 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fff9e6'
        })
    }
}

State.prototype.spawnCangyunSparks = function(cx, cy, time) {
    var colors = ['#d9483b', '#ff8c42', '#ffd166', '#9ea6b8']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.18
        var spd = 48 + (i % 2) * 22
        this.spawn({
            kind: i % 2 === 0 ? 'diamond' : 'star',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.52 - 14,
            size: i % 2 === 0 ? 3.1 : 2.9,
            born: time,
            life: 0.68 + (i % 2) * 0.12,
            color: colors[i % colors.length],
            accent: '#fff3db'
        })
    }
}

State.prototype.spawnBadaoSparks = function(cx, cy, time) {
    var colors = ['#a87bff', '#e2c9ff', '#ffd66b', '#6c3fd1']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.22
        var spd = 50 + (i % 2) * 22
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'diamond',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.54 - 16,
            size: i % 2 === 0 ? 3.2 : 2.8,
            born: time,
            life: 0.70 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#ffffff'
        })
    }
}

State.prototype.spawnPenglaiSparks = function(cx, cy, time) {
    var colors = ['#5eb8eb', '#c8f0ff', '#fff8e0', '#3176ad']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.14
        var spd = 42 + (i % 2) * 18
        this.spawn({
            kind: i % 3 === 0 ? 'petal' : 'mote',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.50 - 18,
            size: i % 2 === 0 ? 3.0 : 2.7,
            born: time,
            life: 0.80 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#ffffff'
        })
    }
}

State.prototype.spawnYantianzongSparks = function(cx, cy, time) {
    var colors = ['#b485ff', '#ffe27a', '#f2deff', '#6a3cb5']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.12
        var spd = 44 + (i % 2) * 20
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'diamond',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 11,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.56 - 16,
            size: i % 2 === 0 ? 3.3 : 2.6,
            born: time,
            life: 0.78 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fff9dc'
        })
    }
}

State.prototype.spawnYaozongSparks = function(cx, cy, time) {
    var colors = ['#4ad19e', '#9cf296', '#fff6d6', '#ffffff']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.25
        var spd = 40 + (i % 2) * 18
        this.spawn({
            kind: i % 2 === 0 ? 'petal' : 'mote',
            x: cx + Math.cos(th) * 13,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.48 - 20,
            size: i % 2 === 0 ? 3.0 : 2.6,
            born: time,
            life: 0.84 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#f0fff6'
        })
    }
}

State.prototype.spawnDaozongSparks = function(cx, cy, time) {
    var colors = ['#5998ff', '#e3f2ff', '#ffd66b', '#2653a3']
    for (var i = 0; i < 9; ++i) {
        var th = (i / 9) * Math.PI * 2 + 0.10
        var spd = 52 + (i % 2) * 24
        this.spawn({
            kind: i % 2 === 0 ? 'diamond' : 'star',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 8,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.46 - 14,
            size: i % 2 === 0 ? 3.2 : 2.7,
            born: time,
            life: 0.64 + (i % 2) * 0.12,
            color: colors[i % colors.length],
            accent: '#ffffff'
        })
    }
}

State.prototype.spawnWanlingSparks = function(cx, cy, time) {
    var colors = ['#f0b840', '#7edb78', '#fff5cc', '#b8761a']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.16
        var spd = 48 + (i % 2) * 20
        this.spawn({
            kind: i % 3 === 0 ? 'petal' : 'star',
            x: cx + Math.cos(th) * 13,
            y: cy + Math.sin(th) * 9,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.52 - 16,
            size: i % 2 === 0 ? 3.1 : 2.7,
            born: time,
            life: 0.74 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fffbe6'
        })
    }
}

State.prototype.spawnDuanshiSparks = function(cx, cy, time) {
    var colors = ['#74c9f7', '#e8f9ff', '#ffe285', '#3483b8']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.20
        var spd = 42 + (i % 2) * 18
        this.spawn({
            kind: i % 2 === 0 ? 'petal' : 'star',
            x: cx + Math.cos(th) * 14,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.50 - 18,
            size: i % 2 === 0 ? 3.0 : 2.7,
            born: time,
            life: 0.80 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#ffffff'
        })
    }
}

State.prototype.spawnWuxianglouSparks = function(cx, cy, time) {
    var colors = ['#d87cf2', '#ff82b8', '#ffe38f', '#8e44b8']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.15
        var spd = 44 + (i % 2) * 20
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'heart',
            x: cx + Math.cos(th) * 13,
            y: cy + Math.sin(th) * 10,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.52 - 16,
            size: i % 2 === 0 ? 3.1 : 2.8,
            born: time,
            life: 0.78 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fff4ff'
        })
    }
}

State.prototype.spawnBambooSparks = function(cx, cy, time) {
    var colors = ['#6fa83b', '#b8e868', '#f2b949', '#fff5cc']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.16
        var spd = 46 + (i % 2) * 20
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'mote',
            x: cx + Math.cos(th) * 13,
            y: cy + Math.sin(th) * 9,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.54 - 16,
            size: i % 2 === 0 ? 3.2 : 2.6,
            born: time,
            life: 0.74 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#f6ffe0'
        })
    }
}

State.prototype.spawnCrimsonSnowSparks = function(cx, cy, time) {
    var colors = ['#e63946', '#ff7582', '#dce3ec', '#fff0f2']
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + 0.19
        var spd = 46 + (i % 2) * 22
        this.spawn({
            kind: i % 2 === 0 ? 'star' : 'mote',
            x: cx + Math.cos(th) * 13,
            y: cy + Math.sin(th) * 9,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * 0.55 - 15,
            size: i % 2 === 0 ? 3.2 : 2.6,
            born: time,
            life: 0.74 + (i % 2) * 0.14,
            color: colors[i % colors.length],
            accent: '#fff0f2'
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
    this.wuduSigStage = 0
    this.wuduWaveKey = -1
    this.wuduStrokes = []
    this.tangmenSigStage = 0
    this.tangmenShotKey = -1
    this.tangmenStrokes = []
    this.mingjiaoSigStage = 0
    this.mingjiaoShotKey = -1
    this.mingjiaoStrokes = []
    this.gaibangSigStage = 0
    this.gaibangShotKey = -1
    this.gaibangStrokes = []
    this.lingxuegeSigStage = 0
    this.lingxuegeShotKey = -1
    this.lingxuegeStrokes = []
    this.cangyunSigStage = 0
    this.cangyunShotKey = -1
    this.cangyunStrokes = []
    this.badaoSigStage = 0
    this.badaoShotKey = -1
    this.badaoStrokes = []
    this.penglaiSigStage = 0
    this.penglaiShotKey = -1
    this.penglaiStrokes = []
    this.yantianzongSigStage = 0
    this.yantianzongShotKey = -1
    this.yantianzongStrokes = []
    this.yaozongSigStage = 0
    this.yaozongShotKey = -1
    this.yaozongStrokes = []
    this.daozongSigStage = 0
    this.daozongShotKey = -1
    this.daozongStrokes = []
    this.wanlingSigStage = 0
    this.wanlingShotKey = -1
    this.wanlingStrokes = []
    this.duanshiSigStage = 0
    this.duanshiShotKey = -1
    this.duanshiStrokes = []
    this.wuxianglouSigStage = 0
    this.wuxianglouShotKey = -1
    this.wuxianglouStrokes = []
    this.chunyangSigStage = 0
    this.chunyangShotKey = -1
    this.chunyangStrokes = []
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
        flipX: 1,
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
    var isWudu = kitId === 'wudu-chongdi'
    var isTangmen = kitId === 'tangmen-qianjinu'
    var isMingjiao = kitId === 'mingjiao-wandao'
    var isGaibang = kitId === 'gaibang-dagoubang'
    var isLingxuege = kitId === 'lingxuege-lianren'
    var isCangyun = kitId === 'cangyun-dundao'
    var isBadao = kitId === 'badao-shuangdao'
    var isPenglai = kitId === 'penglai-yusan'
    var isYantianzong = kitId === 'yantianzong-hundeng'
    var isYaozong = kitId === 'yaozong-yaoxia'
    var isDaozong = kitId === 'daozong-hengdao'
    var isWanling = kitId === 'wanling-changgong'
    var isDuanshi = kitId === 'duanshi-zheshan'
    var isWuxianglou = kitId === 'wuxianglou-kuilei'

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
            // Chunyang '踏剑悬空 · 剑冲阴阳': deep sword-finger crouch -> leap onto Xianling -> dramatic figure-8 surfing + mid-air 360° flipX -> booming Taichi drop!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.18) {
                var c = Math.sin(Math.PI * p / 0.18)
                res.squash = c * 0.14
                res.tilt = -0.06 * c
            } else if (p < 0.34) {
                var u = Rig.smooth(0.18, 0.34, p)
                res.sigRide = u
                res.liftY = u * 64
                res.squash = -Math.sin(Math.PI * u) * 0.09
                res.tilt = Math.sin(Math.PI * u) * -0.09
            } else if (p < 0.78) {
                var ht = (p - 0.34) / 0.44
                res.sigRide = 1
                res.sigHoverX = Math.sin(ht * Math.PI * 2) * 38
                res.sigHoverY = Math.sin(ht * Math.PI * 4) * 9
                res.shiftX = res.sigHoverX
                res.liftY = 64 - res.sigHoverY
                res.tilt = Math.cos(ht * Math.PI * 2) * 0.14
                if (ht > 0.35 && ht < 0.78) {
                    res.flipX = spinFlip(((ht - 0.35) / 0.43) * Math.PI * 2)
                }
            } else if (p < 0.90) {
                var d = 1 - Rig.smooth(0.78, 0.90, p)
                res.sigRide = d
                res.liftY = d * 64
                res.tilt = (1 - d) * 0.05
            } else {
                var ld = (p - 0.90) / 0.10
                res.squash = Math.sin(Math.PI * ld) * 0.16
            }
        } else if (isQixiu) {
            // Qixiu '蝶光绽放 · 繁音急节': crouch -> twin 360° flipX butterfly pirouettes -> exuberant high-flying bloom!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.15) {
                res.squash = Math.sin(Math.PI * p / 0.15) * 0.13
            } else if (p < 0.54) {
                var cu = (p - 0.15) / 0.39
                res.liftY = 18 + Math.sin(Math.PI * cu) * 26
                res.shiftX = Math.sin(cu * Math.PI * 2) * 30
                res.tilt = Math.cos(cu * Math.PI * 2) * 0.14
                res.squash = -Math.sin(Math.PI * cu) * 0.06
                res.flipX = spinFlip(cu * Math.PI * 4)
            } else if (p < 0.84) {
                var bt = (p - 0.54) / 0.30
                var hop2 = Math.abs(Math.sin(bt * Math.PI * 2))
                res.liftY = 10 + hop2 * 38
                res.shiftX = Math.sin(bt * Math.PI * 2) * 18
                res.tilt = Math.sin(bt * Math.PI * 2) * 0.11
                res.squash = (1 - hop2) * 0.07 - hop2 * 0.04
            } else {
                var ldq = (p - 0.84) / 0.16
                res.squash = Math.sin(Math.PI * ldq) * 0.13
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
            // Shaolin '金钟佛光 · 韦陀献杵': deep crouch -> high aerial flipX somersault under golden dome -> thunderous slam!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.15
            } else if (p < 0.50) {
                var su1 = (p - 0.16) / 0.34
                res.liftY = 18 + Math.sin(Math.PI * su1) * 40
                res.squash = -Math.sin(Math.PI * su1) * 0.07
                res.tilt = Math.sin(su1 * Math.PI * 2) * 0.11
                res.flipX = spinFlip(su1 * Math.PI * 2)
            } else if (p < 0.62) {
                var su2 = (p - 0.50) / 0.12
                res.liftY = (1 - Rig.smooth(0, 0.72, su2)) * 18
                res.squash = su2 > 0.55 ? Math.sin(Math.PI * (su2 - 0.55) / 0.45) * 0.20 : 0
                res.tilt = -0.08 * Math.sin(Math.PI * su2)
            } else if (p < 0.84) {
                var impS = (p - 0.62) / 0.22
                res.shiftX = Math.sin((p - 0.62) * 85) * 5.0 * Math.max(0, 1 - impS / 0.55)
                res.squash = 0.07 * (1 - impS)
                res.tilt = -0.04 * (1 - impS)
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.08
            }
        } else if (isCangjian) {
            // Cangjian '鹤归孤山': deep crouch -> high soaring leap + mid-air flipX -> thunderous heavy greatsword dive slam!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.22) {
                var cu = Rig.smooth(0, 0.22, p)
                res.squash = Math.sin(Math.PI * p / 0.22) * 0.16
                res.tilt = -0.08 * cu
            } else if (p < 0.48) {
                var jU = (p - 0.22) / 0.26
                res.liftY = Rig.smooth(0, 0.72, jU) * 64
                res.shiftX = -14 * Math.sin(Math.PI * jU)
                res.squash = -0.08 * Math.sin(Math.PI * jU)
                res.tilt = -0.11 * Math.sin(Math.PI * jU)
                res.flipX = spinFlip(jU * Math.PI * 2)
            } else if (p < 0.57) {
                var dU = (p - 0.48) / 0.09
                res.liftY = (1 - dU * dU) * 64
                res.shiftX = dU * 14
                res.tilt = mix(-0.08, 0.12, dU)
                res.squash = -0.05 * (1 - dU)
            } else if (p < 0.84) {
                var impT = (p - 0.57) / 0.27
                var decay = Math.max(0, 1 - impT / 0.55)
                res.shiftX = 14 * decay + Math.sin((p - 0.57) * 95) * 6.5 * decay
                res.squash = impT < 0.42 ? Math.sin(Math.PI * impT / 0.42) * 0.20 : 0.04 * (1 - (impT - 0.42) / 0.58)
                res.tilt = 0.09 * decay
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.07
            }
        } else if (isTiance) {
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
                res.shiftX = mix(-40, 44, t1)
                res.liftY = Math.sin(Math.PI * t1) * 18
                res.tilt = 0.18 * Math.sin(Math.PI * t1)
                res.squash = -0.05 * Math.sin(Math.PI * t1)
            } else if (p < 0.50) {
                var t2 = (p - 0.34) / 0.16
                res.shiftX = mix(44, -18, Rig.smooth(0, 1, t2))
                res.liftY = Math.sin(Math.PI * t2) * 44
                res.tilt = -0.14 * Math.sin(Math.PI * t2)
                res.flipX = spinFlip(t2 * Math.PI * 2)
            } else if (p < 0.62) {
                var dU = (p - 0.50) / 0.12
                res.shiftX = mix(-18, 0, dU)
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
        } else if (isChangge) {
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
                    res.flipX = spinFlip(fuA * Math.PI * 2)
                } else {
                    var fuB = (fu - 0.50) / 0.50
                    res.liftY = (1 - Rig.smooth(0, 0.60, fuB)) * 44
                    res.squash = fuB > 0.45 ? Math.sin(Math.PI * (fuB - 0.45) / 0.55) * 0.12 : 0
                }
                res.tilt = Math.sin(fu * Math.PI * 2) * 0.06
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
            }
        } else if (isWudu) {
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
                res.flipX = spinFlip(wu * Math.PI * 2)
            } else if (p < 0.84) {
                var wfu = (p - 0.56) / 0.28
                res.liftY = Math.sin(Math.PI * wfu) * 36
                res.squash = wfu > 0.65 ? Math.sin(Math.PI * (wfu - 0.65) / 0.35) * 0.12 : -0.05 * Math.sin(Math.PI * wfu)
                res.tilt = Math.sin(wfu * Math.PI * 2) * 0.07
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
            }
        } else if (isTangmen) {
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
                    res.flipX = spinFlip(hv * Math.PI * 2)
                } else {
                    var dB = (bu - 0.78) / 0.22
                    res.liftY = (1 - Rig.smooth(0, 0.55, dB)) * 56
                    res.shiftX = mix(-16, 0, dB)
                    res.squash = dB > 0.35 ? Math.sin(Math.PI * (dB - 0.35) / 0.65) * 0.14 : 0
                }
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
            }
        } else if (isMingjiao) {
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
                    res.flipX = spinFlip(jM * Math.PI * 2)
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
        } else if (isGaibang) {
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
                    res.shiftX = mix(-20, -46, Rig.smooth(0, 0.38, lvg))
                    res.liftY = 42 * (1 - Rig.smooth(0.30, 1.0, lvg))
                    res.tilt = -0.06 + 0.10 * Math.sin(Math.PI * clamp(lvg / 0.85, 0, 1))
                } else {
                    var dlg = (bug - 0.80) / 0.20
                    res.squash = Math.sin(Math.PI * dlg) * 0.13
                }
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
            }
        } else if (isLingxuege) {
            // Lingxuege '乱天狼': assassin crouch -> R/L wide chain-whip dashes -> high aerial flipX X-slash!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.13
            } else if (p < 0.31) {
                var e1l = Math.sin(Math.PI * ((p - 0.16) / 0.15))
                res.shiftX = 34 * e1l; res.tilt = 0.14 * e1l; res.liftY = 18 * e1l
            } else if (p < 0.46) {
                var e2l = Math.sin(Math.PI * ((p - 0.31) / 0.15))
                res.shiftX = -34 * e2l; res.tilt = -0.14 * e2l; res.liftY = 20 * e2l; res.flipX = -1
            } else if (p < 0.84) {
                var bul = (p - 0.46) / 0.38
                if (bul < 0.35) {
                    var jl = Rig.smooth(0, 0.35, bul)
                    res.liftY = jl * 52; res.squash = -0.07 * Math.sin(Math.PI * jl)
                    res.flipX = spinFlip(jl * Math.PI * 2)
                } else if (bul < 0.82) {
                    var hvl = (bul - 0.35) / 0.47
                    res.liftY = 52 + Math.sin(hvl * Math.PI * 2) * 5
                    res.shiftX = Math.sin(hvl * Math.PI * 4) * 14
                    res.tilt = Math.sin(hvl * Math.PI * 4) * 0.09
                } else {
                    var dll = (bul - 0.82) / 0.18
                    res.liftY = (1 - Rig.smooth(0, 0.55, dll)) * 52
                    res.squash = dll > 0.30 ? Math.sin(Math.PI * (dll - 0.30) / 0.70) * 0.14 : 0
                }
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.06
            }
        } else if (isCangyun) {
            // Cangyun '盾飞斩绝': crouch behind shield -> shift left hurling flying shield -> leap & cleave modao -> heavy stamp!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.18) {
                res.squash = Math.sin(Math.PI * p / 0.18) * 0.13
                res.shiftX = -10 * Rig.smooth(0, 0.18, p)
            } else if (p < 0.44) {
                var s1c = (p - 0.18) / 0.26
                res.shiftX = mix(-10, -34, Rig.smooth(0, 0.40, s1c))
                res.tilt = -0.08 * Math.sin(Math.PI * s1c)
                res.liftY = 12 * Math.sin(Math.PI * s1c)
            } else if (p < 0.84) {
                var s2c = (p - 0.44) / 0.40
                if (s2c < 0.42) {
                    var jc = Rig.smooth(0, 0.42, s2c)
                    res.shiftX = mix(-34, 18, jc)
                    res.liftY = Math.sin(Math.PI * jc) * 44
                    res.tilt = 0.09 * Math.sin(Math.PI * jc)
                    res.squash = -0.06 * Math.sin(Math.PI * jc)
                } else if (s2c < 0.78) {
                    var clc = (s2c - 0.42) / 0.36
                    res.shiftX = mix(18, 0, Rig.smooth(0, 1, clc))
                    res.squash = Math.sin(Math.PI * clc) * 0.14
                    res.tilt = -0.05 * Math.sin(Math.PI * clc)
                } else {
                    res.squash = Math.sin(Math.PI * ((s2c - 0.78) / 0.22)) * 0.08
                }
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
            }
        } else if (isBadao) {
            // Badao '项王击鼎': crouch draw -> alternating diagonal saber sweeps -> 360 lightning windmill vault -> heavy plunge!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.18) {
                res.squash = Math.sin(Math.PI * p / 0.18) * 0.12
            } else if (p < 0.36) {
                var bd1 = (p - 0.18) / 0.18
                res.shiftX = 18 * Math.sin(Math.PI * bd1)
                res.tilt = 0.09 * Math.sin(Math.PI * bd1)
                res.liftY = 14 * Math.sin(Math.PI * bd1)
            } else if (p < 0.84) {
                var bdp = (p - 0.36) / 0.48
                if (bdp < 0.34) {
                    var jbd = Rig.smooth(0, 0.34, bdp)
                    res.liftY = jbd * 42
                    res.squash = -0.06 * Math.sin(Math.PI * jbd)
                } else if (bdp < 0.80) {
                    var hvbd = (bdp - 0.34) / 0.46
                    res.liftY = 42 + Math.sin(hvbd * Math.PI * 3) * 4
                    res.shiftX = Math.sin(hvbd * Math.PI * 4) * 14
                    res.tilt = Math.sin(hvbd * Math.PI * 4) * 0.08
                } else {
                    var dld = (bdp - 0.80) / 0.20
                    res.liftY = (1 - Rig.smooth(0, 0.50, dld)) * 42
                    res.squash = dld > 0.28 ? Math.sin(Math.PI * (dld - 0.28) / 0.72) * 0.14 : 0
                }
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
            }
        } else if (isPenglai) {
            // Penglai '浮游天地': graceful open umbrella -> buoyant sea-wind float -> gentle ocean drift -> feather landing!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
            } else if (p < 0.42) {
                var up = Rig.smooth(0.16, 0.42, p)
                res.liftY = up * 52
                res.shiftX = Math.sin(up * Math.PI) * -10
                res.tilt = -0.05 * Math.sin(up * Math.PI)
                res.squash = -0.05 * Math.sin(up * Math.PI)
            } else if (p < 0.78) {
                var fp = (p - 0.42) / 0.36
                res.liftY = 52 + Math.sin(fp * Math.PI * 2) * 7
                res.shiftX = Math.sin(fp * Math.PI * 2) * 20
                res.tilt = Math.cos(fp * Math.PI * 2) * 0.065
            } else if (p < 0.92) {
                var dn = 1 - Rig.smooth(0.78, 0.92, p)
                res.liftY = dn * 52
                res.tilt = 0.04 * dn
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.92) / 0.08)) * 0.10
            }
        } else if (isYantianzong) {
            // Yantianzong '鬼星开穴': lift soul lantern -> astral levitate weaving constellation -> sunburst descent!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
            } else if (p < 0.46) {
                var yt1 = (p - 0.16) / 0.30
                res.shiftX = -18 * Math.sin(Math.PI * yt1)
                res.liftY = 26 * Rig.smooth(0, 1, yt1)
                res.tilt = -0.06 * Math.sin(Math.PI * yt1)
            } else if (p < 0.82) {
                var yt2 = (p - 0.46) / 0.36
                res.liftY = 26 + Math.sin(yt2 * Math.PI) * 18
                res.shiftX = Math.sin(yt2 * Math.PI * 2) * 14
                res.tilt = Math.sin(yt2 * Math.PI * 2) * 0.06
            } else {
                var ytd = (p - 0.82) / 0.18
                res.liftY = (1 - Rig.smooth(0, 0.55, ytd)) * 26
                res.squash = ytd > 0.35 ? Math.sin(Math.PI * (ytd - 0.35) / 0.65) * 0.10 : 0
            }
        } else if (isYaozong) {
            // Yaozong '千枝绽蕊': light hop with apothecary scroll -> gentle emerald swirl float -> petal shower settle!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
            } else if (p < 0.50) {
                var yz1 = (p - 0.16) / 0.34
                res.shiftX = Math.sin(yz1 * Math.PI * 2) * 18
                res.liftY = Math.sin(Math.PI * yz1) * 28
                res.tilt = Math.cos(yz1 * Math.PI * 2) * 0.065
            } else if (p < 0.84) {
                var yz2 = (p - 0.50) / 0.34
                res.liftY = Math.sin(Math.PI * yz2) * 34
                res.shiftX = -16 * Math.sin(Math.PI * yz2)
                res.tilt = -0.06 * Math.sin(Math.PI * yz2)
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.10
            }
        } else if (isDaozong) {
            // Daozong '孤锋破浪': crouched iaido draw left -> supersonic iai dash right -> crisp sheath freeze!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.24) {
                var dzc = Rig.smooth(0, 0.24, p)
                res.shiftX = -38 * dzc
                res.squash = 0.15 * dzc
                res.tilt = -0.10 * dzc
            } else if (p < 0.44) {
                var dzu = Rig.smooth(0.24, 0.44, p)
                res.shiftX = mix(-38, 44, dzu)
                res.liftY = Math.sin(Math.PI * dzu) * 22
                res.tilt = 0.11 * Math.sin(Math.PI * dzu)
            } else if (p < 0.84) {
                var dz2 = (p - 0.44) / 0.40
                if (dz2 < 0.45) {
                    var jdz = dz2 / 0.45
                    res.shiftX = mix(44, 18, Rig.smooth(0, 1, jdz))
                    res.liftY = Math.sin(Math.PI * jdz) * 38
                    res.tilt = -0.07 * Math.sin(Math.PI * jdz)
                } else {
                    var rdz = (dz2 - 0.45) / 0.55
                    res.shiftX = mix(18, 0, Rig.smooth(0, 1, rdz))
                    res.squash = rdz < 0.45 ? Math.sin(Math.PI * rdz / 0.45) * 0.11 : 0
                }
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.04
            }
        } else if (isWanling) {
            // Wanling '白羽流星': shift left & draw bow -> acrobatic triple-shot recoil hop -> settle!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.20) {
                var wlc = Rig.smooth(0, 0.20, p)
                res.shiftX = -34 * wlc
                res.squash = 0.11 * wlc
                res.tilt = -0.07 * wlc
            } else if (p < 0.52) {
                var wls = (p - 0.20) / 0.32
                var rhp = Math.abs(Math.sin(wls * Math.PI * 3))
                res.shiftX = -38 - rhp * 6
                res.liftY = rhp * 12
                res.tilt = -0.05 - rhp * 0.04
            } else if (p < 0.84) {
                var wlb = (p - 0.52) / 0.32
                if (wlb < 0.55) {
                    var hw = wlb / 0.55
                    res.shiftX = mix(-38, -24, hw)
                    res.liftY = Math.sin(Math.PI * hw) * 40
                    res.tilt = -0.05 * Math.sin(Math.PI * hw)
                } else {
                    var dw = (wlb - 0.55) / 0.45
                    res.shiftX = mix(-24, 0, Rig.smooth(0, 1, dw))
                    res.squash = Math.sin(Math.PI * dw) * 0.11
                }
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.05
            }
        } else if (isDuanshi) {
            // Duanshi '风流云散': fan flourish sway -> breezy azure swirl hop -> cloud glide land!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
            } else if (p < 0.52) {
                var ds1 = (p - 0.16) / 0.36
                res.shiftX = Math.sin(ds1 * Math.PI * 2) * 20
                res.liftY = 12 + Math.sin(Math.PI * ds1) * 26
                res.tilt = Math.sin(ds1 * Math.PI * 2) * 0.08
            } else if (p < 0.84) {
                var ds2 = (p - 0.52) / 0.32
                res.liftY = Math.sin(Math.PI * ds2) * 32
                res.shiftX = -16 * Math.sin(Math.PI * ds2)
                res.tilt = -0.06 * Math.sin(Math.PI * ds2)
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.09
            }
        } else if (isWuxianglou) {
            // Wuxianglou '悬丝戏影': playful bow -> theatrical marionette hop left -> spotlight spin float -> curtain bow!
            res.danceMode = 'signature'
            res.dancePhase = p
            if (p < 0.16) {
                res.squash = Math.sin(Math.PI * p / 0.16) * 0.10
            } else if (p < 0.48) {
                var wx1 = (p - 0.16) / 0.32
                res.shiftX = mix(0, -30, Rig.smooth(0, 0.35, wx1))
                res.liftY = Math.abs(Math.sin(wx1 * Math.PI * 2)) * 20
                res.tilt = Math.sin(wx1 * Math.PI * 2) * 0.075
            } else if (p < 0.84) {
                var wx2 = (p - 0.48) / 0.36
                res.shiftX = mix(-30, 6, Rig.smooth(0, 1, wx2))
                res.liftY = Math.sin(Math.PI * wx2) * 38
                res.tilt = Math.cos(wx2 * Math.PI * 2) * 0.07
            } else {
                res.squash = Math.sin(Math.PI * ((p - 0.84) / 0.16)) * 0.10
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
            // Chunyang '御剑护阵 · 万剑归宗' (5.6s 3-act): 两仪冲刺(0..0.34) -> 太极御剑凌空转(0.34..0.68) -> 万剑归宗跃击(0.68..1.00)
            var cyCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = cyCyc
            if (cyCyc < 0.34) {
                var c1 = (cyCyc / 0.34) * Math.PI * 2
                res.shiftX = enter * Math.sin(c1) * 32
                res.liftY = enter * (12 + Math.abs(Math.sin(c1)) * 16)
                res.tilt = enter * Math.cos(c1) * 0.12
            } else if (cyCyc < 0.68) {
                var c2 = (cyCyc - 0.34) / 0.34
                res.liftY = enter * (42 + Math.sin(c2 * Math.PI * 3) * 6)
                res.shiftX = enter * Math.sin(c2 * Math.PI * 2) * 14
                res.tilt = enter * Math.sin(c2 * Math.PI * 2) * 0.08
                res.flipX = spinFlip(c2 * Math.PI * 2)
            } else {
                var c3 = (cyCyc - 0.68) / 0.32
                res.liftY = enter * (c3 < 0.45 ? 42 + Math.sin((c3 / 0.45) * Math.PI) * 20 : (1 - Rig.smooth(0.45, 0.78, c3)) * 42)
                res.squash = enter * (c3 >= 0.72 ? Math.sin(Math.PI * (c3 - 0.72) / 0.28) * 0.15 : -0.05)
                res.tilt = enter * -0.06 * Math.sin(Math.PI * c3)
            }
        } else if (isQixiu) {
            // Qixiu '云裳蝶舞 · 剑破虚空' (6.0s 3-act): 蝶步横移(0..0.38) -> 凌空spin旋转(0.38..0.72) -> 霓裳跃空展翼(0.72..1.00)
            var qCyc = (actionTime % 6.0) / 6.0
            res.danceMode = 'practice'
            res.dancePhase = qCyc
            if (qCyc < 0.38) {
                var q1 = (qCyc / 0.38) * Math.PI * 2
                res.shiftX = enter * Math.sin(q1) * 34
                res.liftY = enter * (8 + Math.abs(Math.sin(q1 * 2)) * 18)
                res.tilt = enter * Math.sin(q1) * 0.13
                res.squash = enter * (1 - Math.abs(Math.sin(q1 * 2))) * 0.06
            } else if (qCyc < 0.72) {
                var q2 = (qCyc - 0.38) / 0.34
                res.liftY = enter * (36 + Math.sin(Math.PI * q2) * 12)
                res.shiftX = enter * Math.sin(q2 * Math.PI * 2) * 18
                res.tilt = enter * Math.sin(q2 * Math.PI * 2) * 0.12
                res.flipX = spinFlip(q2 * Math.PI * 4)
            } else {
                var q3 = (qCyc - 0.72) / 0.28
                var qHop = Math.sin(Math.PI * clamp((q3 - 0.18) / 0.56, 0, 1))
                res.liftY = enter * (6 + qHop * 38)
                res.shiftX = enter * Math.sin(q3 * Math.PI * 2) * 14
                res.tilt = enter * Math.sin(q3 * Math.PI * 2) * 0.09
                res.squash = enter * (qHop > 0.08 ? -qHop * 0.07 : 0.08)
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
            // Shaolin '罗汉舞棍 · 达摩降魔' (6.0s 3-act): 横扫六合左右大步冲刺(0..0.38) -> 腾空360翻滚旋棍(0.38..0.72) -> 摩诃无量重砸金钟(0.72..1.00)
            var sCyc = (actionTime % 6.0) / 6.0
            res.danceMode = 'practice'
            res.dancePhase = sCyc
            if (sCyc < 0.38) {
                var sc1 = (sCyc / 0.38) * Math.PI * 2
                res.shiftX = enter * Math.sin(sc1) * 42
                res.liftY = enter * Math.abs(Math.sin(sc1 * 2)) * 18
                res.tilt = enter * Math.sin(sc1) * 0.16
                res.flipX = Math.sin(sc1) < -0.25 ? -1 : 1
            } else if (sCyc < 0.72) {
                var sc2 = (sCyc - 0.38) / 0.34
                res.liftY = enter * (16 + Math.sin(Math.PI * sc2) * 40)
                res.shiftX = enter * Math.sin(sc2 * Math.PI * 2) * 16
                res.tilt = enter * Math.sin(sc2 * Math.PI * 2) * 0.11
                res.flipX = spinFlip(sc2 * Math.PI * 4)
            } else {
                var sc3 = (sCyc - 0.72) / 0.28
                if (sc3 < 0.34) {
                    res.liftY = enter * Math.sin(Math.PI * sc3 / 0.34) * 32
                    res.tilt = enter * -0.09 * (sc3 / 0.34)
                } else if (sc3 < 0.56) {
                    res.squash = enter * Math.sin(Math.PI * (sc3 - 0.34) / 0.22) * 0.20
                    res.shiftX = enter * Math.sin((sc3 - 0.34) * 90) * 5
                } else {
                    res.squash = enter * 0.04 * (1 - (sc3 - 0.56) / 0.44)
                }
            }
        } else if (isCangjian) {
            // Cangjian '风来吴山 & 啸日鹤归' (6.2s 3-act): Act 1 梦泉虎跑之字冲刺(0..0.36) -> Act 2 风来吴山高速大风车(0.36..0.70) -> Act 3 啸日切剑·鹤归震地(0.70..1.00)
            var cCyc = (actionTime % 6.2) / 6.2
            res.danceMode = 'practice'
            res.dancePhase = cCyc
            if (cCyc < 0.36) {
                var wU = (cCyc / 0.36) * Math.PI * 2
                res.shiftX = enter * Math.sin(wU) * 44
                res.liftY = enter * Math.abs(Math.sin(wU * 2)) * 20
                res.tilt = enter * Math.sin(wU) * 0.16
                res.flipX = spinFlip(wU * 1.5)
            } else if (cCyc < 0.70) {
                var fl3 = (cCyc - 0.36) / 0.34
                res.liftY = enter * (20 + Math.sin(Math.PI * fl3) * 26)
                res.shiftX = enter * Math.sin(fl3 * Math.PI * 4) * 20
                res.tilt = enter * Math.cos(fl3 * Math.PI * 4) * 0.15
                res.flipX = spinFlip(fl3 * Math.PI * 5)
            } else {
                var h3 = (cCyc - 0.70) / 0.30
                if (h3 < 0.36) {
                    res.liftY = enter * Rig.smooth(0, 0.36, h3) * 46
                    res.tilt = enter * -0.09 * (h3 / 0.36)
                } else if (h3 < 0.54) {
                    res.liftY = enter * (1 - Rig.smooth(0.36, 0.54, h3)) * 46
                    res.squash = enter * Rig.smooth(0.42, 0.54, h3) * 0.16
                } else if (h3 < 0.80) {
                    res.squash = enter * Math.max(0, 1 - (h3 - 0.54) / 0.26) * 0.18
                    res.shiftX = enter * Math.sin((h3 - 0.54) * 85) * 4 * (1 - (h3 - 0.54) / 0.26)
                }
            }
        } else if (isTiance) {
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
                res.flipX = spinFlip(t2 * Math.PI * 6)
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
        } else if (isChangge) {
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
                res.flipX = spinFlip(g2 * Math.PI * 2)
            } else {
                var g3 = (gCyc - 0.72) / 0.28
                res.liftY = enter * Math.sin(Math.PI * g3) * 24
                res.squash = enter * (g3 > 0.65 ? Math.sin(Math.PI * (g3 - 0.65) / 0.35) * 0.09 : 0)
            }
        } else if (isWudu) {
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
                res.flipX = spinFlip(w2 * Math.PI * 4)
            } else {
                var w3 = (wCyc - 0.72) / 0.28
                res.liftY = enter * Math.sin(Math.PI * w3) * 28
                res.squash = enter * (w3 > 0.65 ? Math.sin(Math.PI * (w3 - 0.65) / 0.35) * 0.10 : 0)
            }
        } else if (isTangmen) {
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
                res.flipX = spinFlip(a2 * Math.PI * 4)
            } else {
                var zs = (mCyc - 0.68) / 0.32
                if (zs < 0.42) {
                    var zc = Rig.smooth(0, 0.42, zs)
                    res.shiftX = enter * mix(0, -46, zc)
                    res.squash = enter * 0.16 * zc
                    res.tilt = enter * -0.10 * zc
                } else if (zs < 0.80) {
                    var zf = (zs - 0.42) / 0.38
                    var rk2 = Math.sin(Math.PI * clamp(zf / 0.62, 0, 1))
                    res.shiftX = enter * (-46 - 14 * rk2)
                    res.tilt = enter * (-0.10 - 0.10 * rk2)
                    res.liftY = enter * 16 * rk2
                } else {
                    var zr = Rig.smooth(0.80, 1.0, zs)
                    res.shiftX = enter * mix(-46, 0, zr)
                    res.squash = enter * Math.sin(Math.PI * zr) * 0.07
                }
            }
        } else if (isMingjiao) {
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
                res.flipX = spinFlip(a2m * Math.PI * 4)
            } else {
                var zsm = (mCyc2 - 0.68) / 0.32
                if (zsm < 0.36) {
                    var zcm = Rig.smooth(0, 0.36, zsm)
                    res.shiftX = enter * mix(0, -34, zcm)
                    res.squash = enter * 0.16 * zcm
                    res.tilt = enter * -0.11 * zcm
                } else if (zsm < 0.78) {
                    var zfm = (zsm - 0.36) / 0.42
                    var lu = Rig.smooth(0, 0.42, zfm)
                    res.shiftX = enter * mix(-34, 34, lu)
                    res.liftY = enter * 22 * Math.sin(Math.PI * clamp(zfm / 0.75, 0, 1))
                    res.tilt = enter * 0.14 * Math.sin(Math.PI * clamp(zfm / 0.75, 0, 1))
                } else {
                    res.shiftX = enter * mix(34, 0, Rig.smooth(0.78, 1.0, zsm))
                    res.squash = enter * Math.sin(Math.PI * ((zsm - 0.78) / 0.22)) * 0.08
                }
            }
        } else if (isGaibang) {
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
                    res.shiftX = enter * mix(0, -26, zcg)
                    res.squash = enter * 0.14 * zcg
                    res.tilt = enter * -0.09 * zcg
                } else if (zsg < 0.78) {
                    var zfg = (zsg - 0.38) / 0.40
                    res.shiftX = enter * mix(-26, 20, Rig.smooth(0, 0.35, zfg))
                    res.liftY = enter * 14 * Math.sin(Math.PI * clamp(zfg / 0.60, 0, 1))
                    res.tilt = enter * 0.08 * Math.sin(Math.PI * clamp(zfg / 0.70, 0, 1))
                    res.squash = enter * (zfg > 0.32 ? Math.sin(Math.PI * (zfg - 0.32) / 0.68) * 0.12 : 0)
                } else {
                    var zrg = Rig.smooth(0.78, 1.0, zsg)
                    res.shiftX = enter * mix(20, 0, zrg)
                    res.liftY = enter * Math.sin(Math.PI * zrg) * 6
                    res.squash = enter * Math.sin(Math.PI * zrg) * 0.05
                }
            }
        } else if (isLingxuege) {
            // Lingxuege '斩无常' (5.6s 3-act): 寂洪荒甩链冲刺(0..0.34) -> 斩无常腾空spin双链轮(0.34..0.68) -> 日月吴钩合围必杀(0.68..1.00)
            var lCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = lCyc
            if (lCyc < 0.34) {
                var ls4 = (lCyc / 0.34) * Math.PI * 2
                res.shiftX = enter * Math.sin(ls4) * 40
                res.liftY = enter * Math.abs(Math.sin(ls4 * 2)) * 20
                res.tilt = enter * Math.sin(ls4) * 0.15
                res.flipX = Math.sin(ls4) < -0.25 ? -1 : 1
            } else if (lCyc < 0.68) {
                var a2l = (lCyc - 0.34) / 0.34
                res.liftY = enter * (18 + Math.sin(Math.PI * a2l) * 36)
                res.shiftX = enter * Math.sin(a2l * Math.PI * 2) * 16
                res.tilt = enter * Math.sin(a2l * Math.PI * 2) * 0.11
                res.flipX = spinFlip(a2l * Math.PI * 4)
            } else {
                var zsl = (lCyc - 0.68) / 0.32
                if (zsl < 0.38) {
                    var zcl = Rig.smooth(0, 0.38, zsl)
                    res.shiftX = enter * mix(0, -30, zcl)
                    res.squash = enter * 0.15 * zcl
                    res.tilt = enter * -0.10 * zcl
                } else if (zsl < 0.78) {
                    var zfl = (zsl - 0.38) / 0.40
                    var luL = Rig.smooth(0, 0.42, zfl)
                    res.shiftX = enter * mix(-30, 30, luL)
                    res.liftY = enter * 20 * Math.sin(Math.PI * clamp(zfl / 0.75, 0, 1))
                    res.tilt = enter * 0.13 * Math.sin(Math.PI * clamp(zfl / 0.75, 0, 1))
                } else {
                    res.shiftX = enter * mix(30, 0, Rig.smooth(0.78, 1.0, zsl))
                    res.squash = enter * Math.sin(Math.PI * ((zsl - 0.78) / 0.22)) * 0.07
                }
            }
        } else if (isCangyun) {
            // Cangyun '擎盾斩刀' (5.6s): Act 1 盾立盾压(0..0.34) -> Act 2 绝刀飞盾跃击(0.34..0.68) -> Act 3 血怒破阵重劈(0.68..1.00)
            var cyCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = cyCyc
            if (cyCyc < 0.34) {
                var ac1 = cyCyc / 0.34
                var bash = Math.floor(ac1 * 2)
                var bp = ac1 * 2 - bash
                res.shiftX = enter * (bash === 0 ? -24 : mix(-24, 14, Rig.smooth(0.2, 0.7, bp)))
                res.squash = enter * (0.11 * Math.sin(Math.PI * bp))
                res.tilt = enter * (bash === 0 ? -0.06 : 0.08 * Math.sin(Math.PI * bp))
            } else if (cyCyc < 0.68) {
                var ac2 = (cyCyc - 0.34) / 0.34
                if (ac2 < 0.24) {
                    var jc2 = Rig.smooth(0, 0.24, ac2)
                    res.liftY = enter * jc2 * 38
                    res.squash = enter * (-0.06 * Math.sin(Math.PI * jc2))
                } else {
                    var hvc2 = (ac2 - 0.24) / 0.76
                    res.liftY = enter * (36 + Math.sin(hvc2 * Math.PI * 2) * 6)
                    res.shiftX = enter * Math.sin(hvc2 * Math.PI * 2) * 18
                    res.tilt = enter * Math.sin(hvc2 * Math.PI * 2) * 0.075
                }
            } else {
                var ac3 = (cyCyc - 0.68) / 0.32
                if (ac3 < 0.40) {
                    var cc3 = Rig.smooth(0, 0.40, ac3)
                    res.liftY = enter * (1 - cc3) * 36
                    res.shiftX = enter * mix(0, -26, cc3)
                    res.squash = enter * 0.15 * cc3
                } else if (ac3 < 0.78) {
                    var fc3 = (ac3 - 0.40) / 0.38
                    res.shiftX = enter * mix(-26, 20, Rig.smooth(0, 0.4, fc3))
                    res.liftY = enter * 16 * Math.sin(Math.PI * clamp(fc3 / 0.65, 0, 1))
                    res.tilt = enter * 0.09 * Math.sin(Math.PI * clamp(fc3 / 0.7, 0, 1))
                    res.squash = enter * (fc3 > 0.35 ? Math.sin(Math.PI * (fc3 - 0.35) / 0.65) * 0.13 : 0)
                } else {
                    var rc3 = Rig.smooth(0.78, 1.0, ac3)
                    res.shiftX = enter * mix(20, 0, rc3)
                    res.squash = enter * Math.sin(Math.PI * rc3) * 0.06
                }
            }
        } else if (isBadao) {
            // Badao '雪絮刀舞' (5.6s): Act 1 松烟竹雾三连斩 -> Act 2 腾空雪絮刀墙 -> Act 3 项王裂空双浪
            var bdCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = bdCyc
            if (bdCyc < 0.34) {
                var bs = (bdCyc / 0.34) * 3
                var bi = Math.floor(bs), bu = Math.sin(Math.PI * (bs % 1))
                var bdir = bi === 1 ? -1 : 1
                res.shiftX = enter * bdir * 22 * bu
                res.liftY = enter * 16 * bu
                res.tilt = enter * bdir * 0.085 * bu
            } else if (bdCyc < 0.68) {
                var bd2 = (bdCyc - 0.34) / 0.34
                if (bd2 < 0.24) {
                    res.liftY = enter * Rig.smooth(0, 0.24, bd2) * 40
                } else {
                    var bdh = (bd2 - 0.24) / 0.76
                    res.liftY = enter * (38 + Math.sin(bdh * Math.PI * 3) * 5)
                    res.shiftX = enter * Math.sin(bdh * Math.PI * 2) * 16
                    res.tilt = enter * Math.sin(bdh * Math.PI * 2) * 0.075
                }
            } else {
                var bd3 = (bdCyc - 0.68) / 0.32
                if (bd3 < 0.38) {
                    var bc3 = Rig.smooth(0, 0.38, bd3)
                    res.liftY = enter * (1 - bc3) * 38
                    res.shiftX = enter * mix(0, -24, bc3)
                    res.squash = enter * 0.14 * bc3
                } else if (bd3 < 0.78) {
                    var bf3 = (bd3 - 0.38) / 0.40
                    res.shiftX = enter * mix(-24, 22, Rig.smooth(0, 0.4, bf3))
                    res.liftY = enter * 15 * Math.sin(Math.PI * clamp(bf3 / 0.65, 0, 1))
                    res.tilt = enter * 0.09 * Math.sin(Math.PI * clamp(bf3 / 0.7, 0, 1))
                } else {
                    res.shiftX = enter * mix(22, 0, Rig.smooth(0.78, 1.0, bd3))
                    res.squash = enter * Math.sin(Math.PI * ((bd3 - 0.78) / 0.22)) * 0.06
                }
            }
        } else if (isPenglai) {
            // Penglai '蓬莱伞舞' (5.6s): Act 1 木落雁归伞旋 -> Act 2 跃潮斩波高空浮游 -> Act 3 溟海御波伞降
            var plCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = plCyc
            if (plCyc < 0.34) {
                var pls = (plCyc / 0.34) * Math.PI * 2
                res.shiftX = enter * Math.sin(pls) * 24
                res.liftY = enter * Math.abs(Math.sin(pls)) * 18
                res.tilt = enter * Math.cos(pls) * 0.075
            } else if (plCyc < 0.68) {
                var pl2 = (plCyc - 0.34) / 0.34
                var envp = Math.sin(Math.PI * clamp(pl2 / 0.18, 0, 1))
                res.liftY = enter * (46 * envp + Math.sin(pl2 * Math.PI * 3) * 6)
                res.shiftX = enter * Math.sin(pl2 * Math.PI * 2) * 18
                res.tilt = enter * Math.cos(pl2 * Math.PI * 2) * 0.07
            } else {
                var pl3 = (plCyc - 0.68) / 0.32
                if (pl3 < 0.45) {
                    res.liftY = enter * (1 - Rig.smooth(0, 0.45, pl3)) * 46
                    res.shiftX = enter * mix(0, -18, Rig.smooth(0, 0.45, pl3))
                } else {
                    var pd3 = (pl3 - 0.45) / 0.55
                    res.shiftX = enter * mix(-18, 0, Rig.smooth(0, 1, pd3))
                    res.squash = enter * Math.sin(Math.PI * pd3) * 0.09
                }
            }
        } else if (isYantianzong) {
            // Yantianzong '衍天星灯' (5.6s): Act 1 三星临左移星弧 -> Act 2 斗转星移腾空绕环 -> Act 3 天人合一星爆阵
            var ytCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = ytCyc
            if (ytCyc < 0.34) {
                var yt1p = ytCyc / 0.34
                res.shiftX = enter * mix(0, 30, Math.sin(Math.PI * yt1p))
                res.liftY = enter * 14 * Math.abs(Math.sin(yt1p * Math.PI * 2))
                res.tilt = enter * 0.065 * Math.sin(yt1p * Math.PI * 2)
            } else if (ytCyc < 0.68) {
                var yt2p = (ytCyc - 0.34) / 0.34
                res.liftY = enter * (12 + Math.sin(Math.PI * yt2p) * 34)
                res.shiftX = enter * Math.sin(yt2p * Math.PI * 2) * 14
                res.tilt = enter * Math.cos(yt2p * Math.PI * 2) * 0.06
            } else {
                var yt3p = (ytCyc - 0.68) / 0.32
                if (yt3p < 0.42) {
                    var y3c = Rig.smooth(0, 0.42, yt3p)
                    res.liftY = enter * (1 - y3c) * 14
                    res.squash = enter * 0.12 * y3c
                } else {
                    var y3b = (yt3p - 0.42) / 0.58
                    res.liftY = enter * Math.sin(Math.PI * y3b) * 20
                    res.squash = enter * Math.sin(Math.PI * y3b) * -0.05
                }
            }
        } else if (isYaozong) {
            // Yaozong '本草济世' (5.6s): Act 1 银光照雪扫针 -> Act 2 凌然天风跃环 -> Act 3 白芷含芳药莲绽
            var yzCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = yzCyc
            if (yzCyc < 0.34) {
                var ys = (yzCyc / 0.34) * 2
                var yu = Math.sin(Math.PI * (ys % 1))
                res.shiftX = enter * (Math.floor(ys) === 0 ? -24 : 20) * yu
                res.liftY = enter * 14 * yu
                res.tilt = enter * (Math.floor(ys) === 0 ? -0.07 : 0.07) * yu
            } else if (yzCyc < 0.68) {
                var yz2p = (yzCyc - 0.34) / 0.34
                res.liftY = enter * (10 + Math.sin(Math.PI * yz2p) * 32)
                res.shiftX = enter * Math.sin(yz2p * Math.PI * 2) * 16
                res.tilt = enter * Math.cos(yz2p * Math.PI * 2) * 0.065
            } else {
                var yz3p = (yzCyc - 0.68) / 0.32
                res.liftY = enter * Math.sin(Math.PI * yz3p) * 22
                res.squash = enter * Math.sin(Math.PI * yz3p) * 0.08
            }
        } else if (isDaozong) {
            // Daozong '决云断浪' (5.6s): Act 1 行云双斩 -> Act 2 游风旋刀跃空 -> Act 3 孤锋居合横贯全屏
            var dzCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = dzCyc
            if (dzCyc < 0.34) {
                var dzs = (dzCyc / 0.34) * 2
                var dzi = Math.floor(dzs), dzu = dzs % 1
                res.shiftX = enter * (dzi === 0 ? mix(-20, 26, dzu) : mix(26, -24, dzu))
                res.liftY = enter * 16 * Math.sin(Math.PI * dzu)
                res.tilt = enter * (dzi === 0 ? 0.09 : -0.09) * Math.sin(Math.PI * dzu)
            } else if (dzCyc < 0.68) {
                var dz2p = (dzCyc - 0.34) / 0.34
                res.liftY = enter * (14 + Math.sin(Math.PI * dz2p) * 34)
                res.shiftX = enter * Math.sin(dz2p * Math.PI * 2) * 14
                res.tilt = enter * Math.cos(dz2p * Math.PI * 2) * 0.075
            } else {
                var dz3p = (dzCyc - 0.68) / 0.32
                if (dz3p < 0.36) {
                    var dc3 = Rig.smooth(0, 0.36, dz3p)
                    res.shiftX = enter * mix(0, -38, dc3)
                    res.squash = enter * 0.14 * dc3
                    res.tilt = enter * -0.09 * dc3
                } else if (dz3p < 0.72) {
                    var df3 = (dz3p - 0.36) / 0.36
                    res.shiftX = enter * mix(-38, 36, Rig.smooth(0, 0.45, df3))
                    res.liftY = enter * 16 * Math.sin(Math.PI * df3)
                    res.tilt = enter * 0.10 * Math.sin(Math.PI * df3)
                } else {
                    res.shiftX = enter * mix(36, 0, Rig.smooth(0.72, 1.0, dz3p))
                    res.squash = enter * Math.sin(Math.PI * ((dz3p - 0.72) / 0.28)) * 0.06
                }
            }
        } else if (isWanling) {
            // Wanling '引弓逐影' (5.6s): Act 1 劲风三连射 -> Act 2 游雾飞空箭雨 -> Act 3 朝仪万汇贯日一箭
            var wlCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = wlCyc
            if (wlCyc < 0.34) {
                var wla1 = wlCyc / 0.34
                res.shiftX = enter * mix(0, -34, Rig.smooth(0, 0.22, wla1))
                res.liftY = enter * Math.abs(Math.sin(wla1 * Math.PI * 3)) * 10
                res.tilt = enter * -0.05
            } else if (wlCyc < 0.68) {
                var wla2 = (wlCyc - 0.34) / 0.34
                res.liftY = enter * (12 + Math.sin(Math.PI * wla2) * 34)
                res.shiftX = enter * mix(-34, 8, Math.sin(Math.PI * wla2))
                res.tilt = enter * Math.sin(wla2 * Math.PI * 2) * 0.07
            } else {
                var wla3 = (wlCyc - 0.68) / 0.32
                if (wla3 < 0.42) {
                    var wc3 = Rig.smooth(0, 0.42, wla3)
                    res.shiftX = enter * mix(0, -40, wc3)
                    res.squash = enter * 0.13 * wc3
                    res.tilt = enter * -0.08 * wc3
                } else if (wla3 < 0.80) {
                    var wf3 = (wla3 - 0.42) / 0.38
                    res.shiftX = enter * mix(-40, -28, Rig.smooth(0, 0.3, wf3))
                    res.liftY = enter * 14 * Math.sin(Math.PI * wf3)
                    res.tilt = enter * 0.05 * Math.sin(Math.PI * wf3)
                } else {
                    res.shiftX = enter * mix(-28, 0, Rig.smooth(0.80, 1.0, wla3))
                }
            }
        } else if (isDuanshi) {
            // Duanshi '清风折扇' (5.6s): Act 1 断脉裁风右振扇 -> Act 2 骤风疾云浮空 -> Act 3 一阳风华云袖展开
            var dsCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = dsCyc
            if (dsCyc < 0.34) {
                var ds1p = dsCyc / 0.34
                res.shiftX = enter * mix(0, 28, Math.sin(Math.PI * ds1p))
                res.liftY = enter * Math.abs(Math.sin(ds1p * Math.PI * 2)) * 16
                res.tilt = enter * Math.sin(ds1p * Math.PI * 2) * 0.075
            } else if (dsCyc < 0.68) {
                var ds2p = (dsCyc - 0.34) / 0.34
                res.liftY = enter * (10 + Math.sin(Math.PI * ds2p) * 34)
                res.shiftX = enter * Math.sin(ds2p * Math.PI * 2) * 16
                res.tilt = enter * Math.cos(ds2p * Math.PI * 2) * 0.065
            } else {
                var ds3p = (dsCyc - 0.68) / 0.32
                res.shiftX = enter * (-16 * Math.sin(Math.PI * ds3p))
                res.liftY = enter * Math.sin(Math.PI * ds3p) * 20
                res.tilt = enter * -0.06 * Math.sin(Math.PI * ds3p)
            }
        } else if (isWuxianglou) {
            // Wuxianglou '千机幻戏' (5.6s): Act 1 牵丝引影摇摆 -> Act 2 幽台起舞凌空 -> Act 3 百戏收幕聚星
            var wxCyc = (actionTime % 5.6) / 5.6
            res.danceMode = 'practice'
            res.dancePhase = wxCyc
            if (wxCyc < 0.34) {
                var wx1p = wxCyc / 0.34
                res.shiftX = enter * Math.sin(wx1p * Math.PI * 2) * 24
                res.liftY = enter * Math.abs(Math.sin(wx1p * Math.PI * 2)) * 16
                res.tilt = enter * Math.sin(wx1p * Math.PI * 2) * 0.08
            } else if (wxCyc < 0.68) {
                var wx2p = (wxCyc - 0.34) / 0.34
                res.liftY = enter * (12 + Math.sin(Math.PI * wx2p) * 34)
                res.shiftX = enter * Math.sin(wx2p * Math.PI * 2) * 14
                res.tilt = enter * Math.cos(wx2p * Math.PI * 2) * 0.07
            } else {
                var wx3p = (wxCyc - 0.68) / 0.32
                if (wx3p < 0.38) {
                    var wxc3 = Rig.smooth(0, 0.38, wx3p)
                    res.shiftX = enter * (-22 * wxc3)
                    res.squash = enter * 0.11 * wxc3
                } else {
                    var wxf3 = (wx3p - 0.38) / 0.62
                    res.shiftX = enter * mix(-22, 0, Rig.smooth(0, 1, wxf3))
                    res.liftY = enter * Math.sin(Math.PI * wxf3) * 22
                    res.tilt = enter * 0.06 * Math.sin(Math.PI * wxf3)
                }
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

function stepChunyangProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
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
    state.chunyangStrokes = []
    var topPassY = Math.max(s.top + 56, crownTop - 26)
    var rh = gripPoint(pose, 'right', cx + 48, feetY - 110)

    if (sim.privacy) {
        docked = true
    } else if (action === 'sleep' || sim.sleep > 0.55) {
        docked = false; tx = cx - 8; ty = s.groundY + 14; ta = 0; front = true
    } else if (action === 'signature') {
        // 纯阳 '万剑归宗'：拔剑入右手划太极 -> 踏剑飞旋御风 -> 腾空召五道剑气天降与八卦光轮阵 -> 凌空归鞘！
        docked = false; directSnap = true
        var sp = clamp(sim.actionTime / durations.signature, 0, 1)
        var bx = backPose ? backPose.x : cx + 22, by = backPose ? backPose.y : 230, ba = backPose ? backPose.angleDeg : 134
        if (sp < 0.20) {
            var u0 = Rig.smooth(0, 0.20, sp)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(bx, rh.x + 26, u0) + a0 * 14
            ty = mix(by, rh.y - 12, u0) - a0 * 24
            ta = mix(ba, -22, u0)
            tScale = mix(1, 0.94, u0); front = u0 > 0.35
            if (u0 > 0.45) {
                pushSpiralArc(state.chunyangStrokes, cx + 10, rh.y - 16, 48, 34, -1.6, -1.6 + u0 * 2.8, '#5eb7d9', '#eefaff', 5.2, 0.85 * a0)
            }
        } else if (sp < 0.56) {
            var u1 = (sp - 0.20) / 0.36
            if (u1 < 0.38) {
                var sw = u1 / 0.38
                var figA = sw * Math.PI * 2
                tx = clamp(rh.x + Math.cos(figA) * 38, 36, 424)
                ty = clamp(rh.y - 10 + Math.sin(figA * 2) * 26, 36, s.groundY - 12)
                ta = -24 + Math.cos(figA) * 52
                tScale = 0.96; front = true
                pushSpiralArc(state.chunyangStrokes, cx, feetY - 118, 96, 48, figA - 1.2, figA + 0.8, '#5eb7d9', '#ffffff', 6.4, 0.90)
                pushRing(state.chunyangStrokes, cx, s.groundY - 2, 74 + sw * 34, 18 + sw * 8, '#7ad1f0', '#eefaff', 3.4, 0.78 * Math.sin(Math.PI * sw), 'rgba(130, 212, 245, 0.14)')
            } else {
                var surfU = (u1 - 0.38) / 0.62
                var orbA = -0.3 + surfU * Math.PI * 2.5
                tx = clamp(cx + Math.cos(orbA) * 118, 36, 424)
                ty = clamp(feetY - 118 + Math.sin(orbA) * 44, 36, s.groundY - 14)
                ta = (orbA + Math.PI * 0.5) * 180 / Math.PI
                tScale = 0.92 + Math.sin(orbA) * 0.12
                front = Math.sin(orbA) >= -0.35
                pushSpiralArc(state.chunyangStrokes, cx, feetY - 118, 122, 46, orbA - 1.4, orbA + 0.3, '#5eb7d9', '#eefaff', 7.2, 0.92)
                pushSpiralArc(state.chunyangStrokes, cx, feetY - 118, 86, 32, orbA + Math.PI - 1.1, orbA + Math.PI + 0.4, '#ffd978', '#ffffff', 4.6, 0.84)
                pushRing(state.chunyangStrokes, cx, s.groundY - 2, 82, 20, '#5eb7d9', '#eefaff', 3.6, 0.78, 'rgba(130, 212, 245, 0.16)')
            }
            if (motion && state.sigWaveIndex < 1) {
                state.sigWaveIndex = 1; state.glintAt = time
                state.spawnDust(cx, s.groundY, time)
            }
        } else if (sp < 0.88) {
            var u2 = (sp - 0.56) / 0.32
            var op2 = 1 - Rig.smooth(0.66, 1.0, u2)
            var reach2 = clamp(u2 * 2.8, 0.15, 1)
            tx = cx + 98
            ty = mix(topPassY + 8, feetY - 82, Rig.smooth(0, 0.40, u2))
            ta = 90 + Math.sin(u2 * Math.PI * 2) * 6
            tScale = 1.02; front = true
            var rainOffsets = [-122, -84, 84, 122]
            for (var ri = 0; ri < rainOffsets.length; ++ri) {
                var bx2 = clX(cx + rainOffsets[ri])
                var topY2 = Math.max(s.top + 30, feetY - 216 + Math.abs(rainOffsets[ri]) * 0.14)
                var botY2 = mix(topY2, s.groundY - 6, reach2)
                pushBeam(state.chunyangStrokes, bx2, topY2, bx2, botY2,
                    (ri === 1 || ri === 2) ? '#ffd978' : '#5eb7d9', '#ffffff', (ri === 1 || ri === 2) ? 8.8 : 6.0, op2 * 0.92)
            }
            pushRing(state.chunyangStrokes, cx, s.groundY - 3, 48 + u2 * 88, 13 + u2 * 22,
                '#5eb7d9', '#ffffff', 5.2, op2 * 0.94, 'rgba(130, 212, 245, 0.24)')
            pushRing(state.chunyangStrokes, cx, s.groundY - 3, 28 + u2 * 56, 8 + u2 * 14,
                '#ffd978', '#fffbe6', 3.4, op2 * 0.88)
            pushStarburst(state.chunyangStrokes, cx, Math.max(78, crownTop - 8), 32 + u2 * 28, 12 + u2 * 10, 8, u2 * 1.4, '#eefaff', 2.8, op2 * 0.90, 'rgba(215, 245, 255, 0.22)')
            if (motion && state.sigWaveIndex < 2) {
                state.sigWaveIndex = 2; state.glintAt = time
                state.spawn({ kind: 'star', x: cx, y: crownTop - 16, vx: 0, vy: -30, size: 4.2, born: time, life: 0.72, color: '#ffd978', accent: '#ffffff' })
            }
        } else {
            var u3 = Rig.smooth(0.88, 1.0, sp)
            tx = mix(cx + 98, bx, u3) + Math.sin(Math.PI * u3) * 24
            ty = mix(feetY - 82, by, u3) - Math.sin(Math.PI * u3) * 18
            ta = mix(90, ba + 360, u3); tScale = mix(1.02, 1, u3); front = u3 < 0.32
        }
    } else if (practicing) {
        // 纯阳 '坐忘剑舞' 3段剑诀：1) 持剑连挽剑花 -> 2) 转身剑气龙卷风绕飞+双太极光环 -> 3) 腾空人剑合一·双翼万剑气柱震地！
        docked = false
        directSnap = kin.dancePhase > 0.04
        var cyc = kin.dancePhase || ((sim.actionTime % 5.6) / 5.6)
        var cycleNum = Math.floor(sim.actionTime / 5.6)
        if (cyc < 0.34) {
            var c1 = cyc / 0.34
            var swAng = c1 * Math.PI * 2
            var outSide = rh.x >= cx ? 1 : -1
            tx = clamp(rh.x + outSide * (30 + Math.cos(swAng) * 18), 44, 416)
            ty = clamp(rh.y - 12 + 24 * Math.sin(swAng * 2), 36, s.groundY - 12)
            ta = (outSide > 0 ? -18 : 198) + Math.sin(swAng) * 48
            tScale = 0.95; front = true
            pushSpiralArc(state.chunyangStrokes, clX(rh.x + outSide * 22), rh.y - 14, 52, 52, swAng - 1.1, swAng + 0.6, '#5eb7d9', '#eefaff', 7.2, 0.90)
            pushRing(state.chunyangStrokes, cx, s.groundY - 2, 66 + Math.sin(c1 * Math.PI) * 28, 16 + Math.sin(c1 * Math.PI) * 7,
                '#7ad1f0', '#ffffff', 3.4, 0.72, 'rgba(130, 212, 245, 0.14)')
            if (motion && state.lastBeatKey !== cycleNum * 10 + 1) {
                state.lastBeatKey = cycleNum * 10 + 1; state.glintAt = time
            }
        } else if (cyc < 0.68) {
            var c2 = (cyc - 0.34) / 0.34
            var th = c2 * Math.PI * 4.5, orx = 144, ory = 46, ocy = feetY - 124
            tx = cx + Math.cos(th) * orx
            ty = ocy + Math.sin(th) * ory
            ta = Math.atan2(Math.cos(th) * ory, -Math.sin(th) * orx) * 180 / Math.PI
            var depthW = Math.sin(th)
            front = depthW >= -0.35
            tScale = 0.90 + depthW * 0.14
            pushSpiralArc(state.chunyangStrokes, cx, ocy, orx, ory, th - 1.2, th + 0.15, '#5eb7d9', '#ffffff', 7.8, 0.94)
            pushSpiralArc(state.chunyangStrokes, cx, ocy, 96, 30, th + Math.PI - 0.9, th + Math.PI + 0.35, '#ffd978', '#fffbe6', 4.8, 0.86)
            pushRing(state.chunyangStrokes, cx, s.groundY - 2, 84 + Math.sin(c2 * Math.PI * 2) * 16, 21,
                '#5eb7d9', '#eefaff', 4.0, 0.82, 'rgba(130, 212, 245, 0.18)')
            if (motion && time - state.trailAt >= 0.085) {
                state.trailAt = time
                state.spawn({
                    kind: Math.random() < 0.4 ? 'star' : 'mote',
                    x: tx, y: ty, vx: (Math.random() - 0.5) * 20, vy: -22,
                    size: 2.5, born: time, life: 0.45, color: front ? '#eefaff' : '#76c6e6', accent: '#ffffff'
                })
            }
        } else {
            var c3 = (cyc - 0.68) / 0.32
            if (c3 < 0.34) {
                var cu = Rig.smooth(0, 0.34, c3)
                tx = mix(cx + 120, cx + 104, cu)
                ty = mix(feetY - 124, topPassY, cu)
                ta = mix(0, 90, cu); tScale = 0.96 + cu * 0.08; front = true
                pushStarburst(state.chunyangStrokes, cx, Math.max(76, crownTop - 10), 32 - cu * 12, 12, 6, cu * 3.0, '#7ad1f0', 2.8, 0.88, 'rgba(130, 212, 245, 0.22)')
                pushRing(state.chunyangStrokes, cx, Math.max(76, crownTop - 10), 30 - cu * 10, 30 - cu * 10, '#ffd978', '#ffffff', 3.0, 0.82)
            } else if (c3 < 0.82) {
                var du = (c3 - 0.34) / 0.48
                var slamU = Rig.smooth(0, 0.32, du)
                var fOp3 = 1 - Rig.smooth(0.65, 1.0, du)
                tx = cx + 104
                ty = mix(topPassY, feetY - 76, slamU)
                ta = 90; tScale = 1.02; front = true
                var bxL = clX(cx - 108), bxL2 = clX(cx - 74), bxR2 = clX(cx + 74), bxR = clX(cx + 108)
                pushBeam(state.chunyangStrokes, bxL2, Math.max(s.top + 32, feetY - 210), bxL2, s.groundY - 4, '#5eb7d9', '#ffffff', 10.5, fOp3 * 0.94)
                pushBeam(state.chunyangStrokes, bxR2, Math.max(s.top + 32, feetY - 210), bxR2, s.groundY - 4, '#5eb7d9', '#ffffff', 10.5, fOp3 * 0.94)
                pushBeam(state.chunyangStrokes, bxL, Math.max(s.top + 46, feetY - 186), bxL, s.groundY - 8, '#ffd978', '#fffbe6', 5.8, fOp3 * 0.84)
                pushBeam(state.chunyangStrokes, bxR, Math.max(s.top + 46, feetY - 186), bxR, s.groundY - 8, '#ffd978', '#fffbe6', 5.8, fOp3 * 0.84)
                pushRing(state.chunyangStrokes, cx, s.groundY - 3, 46 + du * 96, 13 + du * 24, '#5eb7d9', '#ffffff', 5.4, fOp3 * 0.94, 'rgba(130, 212, 245, 0.24)')
                pushRing(state.chunyangStrokes, cx, s.groundY - 3, 26 + du * 56, 8 + du * 14, '#ffd978', '#fffbe6', 3.4, fOp3 * 0.88)
                pushStarburst(state.chunyangStrokes, cx, Math.max(76, crownTop - 10), 30 + du * 28, 12 + du * 8, 8, du * 1.4, '#eefaff', 2.8, fOp3 * 0.90)
                if (motion && state.lastBeatKey !== cycleNum * 10 + 3) {
                    state.lastBeatKey = cycleNum * 10 + 3; state.glintAt = time
                    state.spawnDust(cx, s.groundY, time)
                }
            } else {
                var ru = Rig.smooth(0.82, 1.0, c3)
                tx = mix(cx + 104, rh.x + 28, ru)
                ty = mix(feetY - 76, rh.y - 12, ru)
                ta = mix(90, -18, ru); tScale = 0.95; front = true
            }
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
    var cxp = clX(x), cyp = clY(y)
    var n = buf.length
    if (n === 0 || Math.hypot(cxp - buf[n - 1][0], cyp - buf[n - 1][1]) >= 3.2) {
        buf.push([cxp, cyp])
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
            // 七秀 '剑器浑脱·蝶光绽放'：双剑连手振翅 -> 高速自转双龙卷花瓣光环 -> 冲天交叉霓裳剑舞与八芒蝶光印 -> 回鞘！
            docked = false
            directSnap = true
            var p = kin.dancePhase
            var handSide = isLeft ? 'left' : 'right'
            var hp = gripPoint(pose, handSide, cx + sign * 58, feetY - 112)
            var circCy = 204, circRx = 136, circRy = 142
            var orbStartTh = -Math.PI * 0.5 + (isLeft ? 0 : Math.PI)
            var entryX = cx + Math.cos(orbStartTh) * circRx
            var entryY = circCy + Math.sin(orbStartTh) * circRy
            var entryAng = isLeft ? 0 : 180
            var crossX = cx + sign * 24
            var crossAng = isLeft ? -26 : -154
            var wingX = cx + sign * 124
            var wingY = feetY - 216
            var wingAng = isLeft ? -112 : -68

            if (p < 0.15) {
                var u0 = Rig.smooth(0, 0.15, p)
                var arc0 = Math.sin(Math.PI * u0)
                tx = mix(backPose.x, hp.x + sign * 16, u0) + sign * arc0 * 30
                ty = mix(backPose.y, hp.y - 10, u0) - arc0 * 14
                ta = mix(backPose.angleDeg, (isLeft ? -140 : -40) + sign * 360, u0)
                tScale = mix(1, 0.64, u0)
                tSySign = isLeft ? 1 : -1
                front = u0 > 0.25
            } else if (p < 0.52) {
                var u1 = Rig.smooth(0.15, 0.52, p)
                var th = orbStartTh + u1 * Math.PI * 2.5
                tx = cx + Math.cos(th) * circRx
                ty = circCy + Math.sin(th) * circRy
                var tvx = -Math.sin(th) * circRx
                var tvy = Math.cos(th) * circRy
                ta = Math.atan2(tvy, tvx) * 180 / Math.PI
                tScale = 0.64 + Math.sin(Math.PI * u1) * 0.06
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
                front = true
            } else if (p < 0.65) {
                var u2 = Rig.smooth(0.52, 0.65, p)
                var flankArc = isLeft ? -Math.sin(Math.PI * u2) * 32 : Math.sin(Math.PI * u2) * 122
                tx = mix(entryX, crossX, u2) + flankArc
                ty = mix(entryY, haloY, u2) - Math.sin(Math.PI * u2) * 16
                ta = isLeft ? mix(0, crossAng, u2) : (u2 < 0.5 ? mix(-180, -90, u2 * 2) : mix(-90, crossAng, (u2 - 0.5) * 2))
                tScale = 0.66 + Math.sin(Math.PI * u2) * 0.05
                tSySign = isLeft ? 1 : -1
                front = true
                if (motion && state.qixiuSigStage < 1 && u2 >= 0.72) {
                    state.qixiuSigStage = 1; state.glintAt = time
                    state.spawnButterflyBloom(cx, haloY, time)
                }
            } else if (p < 0.82) {
                var u2b = Rig.smooth(0.65, 0.74, p)
                var pulse = Math.sin(Math.PI * clamp((p - 0.74) / 0.08, 0, 1))
                tx = mix(crossX, wingX, u2b)
                ty = mix(haloY, wingY, u2b) - pulse * 10
                ta = mix(crossAng, wingAng, u2b)
                tScale = 0.66 + pulse * 0.06
                tSySign = isLeft ? -1 : 1
                front = true
                if (motion && state.qixiuSigStage < 2 && p >= 0.70) {
                    state.qixiuSigStage = 2; state.glintAt = time
                    state.spawnButterflyBloom(cx - 134, feetY - 242, time)
                    state.spawnButterflyBloom(cx + 134, feetY - 242, time)
                }
            } else {
                var u3 = Rig.smooth(0.82, 1.0, p)
                var arc3 = Math.sin(Math.PI * u3)
                tx = mix(wingX, backPose.x, u3) + sign * arc3 * 16
                ty = mix(wingY, backPose.y, u3) - arc3 * 18
                ta = mix(wingAng, backPose.angleDeg + sign * 360, u3)
                tScale = mix(0.66, 1, u3)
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
                    ptsTop.push([clX(cx + Math.cos(hTh) * circRx), clY(circCy + Math.sin(hTh) * circRy)])
                    ptsBot.push([clX(cx + Math.cos(hTh + Math.PI) * circRx), clY(circCy + Math.sin(hTh + Math.PI) * circRy)])
                }
                var pathA = pointsToSmoothPath(ptsTop), pathB = pointsToSmoothPath(ptsBot)
                if (pathA) state.qixiuHaloStrokes.push({ d: pathA, color: '#f49cb8', width: 7.5, opacity: 0.54 * hOp })
                if (pathB) state.qixiuHaloStrokes.push({ d: pathB, color: '#d79ff7', width: 6.0, opacity: 0.44 * hOp })
                pushRing(state.qixiuHaloStrokes, cx, s.groundY - 3, 76 + hProgress * 46, 19 + hProgress * 11,
                    '#f49cb8', '#fff4f8', 4.0, 0.74 * hOp, 'rgba(244, 156, 184, 0.16)')
                if (p >= 0.65) {
                    var blU = clamp((p - 0.65) / 0.18, 0, 1)
                    pushStarburst(state.qixiuHaloStrokes, cx, haloY, 34 + blU * 34, 14 + blU * 10, 8, blU * 1.4,
                        '#ffd6eb', 2.8, hOp * 0.90, 'rgba(248, 166, 190, 0.22)')
                    pushRing(state.qixiuHaloStrokes, cx, haloY, 46 + blU * 44, 34 + blU * 32,
                        '#d79ff7', '#fff4f8', 3.4, hOp * 0.84)
                }
            }
        } else if (practicing) {
            // 七秀 '云裳蝶舞' 3段丝绸剑舞：1) 持剑转身甩袖八字舞 -> 2) 霓裳双龙卷环绕莲华光阵 -> 3) 冲天破茧·蝶翼花海绽放！
            docked = false
            var cyc = kin.dancePhase || ((sim.actionTime % 6.0) / 6.0)
            var cycleNum = Math.floor(sim.actionTime / 6.0)
            var hpP = gripPoint(pose, isLeft ? 'left' : 'right', cx + sign * 56, feetY - 112)
            if (cyc < 0.36) {
                var u1 = cyc / 0.36
                var phi1 = u1 * Math.PI * 2
                tx = clamp(hpP.x + sign * (42 + Math.sin(phi1 * 2) * 26), 34, 426)
                ty = clamp(hpP.y - 18 - Math.sin(phi1) * 34, 42, s.groundY - 16)
                ta = (isLeft ? -135 : -45) + Math.sin(phi1 * 2) * 58
                front = true; tScale = 0.62; tSySign = isLeft ? 1 : -1
                if (i === 0) {
                    pushRing(state.qixiuHaloStrokes, cx, s.groundY - 3, 74 + Math.sin(phi1) * 18, 18,
                        '#f49cb8', '#fff4f8', 3.8, 0.72, 'rgba(244, 156, 184, 0.14)')
                }
            } else if (cyc < 0.72) {
                var u2 = (cyc - 0.36) / 0.36
                var th = -Math.PI * 0.25 + u2 * Math.PI * 4.0 + (isLeft ? Math.PI : 0)
                var orx = 138, ory = 42, ocy = feetY - 120
                tx = cx + Math.cos(th) * orx
                ty = ocy + Math.sin(th) * ory
                ta = Math.atan2(Math.cos(th) * ory, -Math.sin(th) * orx) * 180 / Math.PI
                var depth = Math.sin(th)
                front = depth >= -0.35
                tScale = 0.62 + depth * 0.08
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
                if (i === 0) {
                    var op2 = Math.sin(Math.PI * clamp(u2, 0.05, 0.95))
                    pushSpiralArc(state.qixiuHaloStrokes, cx, ocy, orx, ory, th - 1.2, th + 0.2, '#f49cb8', '#fff4f8', 6.8, 0.92 * op2)
                    pushSpiralArc(state.qixiuHaloStrokes, cx, ocy, 92, 28, th + Math.PI - 1.0, th + Math.PI + 0.3, '#d79ff7', '#fff4f8', 5.2, 0.84 * op2)
                    pushRing(state.qixiuHaloStrokes, cx, s.groundY - 3, 86 + Math.sin(u2 * Math.PI * 3) * 18, 22,
                        '#f49cb8', '#ffe9f3', 4.2, 0.84 * op2, 'rgba(244, 156, 184, 0.20)')
                }
            } else {
                var u3 = (cyc - 0.72) / 0.28
                var crossX3 = cx + sign * 24, crossAng3 = isLeft ? -26 : -154
                var wingX3 = cx + sign * 128, wingY3 = feetY - 210, wingAng3 = isLeft ? -112 : -68
                if (u3 < 0.36) {
                    var s3a = Rig.smooth(0, 0.36, u3)
                    tx = mix(wingX3, crossX3, s3a)
                    ty = mix(wingY3, haloY, s3a) - Math.sin(Math.PI * s3a) * 14
                    ta = mix(wingAng3, crossAng3, s3a)
                    tScale = 0.64
                } else if (u3 < 0.70) {
                    var s3b = (u3 - 0.36) / 0.34
                    var hop3 = Math.sin(Math.PI * s3b)
                    tx = crossX3 + sign * hop3 * 10
                    ty = haloY - hop3 * 12
                    ta = crossAng3 - sign * hop3 * 8
                    tScale = 0.66 + hop3 * 0.06
                    if (motion && s3b >= 0.30 && state.qixiuAct3BloomKey !== cycleNum) {
                        state.qixiuAct3BloomKey = cycleNum; state.glintAt = time
                        state.spawnButterflyBloom(cx, haloY, time)
                    }
                } else {
                    var s3c = Rig.smooth(0.70, 1.0, u3)
                    tx = mix(crossX3, hpP.x + sign * 24, s3c)
                    ty = mix(haloY, hpP.y - 16, s3c)
                    ta = mix(crossAng3, isLeft ? -135 : -45, s3c)
                    tScale = mix(0.66, 0.62, s3c)
                }
                tSySign = isLeft ? 1 : -1; front = true
                if (i === 0) {
                    var op3 = 1 - Rig.smooth(0.65, 1.0, u3)
                    pushStarburst(state.qixiuHaloStrokes, cx, haloY, 32 + u3 * 36, 12 + u3 * 12, 8, u3 * 2.2,
                        '#f8a6be', 2.8, op3 * 0.92, 'rgba(248, 166, 190, 0.22)')
                    pushRing(state.qixiuHaloStrokes, cx, s.groundY - 3, 52 + u3 * 72, 14 + u3 * 18,
                        '#d79ff7', '#fff4f8', 4.0, op3 * 0.88, 'rgba(215, 159, 247, 0.16)')
                }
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
        // 少林 '金钟佛光·金刚伏魔'：拔棍入双手 -> 头顶风火轮金钟罩+莲花佛印 -> 腾空跃起双手砸地·金柱贯日三环震波 -> 归位！
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var haloY = Math.max(s.top + 76, crownTop - 20)
        var slamX = cx, slamY = s.groundY - pw * 0.46 * 0.82
        var rhS = gripPoint(pose, 'right', cx + 48, feetY - 112)
        if (p < 0.16) {
            var u0 = Rig.smooth(0, 0.16, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, rhS.x + 12, u0) - a0 * 24
            ty = mix(backPose.y, haloY, u0) - a0 * 14
            ta = mix(backPose.angleDeg, 0 + 360, u0)
            tScale = mix(1, 0.78, u0); front = u0 > 0.26
        } else if (p < 0.52) {
            var u1 = (p - 0.16) / 0.36
            tx = rhS.x * 0.25 + cx * 0.75; ty = haloY
            ta = u1 * 1080
            tScale = 0.78; front = true
            pushSpiralArc(state.shaolinStrokes, cx, haloY, 64, 24, u1 * 10, u1 * 10 + 3.2, '#f5b841', '#fff4cf', 6.8, 0.88)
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
            var u2 = Rig.smooth(0.52, 0.62, p)
            var dropImpact = p >= 0.60 ? Math.sin(Math.PI * clamp((p - 0.60) / 0.08, 0, 1)) : 0
            tx = mix(cx, slamX - 96, u2)
            ty = mix(haloY, slamY, u2) + dropImpact * 5
            ta = mix(180, 90, u2)
            tScale = mix(0.78, 0.84, u2); front = true
            if (motion && state.shaolinSigStage < 1 && p >= 0.60) {
                state.shaolinSigStage = 1; state.glintAt = time
                state.spawnDust(slamX, s.groundY, time)
                state.spawnZenBloom(slamX - 96, s.groundY - 12, time)
                state.spawnZenBloom(cx, crownTop - 18, time)
            }
            if (p >= 0.58) {
                var slU = (p - 0.58) / 0.24
                var slOp = 1 - Rig.smooth(0.45, 1.0, slU)
                pushBeam(state.shaolinStrokes, clX(slamX - 96), Math.max(s.top + 36, feetY - 210), clX(slamX - 96), s.groundY - 4,
                    '#f5b841', '#ffffff', 10.5, slOp * 0.94)
                pushBeam(state.shaolinStrokes, clX(slamX + 96), Math.max(s.top + 48, feetY - 190), clX(slamX + 96), s.groundY - 4,
                    '#ffd86b', '#fffbe6', 7.2, slOp * 0.84)
                pushStarburst(state.shaolinStrokes, slamX, Math.max(82, crownTop - 10), 32 + slU * 26, 13 + slU * 8, 8, slU * 1.4,
                    '#ffd86b', 3.0, slOp * 0.90, 'rgba(255, 216, 107, 0.22)')
            }
        } else {
            var u3 = Rig.smooth(0.82, 1.0, p)
            var a3 = Math.sin(Math.PI * u3)
            tx = mix(slamX - 96, backPose.x, u3) - a3 * 22
            ty = mix(slamY, backPose.y, u3) - a3 * 18
            ta = mix(90, backPose.angleDeg + 360, u3)
            tScale = mix(0.84, 1, u3); front = u3 < 0.28
        }

        if (p >= 0.16 && p < 0.84) {
            var reveal = p < 0.44 ? Rig.smooth(0.16, 0.44, p) : 1
            var fade = p < 0.62 ? 1 : 1 - Rig.smooth(0.62, 0.84, p)
            var expand = p >= 0.60 ? 1 + Rig.smooth(0.60, 0.84, p) * 0.16 : 1
            var topY = Math.max(s.top + 60, haloY + 14)
            var botY = s.groundY - 2
            var maxHalfW = 130 * expand
            var archPts = []
            var samples = 24
            for (var bi = 0; bi <= samples; ++bi) {
                var frac = bi / samples
                var sxn = (frac - 0.5) * 2
                var ax = Math.abs(sxn)
                var domeProfile = 1 - Math.sqrt(Math.max(0, 1 - ax * ax))
                archPts.push([cx + sxn * maxHalfW * (0.94 + 0.06 * domeProfile) * Math.min(1, reveal * 1.15), topY + (botY - topY) * domeProfile * reveal])
            }
            var domeD = pointsToSmoothPath(archPts)
            if (domeD) {
                state.shaolinStrokes.push({ d: domeD, color: '#f5b841', width: 8.4, opacity: 0.46 * fade })
                state.shaolinStrokes.push({ d: domeD, color: '#fff4cf', width: 2.8, opacity: 0.88 * fade })
            }
            if (p >= 0.36) {
                var baseFade = p < 0.62 ? Rig.smooth(0.36, 0.48, p) : fade
                var waveR = 114 * expand
                pushRing(state.shaolinStrokes, cx, s.groundY - 2, waveR, 24 * expand, '#ffd86b', '#fffbe6', 4.8, 0.78 * baseFade, 'rgba(245, 184, 65, 0.18)')
            }
        }
    } else if (practicing) {
        // 少林 '罗汉棍阵·金刚伏魔' 3段武道连招：
        // 1) 贴身左右横扫连击(手联动) -> 2) 自转风火旋风环绕金龙卷 -> 3) 跃起双手力劈华山·金柱光轮震爆！
        docked = false
        var cyc = kin.dancePhase || ((sim.actionTime % 6.0) / 6.0)
        var cycleNum = Math.floor(sim.actionTime / 6.0)
        var rhP = gripPoint(pose, 'right', cx + 48, feetY - 110)
        var lhP = gripPoint(pose, 'left', cx - 48, feetY - 110)
        if (cyc < 0.36) {
            state.shaolinTrail = []
            var u1 = cyc / 0.36
            var beat = Math.floor(u1 * 3)
            var bFrac = (u1 * 3) % 1
            var useR = beat !== 1
            var gp = useR ? rhP : lhP
            var dirS = useR ? 1 : -1
            tx = clamp(gp.x + dirS * 26, 40, 420)
            ty = clamp(gp.y - 12 + (bFrac - 0.5) * 18, 44, s.groundY - 18)
            ta = dirS > 0 ? mix(-42, 48, bFrac) : mix(222, 132, bFrac)
            tScale = 0.80; front = true; directSnap = true
            pushSlashArc(state.shaolinStrokes,
                crescentArcPts(clamp(gp.x + dirS * 16, 62, 398), clamp(gp.y - 8, 56, s.groundY - 24), 68, 66,
                    dirS > 0 ? -1.1 : Math.PI + 1.1, dirS > 0 ? -1.1 + clamp(bFrac * 1.4, 0.2, 1) * 2.2 : Math.PI + 1.1 - clamp(bFrac * 1.4, 0.2, 1) * 2.2, 12),
                '#f5b841', '#fff4cf', 8.5, 3.0, (1 - bFrac * 0.45) * 0.94)
            pushRing(state.shaolinStrokes, gp.x + dirS * 44, gp.y, 12 + bFrac * 24, 12 + bFrac * 24, '#ffd86b', '#ffffff', 2.8, (1 - bFrac) * 0.84)
            if (motion && state.shaolinAct3SlamKey !== cycleNum * 10 + beat) {
                state.shaolinAct3SlamKey = cycleNum * 10 + beat; state.glintAt = time
                state.spawnZenBloom(tx + dirS * 28, ty, time)
            }
        } else if (cyc < 0.72) {
            var u2 = (cyc - 0.36) / 0.36
            var th = -Math.PI * 0.5 + u2 * Math.PI * 4.5
            var orx = 132, ory = 36, ocy = feetY - 108
            tx = cx + Math.cos(th) * orx
            ty = ocy + Math.sin(th) * ory
            ta = Math.atan2(Math.cos(th) * ory, -Math.sin(th) * orx) * 180 / Math.PI
            var depth = Math.sin(th)
            front = depth >= -0.35
            tScale = 0.76 + depth * 0.10
            pushSpiralArc(state.shaolinStrokes, cx, ocy, orx, ory, th - 1.4, th + 0.15, '#f5b841', '#fff5cc', 8.4, 0.94)
            pushSpiralArc(state.shaolinStrokes, cx, haloY + 12, 84, 24, th * 1.3, th * 1.3 + 2.4, '#ffd86b', '#ffffff', 4.6, 0.82)
            pushRing(state.shaolinStrokes, cx, s.groundY - 2, 84 + Math.sin(u2 * Math.PI * 2) * 16, 20, '#f5b841', '#fffbe6', 4.2, 0.82, 'rgba(245, 184, 65, 0.16)')
            if (motion && time - state.trailAt >= 0.065) {
                state.trailAt = time
                state.spawn({
                    kind: Math.random() < 0.45 ? 'star' : 'mote',
                    x: tx, y: ty, vx: (Math.random() - 0.5) * 20, vy: -18,
                    size: 2.3, born: time, life: 0.44, color: '#ffd86b', accent: '#fff4cf'
                })
            }
        } else {
            state.shaolinTrail = []
            var u3 = (cyc - 0.72) / 0.28
            var pX = cx - 96, pGroundY = s.groundY - pw * 0.46 * 0.82
            directSnap = true
            if (u3 < 0.28) {
                var s3a = Rig.smooth(0, 0.28, u3)
                tx = mix(cx - 118, pX, s3a)
                ty = mix(feetY - 120, Math.max(s.top + 68, feetY - 196), s3a)
                ta = mix(72, 90, s3a); tScale = 0.82
            } else if (u3 < 0.44) {
                var s3b = Rig.smooth(0.28, 0.44, u3)
                tx = pX; ty = mix(Math.max(s.top + 68, feetY - 196), pGroundY, s3b)
                ta = 90; tScale = 0.84
            } else if (u3 < 0.84) {
                var imp = u3 < 0.56 ? Math.sin(Math.PI * (u3 - 0.44) / 0.12) * 4 : 0
                tx = pX; ty = pGroundY + imp; ta = 90; tScale = 0.84
            } else {
                var s3c = Rig.smooth(0.84, 1.0, u3)
                tx = mix(pX, rhP.x + 24, s3c); ty = mix(pGroundY, rhP.y - 12, s3c)
                ta = mix(90, -24, s3c); tScale = 0.80
            }
            front = true
            if (motion && u3 >= 0.40 && state.shaolinAct3SlamKey !== cycleNum * 10 + 9) {
                state.shaolinAct3SlamKey = cycleNum * 10 + 9; state.glintAt = time
                state.spawnDust(cx, s.groundY, time)
                state.spawnZenBloom(cx, s.groundY - 12, time)
            }
            if (u3 >= 0.36 && u3 < 0.94) {
                var swU = (u3 - 0.36) / 0.58
                var swOp = 1 - Rig.smooth(0.50, 1.0, swU)
                pushBeam(state.shaolinStrokes, pX, Math.max(s.top + 36, feetY - 210), pX, s.groundY - 4,
                    '#f5b841', '#ffffff', 11.0, swOp * 0.94)
                pushBeam(state.shaolinStrokes, clX(cx + 96), Math.max(s.top + 48, feetY - 190), clX(cx + 96), s.groundY - 4,
                    '#ffd86b', '#fffbe6', 7.2, swOp * 0.84)
                pushRing(state.shaolinStrokes, cx, s.groundY - 3, 46 + swU * 96, 12 + swU * 24,
                    '#f5b841', '#ffffff', 5.2, swOp * 0.92, 'rgba(245, 184, 65, 0.24)')
                pushRing(state.shaolinStrokes, cx, s.groundY - 3, 24 + swU * 58, 7 + swU * 14,
                    '#ffd86b', '#fffbe6', 3.4, swOp * 0.86)
                pushStarburst(state.shaolinStrokes, pX, s.groundY - 18, 34 + swU * 34, 13 + swU * 10, 8, swU * 1.4,
                    '#fff4cf', 2.8, swOp * 0.90)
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
    if (!pts || !pts.length) return
    var cpts = []
    for (var i = 0; i < pts.length; ++i) cpts.push([clX(pts[i][0]), clY(pts[i][1])])
    var d = pointsToSmoothPath(cpts)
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
            // 藏剑 '鹤归孤山·光轮震天'：轻剑旋护、重剑举天蓄势跃起 -> 重剑劈地引爆三重黄金冲击光圈+金光通天柱+八芒星芒 -> 回鞘！
            var p = kin.dancePhase
            var hpL = gripPoint(pose, 'left', cx - 50, feetY - 110)
            var hpR = gripPoint(pose, 'right', cx + 52, feetY - 110)
            if (isLight) {
                if (p < 0.22 || p >= 0.84) {
                    docked = true
                } else {
                    docked = false; directSnap = true
                    var thL = (p - 0.22) * 14
                    tx = p < 0.57 ? hpL.x - 16 + Math.cos(thL) * 16 : cx - 108
                    ty = p < 0.57 ? hpL.y - 10 + Math.sin(thL) * 12 : feetY - 112
                    ta = p < 0.57 ? -152 + Math.sin(thL) * 28 : 148
                    tScale = 0.68; tSySign = 1; front = true
                }
            } else {
                docked = false; directSnap = true
                var slamX = cx + 98, slamY = s.groundY - pw * 0.45 * 0.78
                var drawY = s.groundY - 164
                var apexY0 = Math.max(s.top + 68, (s.groundY - 62) - 194)
                if (p < 0.22) {
                    var u0 = Rig.smooth(0, 0.22, p)
                    var a0 = Math.sin(Math.PI * u0)
                    tx = mix(backPose.x, hpR.x + 28, u0) + a0 * 16
                    ty = mix(backPose.y, drawY, u0) - a0 * 18
                    ta = mix(backPose.angleDeg, -66, u0)
                    tScale = mix(backSc, 0.76, u0); tSySign = -1; front = u0 > 0.48
                } else if (p < 0.48) {
                    var u1 = Rig.smooth(0.22, 0.45, p)
                    var leapArc = Math.sin(Math.PI * clamp((p - 0.22) / 0.26, 0, 1))
                    tx = mix(hpR.x + 28, cx + 112, u1)
                    ty = Math.max(s.top + 68, mix(drawY, feetY - 198, u1))
                    ta = mix(-66, -82, u1)
                    tScale = 0.76 + leapArc * 0.04; tSySign = -1; front = true
                    if (motion && p >= 0.28 && time - state.trailAt >= 0.055) {
                        state.trailAt = time
                        var rCh = ta * Math.PI / 180
                        state.spawn({
                            kind: Math.random() < 0.58 ? 'ginkgo' : 'star',
                            x: tx + Math.cos(rCh) * (pw * 0.42 * tScale) + (Math.random() - 0.5) * 14,
                            y: ty + Math.sin(rCh) * (pw * 0.42 * tScale) + (Math.random() - 0.5) * 14,
                            vx: (Math.random() - 0.5) * 28, vy: -(18 + Math.random() * 20),
                            size: 2.7 + Math.random() * 0.6, born: time, life: 0.58,
                            color: Math.random() < 0.55 ? '#ffd84d' : '#f5a623', accent: '#fffdf2'
                        })
                    }
                } else if (p < 0.84) {
                    if (p < 0.57) {
                        var u2 = Rig.smooth(0.48, 0.57, p)
                        tx = mix(cx + 112, slamX, u2) + Math.sin(Math.PI * u2) * 14
                        ty = mix(apexY0, slamY, u2 * u2)
                        ta = mix(-82, 90, u2)
                        tScale = 0.78; tSySign = -1; front = true
                    } else {
                        var impT = (p - 0.57) / 0.27
                        var decay = Math.max(0, 1 - impT / 0.55)
                        tx = slamX + Math.sin((p - 0.57) * 90) * 2.5 * decay
                        ty = slamY + Math.sin((p - 0.57) * 85) * 4 * decay
                        ta = 90; tScale = 0.80; tSySign = -1; front = true
                    }
                    if (motion && state.cangjianSigStage < 1 && p >= 0.56) {
                        state.cangjianSigStage = 1; state.glintAt = time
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
                    tScale = mix(0.80, backSc, u3); tSySign = backSy; front = u3 < 0.28
                }

                // Airborne golden charge ring + burst
                if (p >= 0.28 && p < 0.48) {
                    var chU = (p - 0.28) / 0.20
                    var chOp = Math.sin(Math.PI * clamp(chU, 0, 1))
                    var chR = 46 - chU * 14
                    var tipCx = clamp(tx + Math.cos(ta * Math.PI / 180) * (pw * 0.25 * tScale), 50, 410)
                    var tipCy = clamp(ty + Math.sin(ta * Math.PI / 180) * (pw * 0.25 * tScale), 50, 380)
                    pushRing(state.cangjianStrokes, tipCx, tipCy, chR, chR, '#ffd84d', '#fffbe6', 4.0, chOp * 0.90, 'rgba(255, 212, 60, 0.20)')
                    pushStarburst(state.cangjianStrokes, tipCx, tipCy, chR * 0.95, 12, 6, chU * 3.0, '#fffbe6', 2.4, chOp * 0.86)
                }
                // Heavy vertical crescent cleave wave (0.48..0.66)
                if (p >= 0.48 && p < 0.66) {
                    var cOp = 1 - Rig.smooth(0.57, 0.66, p)
                    pushSlashArc(state.cangjianStrokes, crescentArcPts(cx + 76, feetY - 138, 86, 114, -1.08, 0.80, 16), '#f5a623', '#fffbe6', 13.5, 4.6, cOp)
                }
                // 鹤归孤山·黄金光圈震天 (upright full-body golden halo + twin ground shockwave rings + flanking sky beams + starburst)
                if (p >= 0.52 && p < 0.86) {
                    var swU = (p - 0.52) / 0.34
                    var swOp = 1 - Rig.smooth(0.66, 1.0, swU)
                    pushBeam(state.cangjianStrokes, slamX, Math.max(s.top + 32, feetY - 216), slamX, s.groundY - 4,
                        '#f5a623', '#ffffff', 11.5, swOp * 0.94)
                    pushBeam(state.cangjianStrokes, clX(cx - 104), Math.max(s.top + 48, feetY - 190), clX(cx - 104), s.groundY - 8,
                        '#ffd84d', '#fffbe6', 7.5, swOp * 0.84)
                    pushRing(state.cangjianStrokes, cx, Math.max(92, feetY - 110), 56 + swU * 76, 56 + swU * 74,
                        '#ffd84d', '#ffffff', 7.2, swOp * 0.96, 'rgba(255, 198, 46, 0.22)')
                    pushRing(state.cangjianStrokes, cx, s.groundY - 3, 56 + swU * 102, 16 + swU * 26,
                        '#f5a623', '#fffbe6', 7.6, swOp * 0.96, 'rgba(255, 186, 38, 0.28)')
                    pushRing(state.cangjianStrokes, slamX, s.groundY - 4, 34 + swU * 72, 11 + swU * 18,
                        '#ffd84d', '#ffffff', 5.2, swOp * 0.92, 'rgba(255, 224, 102, 0.22)')
                    pushStarburst(state.cangjianStrokes, slamX, s.groundY - 18, 40 + swU * 42, 15 + swU * 12, 8, swU * 1.4,
                        '#fffbe6', 3.4, swOp * 0.94, 'rgba(255, 224, 102, 0.26)')
                }
            }
        } else if (practicing) {
            // 藏剑 '风来吴山 & 啸日鹤归' 3段炫技剑舞：
            // Act 1 (0.00..0.36): 轻剑疾风连刺八字斩(手联动) ->
            // Act 2 (0.36..0.70): 重剑高速公转自转'风来吴山'三重黄金龙卷光环阵 ->
            // Act 3 (0.70..1.00): '啸日切剑·鹤归震地' 双剑闪切+跳劈黄金光圈冲击波！
            var cyc = kin.dancePhase || ((sim.actionTime % 6.2) / 6.2)
            var cycleNum = Math.floor(sim.actionTime / 6.2)
            var hpCL = gripPoint(pose, 'left', cx - 50, feetY - 110)
            var hpCR = gripPoint(pose, 'right', cx + 52, feetY - 110)
            if (cyc < 0.36) {
                if (!isLight) {
                    docked = true
                } else {
                    docked = false; directSnap = cyc > 0.03
                    var u1 = cyc / 0.36
                    var beat = Math.floor(u1 * 3)
                    var bF = (u1 * 3) % 1
                    var gpL = beat === 1 ? hpCL : hpCR
                    var dirL = gpL.x >= cx ? 1 : -1
                    tx = clamp(cx + dirL * (86 + Math.sin(bF * Math.PI) * 28), 44, 416)
                    ty = clamp(gpL.y - 12 - (beat === 2 ? 18 : 0) + (bF - 0.5) * 16, 42, s.groundY - 16)
                    ta = dirL > 0 ? mix(-46, 44, bF) : mix(226, 136, bF)
                    tScale = 0.72; tSySign = dirL; front = true
                    pushSlashArc(state.cangjianStrokes,
                        crescentArcPts(clamp(cx + dirL * 78, 66, 394), clamp(ty, 56, 386), 66, 74,
                            dirL > 0 ? -1.05 : Math.PI + 1.05, dirL > 0 ? -1.05 + clamp(bF * 1.4, 0.2, 1) * 2.1 : Math.PI + 1.05 - clamp(bF * 1.4, 0.2, 1) * 2.1, 14),
                        '#ffd84d', '#fffbe6', 8.5, 3.0, 0.94)
                    pushRing(state.cangjianStrokes, clX(cx + dirL * 102), ty, 12 + bF * 22, 12 + bF * 22, '#ffd84d', '#ffffff', 3.0, (1 - bF) * 0.88)
                    if (motion && state.cangjianSlashKey !== cycleNum * 10 + beat) {
                        state.cangjianSlashKey = cycleNum * 10 + beat; state.glintAt = time
                        state.spawnGinkgoBloom(tx + dirL * 20, ty, time)
                    }
                }
            } else if (cyc < 0.70) {
                var u2 = (cyc - 0.36) / 0.34
                var th2 = u2 * Math.PI * 5.0 + (isLight ? Math.PI : 0)
                var orx2 = isLight ? 106 : 140, ory2 = 40, ocy2 = feetY - 114
                docked = false; directSnap = true
                tx = cx + Math.cos(th2) * orx2
                ty = ocy2 + Math.sin(th2) * ory2
                ta = Math.atan2(Math.cos(th2) * ory2, -Math.sin(th2) * orx2) * 180 / Math.PI
                var dw2 = Math.sin(th2)
                front = dw2 >= -0.35
                tScale = (isLight ? 0.68 : 0.78) + dw2 * 0.12
                tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1
                if (!isLight) {
                    pushSpiralArc(state.cangjianStrokes, cx, ocy2, 140, 42, th2 - 1.4, th2 + 0.2, '#f5a623', '#fffbe6', 9.0, 0.96)
                    pushSpiralArc(state.cangjianStrokes, cx, ocy2, 102, 30, th2 + Math.PI - 1.1, th2 + Math.PI + 0.3, '#ffd84d', '#ffffff', 6.0, 0.88)
                    pushRing(state.cangjianStrokes, cx, s.groundY - 2, 92 + Math.sin(u2 * Math.PI * 3) * 18, 22,
                        '#f5a623', '#fffbe6', 5.2, 0.88, 'rgba(255, 212, 60, 0.22)')
                    pushRing(state.cangjianStrokes, cx, feetY - 156, 68, 20, '#ffd84d', '#ffffff', 3.4, 0.80)
                    if (motion && state.cangjianSwitchKey !== cycleNum) {
                        state.cangjianSwitchKey = cycleNum; state.glintAt = time
                        state.spawnGinkgoBloom(cx, feetY - 130, time)
                    }
                }
            } else {
                var u3 = (cyc - 0.70) / 0.30
                if (isLight) {
                    docked = false; directSnap = true
                    tx = mix(cx - 102, backPose.x, Rig.smooth(0.14, 0.38, u3))
                    ty = mix(feetY - 114, backPose.y, Rig.smooth(0.14, 0.38, u3))
                    ta = mix(-146, backPose.angleDeg, Rig.smooth(0.14, 0.38, u3))
                    tScale = 0.66; tSySign = backSy; front = u3 < 0.20
                } else {
                    docked = false; directSnap = true
                    var impX = cx + 98, impY = s.groundY - pw * 0.45 * 0.78
                    if (u3 < 0.26) {
                        var h0 = Rig.smooth(0, 0.26, u3)
                        tx = mix(cx + 120, impX, h0)
                        ty = mix(feetY - 114, Math.max(s.top + 66, feetY - 202), h0)
                        ta = mix(-40, -82, h0); tScale = 0.78; tSySign = -1; front = true
                    } else if (u3 < 0.40) {
                        var h1 = Rig.smooth(0.26, 0.40, u3)
                        tx = impX; ty = mix(Math.max(s.top + 66, feetY - 202), impY, h1 * h1)
                        ta = mix(-82, 90, h1); tScale = 0.80; tSySign = -1; front = true
                    } else if (u3 < 0.86) {
                        tx = impX; ty = impY; ta = 90; tScale = 0.80; tSySign = -1; front = true
                    } else {
                        var h2 = Rig.smooth(0.86, 1.0, u3)
                        tx = mix(impX, cx + 108, h2); ty = mix(impY, feetY - 122, h2)
                        ta = mix(90, -48, h2); tScale = 0.76; tSySign = -1; front = true
                    }
                    if (motion && u3 >= 0.38 && state.cangjianSlashKey !== cycleNum * 10 + 9) {
                        state.cangjianSlashKey = cycleNum * 10 + 9; state.glintAt = time
                        state.spawnDust(impX, s.groundY, time)
                        state.spawnGinkgoBloom(impX, s.groundY - 12, time)
                    }
                    if (u3 >= 0.36 && u3 < 0.96) {
                        var rU = (u3 - 0.36) / 0.60
                        var rOp = 1 - Rig.smooth(0.65, 1.0, rU)
                        pushBeam(state.cangjianStrokes, impX, Math.max(s.top + 32, feetY - 216), impX, s.groundY - 4,
                            '#f5a623', '#ffffff', 12.0, rOp * 0.94)
                        pushRing(state.cangjianStrokes, cx, Math.max(92, feetY - 108), 54 + rU * 74, 54 + rU * 72,
                            '#ffd84d', '#ffffff', 6.8, rOp * 0.94, 'rgba(255, 198, 46, 0.22)')
                        pushRing(state.cangjianStrokes, cx, s.groundY - 3, 52 + rU * 98, 15 + rU * 25,
                            '#f5a623', '#fffbe6', 6.8, rOp * 0.94, 'rgba(255, 196, 45, 0.26)')
                        pushRing(state.cangjianStrokes, impX, s.groundY - 4, 30 + rU * 66, 9 + rU * 16,
                            '#ffd84d', '#ffffff', 4.6, rOp * 0.90)
                        pushStarburst(state.cangjianStrokes, impX, s.groundY - 16, 36 + rU * 38, 14 + rU * 12, 8, rU * 1.4,
                            '#fffbe6', 3.2, rOp * 0.92)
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
        // 天策 '龙牙破阵·烈焰冲锋'：右手持枪连刺火龙锥 -> 腾空回旋火环横扫 -> 跃起震地插枪·冲天烈焰柱与三重炎阵光圈 -> 归鞘！
        docked = false
        directSnap = true
        var p = kin.dancePhase
        var stampX = cx - 116, stampY = s.groundY - pw * 0.46 * 0.84
        var topPassY = Math.max(s.top + 52, crownTop - 28)
        var rhT = gripPoint(pose, 'right', cx + 48, feetY - 112)
        var lhT = gripPoint(pose, 'left', cx - 48, feetY - 112)
        if (p < 0.20) {
            var u0 = Rig.smooth(0, 0.20, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, lhT.x - 36, u0) - a0 * 14
            ty = mix(backPose.y, lhT.y - 6, u0) - a0 * 12
            ta = mix(backPose.angleDeg, -172, u0)
            tScale = mix(backSc, 0.74, u0); tSySign = -1; front = u0 > 0.45
        } else if (p < 0.31) {
            var u1 = (p - 0.20) / 0.11
            var lung1 = Math.sin(Math.PI * clamp(u1 / 0.78, 0, 1))
            tx = clamp(lhT.x - 40 - lung1 * 22, 42, 418)
            ty = lhT.y - 4 - lung1 * 4
            ta = 186; tScale = 0.74; tSySign = -1; front = true
            var spX1 = clamp(tx - 64, 48, 412), tipX1 = Math.max(16, spX1 - 36 * lung1)
            pushBeam(state.tianceStrokes, spX1 + 42, ty + 2, tipX1, ty, '#e04838', '#fff4cf', 10.0, 0.94 * Math.max(0.28, lung1))
            pushRing(state.tianceStrokes, Math.max(44, tipX1 + 12), ty, 12 + 18 * u1, 22 + 18 * u1, '#ff8c38', '#ffe6a3', 3.4, (1 - u1 * 0.5) * 0.88)
            if (motion && state.tianceSigStage < 1 && u1 >= 0.30) {
                state.tianceSigStage = 1; state.glintAt = time
                state.spawnFlameBloom(Math.max(46, tipX1), ty, time)
            }
        } else if (p < 0.42) {
            var u2 = (p - 0.31) / 0.11
            if (u2 < 0.46) {
                var sw = Rig.smooth(0, 0.46, u2)
                tx = mix(cx - 108, cx + 98, sw)
                ty = mix(feetY - 124, topPassY, Math.sin(Math.PI * sw))
                ta = mix(186, 352, sw); tSySign = sw < 0.30 ? -1 : 1
                pushSpiralArc(state.tianceStrokes, cx, feetY - 124, 118, 54, -Math.PI, -Math.PI + sw * Math.PI, '#e04838', '#ffd84d', 7.2, 0.88)
            } else {
                var th2 = (u2 - 0.46) / 0.54
                var lung2 = Math.sin(Math.PI * clamp(th2 / 0.82, 0, 1))
                tx = clamp(rhT.x + 42 + lung2 * 22, 42, 418)
                ty = rhT.y - 4 - lung2 * 4
                ta = -8; tSySign = 1
                var spX2 = clamp(tx + 64, 48, 412), tipX2 = Math.min(444, spX2 + 34 * lung2)
                pushBeam(state.tianceStrokes, spX2 - 42, ty + 2, tipX2, ty - 2, '#e04838', '#fff4cf', 10.0, 0.94 * Math.max(0.28, lung2))
                pushRing(state.tianceStrokes, Math.min(416, tipX2 - 12), ty, 12 + 18 * th2, 22 + 18 * th2, '#ff8c38', '#ffe6a3', 3.4, (1 - th2 * 0.5) * 0.88)
                if (motion && state.tianceSigStage < 2 && th2 >= 0.30) {
                    state.tianceSigStage = 2; state.glintAt = time
                    state.spawnFlameBloom(Math.min(414, tipX2), ty, time)
                }
            }
            tScale = 0.74; front = true
        } else if (p < 0.52) {
            var u3 = Rig.smooth(0.42, 0.52, p)
            var lung3 = Math.sin(Math.PI * clamp(u3 / 0.85, 0, 1))
            tx = rhT.x + 46 + lung3 * 12; ty = rhT.y - 8 - lung3 * 28; ta = mix(-8, -42, u3)
            tScale = 0.76; tSySign = 1; front = true
            pushSlashArc(state.tianceStrokes, crescentArcPts(cx + 82, feetY - 142, 72, 92, -0.95, 0.50, 14),
                '#e04838', '#fff4cf', 9.0, 3.2, (1 - u3 * 0.55) * 0.92)
        } else if (p < 0.84) {
            if (p < 0.62) {
                var u4 = Rig.smooth(0.52, 0.62, p)
                if (u4 < 0.65) {
                    var u4a = u4 / 0.65
                    tx = mix(cx + 104, stampX, u4a); ty = topPassY - Math.sin(Math.PI * u4a) * 6; ta = mix(-42, -168, u4a)
                } else {
                    var u4b = (u4 - 0.65) / 0.35
                    tx = stampX; ty = mix(topPassY, stampY, u4b); ta = mix(-168, -90, u4b)
                }
                tScale = mix(0.76, 0.84, u4); tSySign = -1; front = true
            } else {
                var impT = (p - 0.62) / 0.22
                var decay = Math.max(0, 1 - impT / 0.55)
                tx = stampX; ty = stampY + Math.sin((p - 0.62) * 85) * 3.5 * decay
                ta = -90; tScale = 0.84; tSySign = -1; front = true
                if (motion && state.tianceSigStage < 3 && p >= 0.62) {
                    state.tianceSigStage = 3; state.glintAt = time
                    state.spawnDust(stampX, s.groundY, time); state.spawnDust(cx, s.groundY, time)
                    state.spawnFlameBloom(stampX, stampY - 40, time); state.spawnFlameBloom(cx, crownTop - 8, time)
                }
                var swOp = 1 - Rig.smooth(0.45, 1.0, impT)
                pushBeam(state.tianceStrokes, stampX, Math.max(s.top + 32, feetY - 216), stampX, s.groundY - 4,
                    '#e04838', '#fff4cf', 12.0, swOp * 0.94)
                pushRing(state.tianceStrokes, stampX, s.groundY - 3, 44 + impT * 88, 12 + impT * 22,
                    '#e04838', '#ffe6a3', 5.0, swOp * 0.92, 'rgba(224, 72, 56, 0.24)')
                pushRing(state.tianceStrokes, cx, s.groundY - 3, 36 + impT * 80, 10 + impT * 20,
                    '#ff8c38', '#fffbe6', 4.0, swOp * 0.86)
                pushStarburst(state.tianceStrokes, stampX, s.groundY - 18, 36 + impT * 36, 13 + impT * 11, 8, impT * 1.4,
                    '#ffd84d', 2.8, swOp * 0.90, 'rgba(255, 140, 56, 0.20)')
            }
        } else {
            var u5 = Rig.smooth(0.84, 1.0, p)
            var a5 = Math.sin(Math.PI * u5)
            tx = mix(stampX, backPose.x, u5) - a5 * 18
            ty = mix(stampY, backPose.y, u5) - a5 * 16
            ta = mix(-90, backPose.angleDeg - 360, u5)
            tScale = mix(0.84, backSc, u5); tSySign = backSy; front = u5 < 0.25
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
        var rhP = gripPoint(pose, 'right', cx + 48, feetY - 110)
        var lhP = gripPoint(pose, 'left', cx - 48, feetY - 110)
        if (cyc < 0.36) {
            directSnap = cyc > 0.03
            var u1 = cyc / 0.36
            var beat = Math.floor(u1 * 3)
            var bFrac = (u1 * 3) % 1
            var gp = beat === 1 ? rhP : lhP
            var dirT = gp.x >= cx ? 1 : -1
            var lung = Math.sin(Math.PI * clamp(bFrac / 0.78, 0, 1))
            tx = clamp(cx + dirT * (88 + lung * 28), 44, 416)
            ty = clamp(gp.y - 6 - (beat === 2 ? 14 : 0) - lung * 6, 44, s.groundY - 16)
            ta = dirT > 0 ? (-6 - beat * 4) : (186 - beat * 4)
            tScale = 0.72; tSySign = dirT; front = true
            var tipX = clamp(tx + dirT * 56, 46, 414)
            var endX = clamp(tipX + dirT * (28 + 38 * lung), 18, 442)
            pushBeam(state.tianceStrokes, tx, ty, endX, ty - dirT * 4, '#e04838', '#fff4cf', 9.5, (1 - bFrac * 0.45) * 0.94)
            pushRing(state.tianceStrokes, clX(tipX + dirT * 18), ty, 12 + bFrac * 24, 18 + bFrac * 22, '#ff8c38', '#ffe6a3', 3.2, (1 - bFrac) * 0.88)
            if (motion && bFrac >= 0.24 && state.tianceThrustKey !== cycleNum * 10 + beat) {
                state.tianceThrustKey = cycleNum * 10 + beat; state.glintAt = time
                state.spawnFlameBloom(endX, ty, time)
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
            pushSpiralArc(state.tianceStrokes, cx, ocy, orx, ory, th - 1.4, th + 0.18, '#e04838', '#fff4cf', 8.4, 0.94)
            pushSpiralArc(state.tianceStrokes, cx, Math.max(s.top + 84, crownTop - 16), 86, 24, th * 1.4, th * 1.4 + 2.4, '#ff8c38', '#ffe6a3', 5.0, 0.84)
            pushRing(state.tianceStrokes, cx, s.groundY - 2, 86 + Math.sin(u2 * Math.PI * 2) * 16, 21,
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
                tx = mix(cx + 96, pX, a3)
                ty = mix(feetY - 122, topPassY2, Math.sin(Math.PI * a3))
                ta = mix(-12, -90, a3); tScale = mix(0.72, 0.84, a3); tSySign = -1
            } else if (u3 < 0.84) {
                var impP = Math.sin(Math.PI * clamp((u3 - 0.34) / 0.14, 0, 1)) * 3.5
                tx = pX; ty = pGroundY + impP; ta = -90; tScale = 0.84; tSySign = -1
                if (motion && state.tianceStampKey !== cycleNum) {
                    state.tianceStampKey = cycleNum; state.glintAt = time
                    state.spawnDust(pX, s.groundY, time); state.spawnFlameBloom(pX, pGroundY - 38, time)
                }
                var wU = (u3 - 0.34) / 0.50
                var wOp = 1 - Rig.smooth(0.45, 1.0, wU)
                pushBeam(state.tianceStrokes, pX, Math.max(s.top + 32, feetY - 216), pX, s.groundY - 4,
                    '#e04838', '#fff4cf', 12.0, wOp * 0.94)
                pushRing(state.tianceStrokes, pX, s.groundY - 3, 42 + wU * 88, 11 + wU * 22,
                    '#e04838', '#ffe6a3', 5.0, wOp * 0.92, 'rgba(224, 72, 56, 0.24)')
                pushRing(state.tianceStrokes, cx, s.groundY - 3, 32 + wU * 74, 9 + wU * 18,
                    '#ff8c38', '#fffbe6', 3.8, wOp * 0.86)
                pushStarburst(state.tianceStrokes, pX, s.groundY - 18, 34 + wU * 34, 13 + wU * 10, 8, wU * 1.4,
                    '#ffd84d', 2.8, wOp * 0.90)
            } else {
                var retU = Rig.smooth(0.84, 1.0, u3)
                tx = mix(pX, lhP.x - 38, retU); ty = mix(pGroundY, lhP.y - 6, retU)
                ta = mix(-90, 186, retU); tScale = mix(0.84, 0.72, retU); tSySign = -1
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
        // 长歌 '高山流水·五音音域'：怀抱古琴双翼拂弦 -> 飘升双螺旋翡金音带与绕身音刃环 -> 高潮翠玉光柱+五音音阵光圈+八芒星爆发 -> 归鞘！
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
            tScale = mix(backSc, 0.94, u0); tSySign = 1; front = u0 > 0.42
        } else if (p < 0.56) {
            var u1 = (p - 0.18) / 0.38
            tx = playX; ty = playY + Math.sin(u1 * Math.PI * 6) * 2.5
            ta = -14 + Math.sin(u1 * Math.PI * 4) * 3.5
            tScale = 0.94 + Math.abs(Math.sin(u1 * Math.PI * 3)) * 0.04; tSySign = 1; front = true
            var beatStage = p >= 0.48 ? 3 : p >= 0.36 ? 2 : p >= 0.22 ? 1 : 0
            if (motion && state.changgeSigStage < beatStage) {
                state.changgeSigStage = beatStage; state.glintAt = time
                state.spawnNoteBloom(cx + (beatStage % 2 === 1 ? -76 : 76), feetY - 120, time)
            }
            var wOp = Math.sin(Math.PI * clamp(u1 / 0.95, 0, 1))
            var phaseW = p * Math.PI * 14
            pushSpiralArc(state.changgeStrokes, cx, feetY - 118, 118, 42, phaseW * 0.3, phaseW * 0.3 + 2.6, '#39a38c', '#d8fff4', 6.8, 0.90 * wOp)
            pushSpiralArc(state.changgeStrokes, cx, feetY - 118, 92, 32, phaseW * 0.3 + Math.PI, phaseW * 0.3 + Math.PI + 2.4, '#ffd978', '#ffffff', 4.6, 0.84 * wOp)
            pushRing(state.changgeStrokes, cx, s.groundY - 2, 66 + u1 * 50, 16 + u1 * 12,
                '#39a38c', '#d8fff4', 4.2, 0.82 * wOp, 'rgba(57, 163, 140, 0.18)')
        } else if (p < 0.84) {
            var u2 = (p - 0.56) / 0.28
            var liftKick = Math.sin(Math.PI * clamp(u2 / 0.45, 0, 1)) * 5
            tx = playX; ty = playY - liftKick; ta = -14 - liftKick * 0.8
            tScale = 0.96 + (liftKick > 0 ? 0.04 : 0); tSySign = 1; front = true
            if (motion && state.changgeSigStage < 4 && p >= 0.58) {
                state.changgeSigStage = 4; state.glintAt = time
                state.spawnNoteBloom(cx - 88, feetY - 134, time)
                state.spawnNoteBloom(cx + 88, feetY - 134, time)
                state.spawnNoteBloom(cx, crownTop - 14, time)
            }
            var fOp = 1 - Rig.smooth(0.65, 1.0, u2)
            pushBeam(state.changgeStrokes, clX(cx - 106), Math.max(s.top + 34, feetY - 210), clX(cx - 106), s.groundY - 4,
                '#39a38c', '#d8fff4', 9.5, fOp * 0.92)
            pushBeam(state.changgeStrokes, clX(cx + 106), Math.max(s.top + 34, feetY - 210), clX(cx + 106), s.groundY - 4,
                '#39a38c', '#d8fff4', 9.5, fOp * 0.92)
            pushRing(state.changgeStrokes, cx, s.groundY - 2, 48 + u2 * 88, 13 + u2 * 22,
                '#39a38c', '#ffffff', 5.2, fOp * 0.92, 'rgba(57, 163, 140, 0.22)')
            pushRing(state.changgeStrokes, cx, s.groundY - 2, 26 + u2 * 56, 7 + u2 * 14,
                '#ffd978', '#fffbe6', 3.4, fOp * 0.88)
            pushStarburst(state.changgeStrokes, cx, Math.max(84, crownTop - 10), 30 + u2 * 28, 12 + u2 * 8, 8, u2 * 1.6,
                '#7ee0c8', 2.8, fOp * 0.90, 'rgba(126, 224, 200, 0.20)')
        } else {
            var u3 = Rig.smooth(0.84, 1.0, p)
            var a3 = Math.sin(Math.PI * u3)
            tx = mix(playX, backPose.x, u3) - a3 * 22
            ty = mix(playY, backPose.y, u3) + a3 * 12
            ta = mix(-14, backPose.angleDeg, u3)
            tScale = mix(0.94, backSc, u3); tSySign = backSy; front = u3 < 0.26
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
                pushSlashArc(state.changgeStrokes, rPts, '#39a38c', '#d8fff4', 6.2, 2.4, 0.84 * Math.sin(Math.PI * clamp(g1, 0.05, 0.95)))
            }
            pushRing(state.changgeStrokes, cx, s.groundY - 2, 68 + Math.sin(ph1 * 0.5) * 20, 17,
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
            var op2 = Math.sin(Math.PI * clamp(g2, 0.05, 0.95))
            var ang2 = g2 * Math.PI * 4.5
            pushSpiralArc(state.changgeStrokes, cx, feetY - 120, 134, 42, ang2 - 1.2, ang2 + 0.6, '#39a38c', '#d8fff4', 7.4, 0.92 * op2)
            pushSpiralArc(state.changgeStrokes, cx, feetY - 120, 102, 30, ang2 + Math.PI - 1.0, ang2 + Math.PI + 0.5, '#ffd978', '#fffbe6', 5.0, 0.86 * op2)
            pushRing(state.changgeStrokes, cx, s.groundY - 2, 86 + Math.sin(g2 * Math.PI * 3) * 18, 22,
                '#39a38c', '#d8fff4', 4.6, 0.86 * op2, 'rgba(57, 163, 140, 0.18)')
            pushRing(state.changgeStrokes, cx, feetY - 156, 62, 18, '#7ee0c8', '#ffffff', 3.2, 0.76 * op2)
            var chordSlot = cycleNum * 10 + (g2 >= 0.5 ? 2 : 1)
            if (motion && state.changgeChordKey !== chordSlot) {
                state.changgeChordKey = chordSlot; state.glintAt = time
                state.spawnNoteBloom(cx + (g2 >= 0.5 ? 80 : -80), feetY - 128, time)
            }
        } else {
            var g3 = (cyc - 0.70) / 0.30
            var op3 = 1 - Rig.smooth(0.65, 1.0, g3)
            pushBeam(state.changgeStrokes, clX(cx - 104), Math.max(s.top + 36, feetY - 208), clX(cx - 104), s.groundY - 4,
                '#39a38c', '#d8fff4', 8.8, op3 * 0.90)
            pushBeam(state.changgeStrokes, clX(cx + 104), Math.max(s.top + 36, feetY - 208), clX(cx + 104), s.groundY - 4,
                '#39a38c', '#d8fff4', 8.8, op3 * 0.90)
            pushRing(state.changgeStrokes, cx, s.groundY - 2, 48 + g3 * 84, 12 + g3 * 22,
                '#7ee0c8', '#ffffff', 5.0, op3 * 0.90, 'rgba(126, 224, 200, 0.22)')
            pushRing(state.changgeStrokes, cx, s.groundY - 2, 26 + g3 * 54, 7 + g3 * 14,
                '#ffd978', '#fffbe6', 3.2, op3 * 0.86)
            pushStarburst(state.changgeStrokes, cx, Math.max(82, crownTop - 10), 28 + g3 * 28, 12 + g3 * 8, 8, g3 * 1.5,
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

function stepWuduProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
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
    state.wuduStrokes = []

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
        var lhW = gripPoint(pose, 'left', cx - 64, feetY - 118)
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, lhW.x - 16, u0) - a0 * 18
            ty = mix(backPose.y, lhW.y - 10, u0) + a0 * 8
            ta = mix(backPose.angleDeg, playAng, u0)
            tScale = mix(backSc, playSc, u0); tSySign = 1; front = u0 > 0.42
        } else if (p < 0.56) {
            var u1 = (p - 0.18) / 0.38
            tx = lhW.x - 16 + Math.sin(u1 * Math.PI * 4) * 3
            ty = lhW.y - 10 + Math.sin(u1 * Math.PI * 6) * 2.5
            ta = playAng + Math.sin(u1 * Math.PI * 4) * 5
            tScale = playSc + Math.abs(Math.sin(u1 * Math.PI * 3)) * 0.04; tSySign = 1; front = true
            var stStage = p >= 0.48 ? 3 : p >= 0.36 ? 2 : p >= 0.22 ? 1 : 0
            if (motion && state.wuduSigStage < stStage) {
                state.wuduSigStage = stStage; state.glintAt = time
                state.spawnSpiritButterflies(cx + (stStage % 2 === 1 ? -86 : 86), feetY - 128, time)
            }
            var wOp = Math.sin(Math.PI * clamp(u1 / 0.95, 0, 1))
            var phaseW = p * Math.PI * 12
            pushSpiralArc(state.wuduStrokes, cx, feetY - 118, 122, 44, phaseW * 0.3, phaseW * 0.3 + 2.6, '#8a5de0', '#b9f5ef', 7.0, 0.90 * wOp)
            pushSpiralArc(state.wuduStrokes, cx, feetY - 118, 92, 32, phaseW * 0.3 + Math.PI, phaseW * 0.3 + Math.PI + 2.4, '#3ad0c4', '#f6eeff', 5.2, 0.84 * wOp)
            pushRing(state.wuduStrokes, cx, s.groundY - 2, 66 + u1 * 48, 16 + u1 * 12,
                '#3ad0c4', '#b9f5ef', 4.2, 0.80 * wOp, 'rgba(58, 208, 196, 0.16)')
        } else if (p < 0.84) {
            var u2 = (p - 0.56) / 0.28
            var liftKick = Math.sin(Math.PI * clamp(u2 / 0.45, 0, 1)) * 5
            tx = lhW.x - 16; ty = lhW.y - 10 - liftKick; ta = playAng - liftKick * 0.8
            tScale = playSc + (liftKick > 0 ? 0.05 : 0); tSySign = 1; front = true
            if (motion && state.wuduSigStage < 4 && p >= 0.58) {
                state.wuduSigStage = 4; state.glintAt = time
                state.spawnSpiritButterflies(cx - 90, feetY - 134, time)
                state.spawnSpiritButterflies(cx + 90, feetY - 134, time)
                state.spawnSpiritButterflies(cx, crownTop - 16, time)
            }
            var fOp = 1 - Rig.smooth(0.65, 1.0, u2)
            pushBeam(state.wuduStrokes, clX(cx - 106), Math.max(s.top + 34, feetY - 210), clX(cx - 106), s.groundY - 4,
                '#8a5de0', '#b9f5ef', 9.2, fOp * 0.90)
            pushBeam(state.wuduStrokes, clX(cx + 106), Math.max(s.top + 34, feetY - 210), clX(cx + 106), s.groundY - 4,
                '#3ad0c4', '#f6eeff', 9.2, fOp * 0.90)
            pushRing(state.wuduStrokes, cx, s.groundY - 2, 48 + u2 * 90, 13 + u2 * 22,
                '#8a5de0', '#ffffff', 5.2, fOp * 0.92, 'rgba(138, 93, 224, 0.22)')
            pushRing(state.wuduStrokes, cx, s.groundY - 2, 26 + u2 * 56, 7 + u2 * 14,
                '#3ad0c4', '#b9f5ef', 3.4, fOp * 0.88)
            pushStarburst(state.wuduStrokes, cx, Math.max(84, crownTop - 10), 30 + u2 * 28, 12 + u2 * 8, 8, u2 * 1.5,
                '#e3c9ff', 2.8, fOp * 0.90, 'rgba(138, 93, 224, 0.20)')
        } else {
            var u3 = Rig.smooth(0.84, 1.0, p)
            var a3 = Math.sin(Math.PI * u3)
            tx = mix(lhW.x - 16, backPose.x, u3) - a3 * 22
            ty = mix(lhW.y - 10, backPose.y, u3) + a3 * 12
            ta = mix(playAng, backPose.angleDeg, u3)
            tScale = mix(playSc, backSc, u3); tSySign = backSy; front = u3 < 0.25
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
        var lhP = gripPoint(pose, 'left', cx - 64, feetY - 118)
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
                pushSlashArc(state.wuduStrokes, rPts, '#8a5de0', '#b9f5ef', 6.2, 2.4, 0.84 * Math.sin(Math.PI * clamp(g1, 0.05, 0.95)))
            }
            pushRing(state.wuduStrokes, cx, s.groundY - 2, 66 + Math.sin(ph1 * 0.5) * 18, 16,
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
            var op2 = Math.sin(Math.PI * clamp(g2, 0.05, 0.95))
            var wavePhi = g2 * Math.PI * 4.0
            tx = cx + Math.cos(wavePhi) * 124
            ty = feetY - 122 + Math.sin(wavePhi) * 34
            ta = Math.atan2(Math.cos(wavePhi) * 34, -Math.sin(wavePhi) * 124) * 180 / Math.PI
            tScale = 0.82; tSySign = Math.cos(ta * Math.PI / 180) >= 0 ? 1 : -1; front = Math.sin(wavePhi) >= -0.35
            pushSpiralArc(state.wuduStrokes, cx, feetY - 122, 128, 42, wavePhi - 1.2, wavePhi + 0.5, '#8a5de0', '#b9f5ef', 7.4, 0.92 * op2)
            pushSpiralArc(state.wuduStrokes, cx, feetY - 122, 94, 30, wavePhi + Math.PI - 1.0, wavePhi + Math.PI + 0.5, '#3ad0c4', '#f6eeff', 5.0, 0.86 * op2)
            pushRing(state.wuduStrokes, cx, s.groundY - 2, 86 + Math.sin(g2 * Math.PI * 3) * 18, 22,
                '#8a5de0', '#b9f5ef', 4.6, 0.86 * op2, 'rgba(138, 93, 224, 0.18)')
            var waveSlot = cycleNum * 10 + (g2 >= 0.5 ? 2 : 1)
            if (motion && state.wuduWaveKey !== waveSlot) {
                state.wuduWaveKey = waveSlot; state.glintAt = time
                state.spawnSpiritButterflies(cx + (g2 >= 0.5 ? 84 : -84), feetY - 130, time)
            }
        } else {
            var g3 = (cyc - 0.70) / 0.30
            var tRet = Rig.smooth(0, 0.42, g3)
            tx = mix(cx + 100, lhP.x - 14, tRet)
            ty = mix(feetY - 122, lhP.y - 10, tRet)
            ta = mix(-32, playAng, tRet)
            tScale = mix(0.82, playSc, tRet); tSySign = 1; front = true
            var op3 = 1 - Rig.smooth(0.65, 1.0, g3)
            pushBeam(state.wuduStrokes, clX(cx - 104), Math.max(s.top + 36, feetY - 208), clX(cx - 104), s.groundY - 4,
                '#8a5de0', '#b9f5ef', 8.8, op3 * 0.90)
            pushBeam(state.wuduStrokes, clX(cx + 104), Math.max(s.top + 36, feetY - 208), clX(cx + 104), s.groundY - 4,
                '#3ad0c4', '#f6eeff', 8.8, op3 * 0.90)
            pushRing(state.wuduStrokes, cx, s.groundY - 2, 46 + g3 * 84, 12 + g3 * 22,
                '#3ad0c4', '#ffffff', 5.0, op3 * 0.90, 'rgba(58, 208, 196, 0.22)')
            pushRing(state.wuduStrokes, cx, s.groundY - 2, 26 + g3 * 54, 7 + g3 * 14,
                '#e3c9ff', '#ffffff', 3.2, op3 * 0.86)
            pushStarburst(state.wuduStrokes, cx, Math.max(82, crownTop - 10), 28 + g3 * 28, 12 + g3 * 8, 8, g3 * 1.5,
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

function stepTangmenProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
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
    state.tangmenStrokes = []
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
        var lhM = gripPoint(pose, 'left', cx - 64, feetY - 114)
        var rhM = gripPoint(pose, 'right', cx + 64, feetY - 114)
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            var a0 = Math.sin(Math.PI * u0)
            tx = mix(backPose.x, lhM.x - 36, u0) - a0 * 14
            ty = mix(backPose.y, lhM.y - 6, u0) - a0 * 10
            ta = mix(backPose.angleDeg, -176, u0)
            tScale = mix(backSc, 0.82, u0); tSySign = 1; front = u0 > 0.45
        } else if (p < 0.32) {
            var vSub = ((p - 0.18) / 0.14) * 2
            var vIdx = Math.floor(vSub)
            var vFrac = vSub - vIdx
            var recoil = Math.sin(Math.PI * clamp(vFrac / 0.55, 0, 1))
            tx = clamp(lhM.x - 38 + recoil * 12, 42, 418)
            ty = lhM.y - 6 - vIdx * 10
            ta = 182; tScale = 0.82; tSySign = 1; front = true
            var tipLx = clamp(tx - 44, 40, 420)
            var endLx = Math.max(18, tipLx - (48 + clamp(vFrac * 1.5, 0, 1) * 44))
            pushBeam(state.tangmenStrokes, tipLx, ty, endLx, ty, '#3d998c', '#e8fffb', 8.5, (1 - vFrac * 0.5) * 0.96)
            pushRing(state.tangmenStrokes, tipLx - 4, ty, 10 + vFrac * 16, 16 + vFrac * 18, '#ffd978', '#ffffff', 3.0, (1 - vFrac) * 0.88)
            if (motion && state.tangmenSigStage < vIdx + 1) {
                state.tangmenSigStage = vIdx + 1; state.glintAt = time
                state.spawnBoltSparks(tipLx - 8, ty, time)
            }
        } else if (p < 0.46) {
            var rSub = (p - 0.32) / 0.14
            if (rSub < 0.44) {
                var sw = Rig.smooth(0, 0.44, rSub)
                tx = mix(cx - 108, cx + 108, sw); ty = mix(feetY - 126, topPassY, Math.sin(Math.PI * sw))
                ta = mix(182, 356, sw)
                pushSpiralArc(state.tangmenStrokes, cx, feetY - 130, 114, 48, -Math.PI, -Math.PI + sw * Math.PI, '#3d998c', '#ffd978', 6.4, 0.86)
            } else {
                var rv = (rSub - 0.44) / 0.56
                var recR = Math.sin(Math.PI * clamp(rv / 0.55, 0, 1))
                tx = clamp(rhM.x + 38 - recR * 12, 42, 418); ty = rhM.y - 6; ta = -4
                var tipRx = clamp(tx + 44, 40, 420)
                var endRx = Math.min(442, tipRx + 48 + clamp(rv * 1.5, 0, 1) * 44)
                pushBeam(state.tangmenStrokes, tipRx, ty, endRx, ty, '#3d998c', '#e8fffb', 8.5, (1 - rv * 0.5) * 0.96)
                pushRing(state.tangmenStrokes, tipRx + 4, ty, 10 + rv * 16, 16 + rv * 18, '#ffd978', '#ffffff', 3.0, (1 - rv) * 0.88)
                if (motion && state.tangmenSigStage < 3) {
                    state.tangmenSigStage = 3; state.glintAt = time
                    state.spawnBoltSparks(tipRx + 8, ty, time)
                }
            }
            tScale = 0.82; tSySign = 1; front = true
        } else if (p < 0.84) {
            var bu = (p - 0.46) / 0.38
            tx = rhM.x + 42 - (bu >= 0.24 && bu < 0.74 ? Math.sin(bu * Math.PI * 16) * 4 : 0)
            ty = Math.max(s.top + 66, feetY - 148)
            ta = mix(-4, 42, Rig.smooth(0, 0.24, bu))
            tScale = 0.84; tSySign = 1; front = true
            if (p >= 0.52) {
                var fU = (p - 0.52) / 0.32
                var fOp = 1 - Rig.smooth(0.55, 1.0, fU)
                var fReach = clamp(fU * 2.8, 0.2, 1)
                var originX = clamp(tx + Math.cos(ta * Math.PI / 180) * 36, 40, 420)
                var originY = clamp(ty + Math.sin(ta * Math.PI / 180) * 36, 40, 390)
                var targets = [cx + 68, cx + 96, cx + 124, cx + 152, cx + 180]
                for (var bi = 0; bi < targets.length; ++bi) {
                    var gx = clamp(mix(originX, targets[bi], fReach), 22, 438)
                    var gy = mix(originY, s.groundY - 4, fReach)
                    pushBeam(state.tangmenStrokes, originX, originY, gx, gy,
                        bi % 2 === 0 ? '#3d998c' : '#ffd978', '#e8fffb', bi === 2 ? 7.4 : 5.4, 0.94 * fOp)
                }
                pushRing(state.tangmenStrokes, cx + 124, s.groundY - 3, 30 + fU * 56, 10 + fU * 16,
                    '#3d998c', '#c8fff5', 4.6, 0.88 * fOp, 'rgba(61, 153, 140, 0.20)')
                pushStarburst(state.tangmenStrokes, cx + 124, s.groundY - 14, 24 + fU * 26, 10 + fU * 8, 8, fU * 1.4,
                    '#ffd978', 2.4, 0.86 * fOp)
                if (motion && state.tangmenSigStage < 4) {
                    state.tangmenSigStage = 4; state.glintAt = time
                    state.spawnDust(cx + 124, s.groundY, time)
                    state.spawnBoltSparks(cx + 124, s.groundY - 12, time)
                    state.spawnBoltSparks(originX, originY, time)
                }
            }
        } else {
            var u3 = Rig.smooth(0.84, 1.0, p)
            if (u3 < 0.65) {
                var u3a = u3 / 0.65
                tx = mix(cx + 114, backPose.x, u3a); ty = topPassY - Math.sin(Math.PI * u3a) * 6; ta = mix(42, backPose.angleDeg, u3a)
            } else {
                var u3b = (u3 - 0.65) / 0.35
                tx = backPose.x; ty = mix(topPassY, backPose.y, u3b); ta = backPose.angleDeg
            }
            tScale = mix(0.84, backSc, u3); tSySign = backSy; front = u3 < 0.30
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
        var lhP = gripPoint(pose, 'left', cx - 64, feetY - 114)
        var rhP = gripPoint(pose, 'right', cx + 64, feetY - 114)
        if (cyc < 0.34) {
            var lSub = (cyc / 0.34) * 3
            var lIdx = Math.floor(lSub)
            var lFrac = lSub - lIdx
            var aimOut = lhP.x >= cx ? 1 : -1
            var aimDegs = aimOut > 0 ? [24, -2, -28] : [156, 182, 208]
            var aimDeg = aimDegs[Math.min(2, lIdx)]
            var rad = aimDeg * Math.PI / 180
            var recL = Math.sin(Math.PI * clamp(lFrac / 0.52, 0, 1))
            tx = clamp(cx + aimOut * 96 - Math.cos(rad) * recL * 12, 44, 416)
            ty = lhP.y - 6 - lIdx * 10 - Math.sin(rad) * recL * 10
            ta = aimDeg; tScale = 0.82; tSySign = 1; front = true
            var tipX = clamp(tx + Math.cos(rad) * 38, 40, 420)
            var tipY = clamp(ty + Math.sin(rad) * 38, 36, 400)
            var boltDist = 66 + clamp(lFrac * 1.5, 0, 1) * 66
            for (var bi = 0; bi < 2; ++bi) {
                var r2 = (aimDeg + (bi === 0 ? -4 : 4)) * Math.PI / 180
                var ex = clamp(tipX + Math.cos(r2) * boltDist, 18, 442)
                var ey = clamp(tipY + Math.sin(r2) * boltDist, 26, 410)
                pushBeam(state.tangmenStrokes, tipX, tipY, ex, ey, bi === 0 ? '#3d998c' : '#ffd978', '#e8fffb', 7.4, (1 - lFrac * 0.5) * 0.96)
            }
            var ix = clamp(tipX + Math.cos(rad) * 116, 38, 422)
            var iy = clamp(tipY + Math.sin(rad) * 116, 38, 400)
            pushRing(state.tangmenStrokes, ix, iy, 10 + lFrac * 24, 10 + lFrac * 24, '#c8fff5', '#ffffff', 3.0, (1 - lFrac) * 0.88)
            if (motion && lFrac >= 0.14 && state.tangmenShotKey !== cycleNum * 20 + lIdx) {
                state.tangmenShotKey = cycleNum * 20 + lIdx; state.glintAt = time
                state.spawnBoltSparks(tipX - 4, tipY, time); state.spawnBoltSparks(ix, iy, time)
            }
        } else if (cyc < 0.68) {
            var a2 = (cyc - 0.34) / 0.34
            if (a2 < 0.29) {
                var tw = Rig.smooth(0, 0.29, a2)
                tx = mix(cx - 104, cx + 102, tw)
                ty = mix(feetY - 134, topPassY, Math.sin(Math.PI * tw)) - Math.sin(Math.PI * tw) * 10
                ta = mix(208, 360 + 50, tw); tScale = 0.82; tSySign = 1; front = true
                pushSpiralArc(state.tangmenStrokes, tx, ty, 38, 30, tw * 8, tw * 8 + 2.6, '#3d998c', '#c8fff5', 5.8, Math.sin(Math.PI * tw) * 0.92)
                pushSpiralArc(state.tangmenStrokes, tx, ty, 38, 30, tw * 8 + Math.PI, tw * 8 + Math.PI + 2.6, '#ffd978', '#ffffff', 4.6, Math.sin(Math.PI * tw) * 0.88)
            } else {
                var fAll = (a2 - 0.29) / 0.71
                var bSub = fAll * 2
                var bIdx = Math.floor(bSub)
                var bFrac = bSub - bIdx
                var baseAng = mix(46, 18, fAll)
                var recB = Math.sin(Math.PI * clamp(bFrac / 0.5, 0, 1))
                var br = baseAng * Math.PI / 180
                tx = clamp(rhP.x + 38 - Math.cos(br) * recB * 10, 42, 418)
                ty = Math.max(s.top + 66, rhP.y - 16 - Math.sin(br) * recB * 8)
                ta = baseAng; tScale = 0.82; tSySign = 1; front = true
                var mX = clamp(tx + Math.cos(br) * 38, 40, 420)
                var mY = clamp(ty + Math.sin(br) * 38, 36, 396)
                var fDist = 72 + clamp(bFrac * 1.8, 0, 1) * 78
                var fanOff = [-14, -4, 4, 14]
                var impX = mX, impY = mY
                for (var fi = 0; fi < fanOff.length; ++fi) {
                    var fr = (baseAng + fanOff[fi]) * Math.PI / 180
                    var fx = clamp(mX + Math.cos(fr) * fDist, 18, 442)
                    var fy = clamp(mY + Math.sin(fr) * fDist, 26, s.groundY - 4)
                    if (fi === 1) { impX = clamp(fx, 62, 398); impY = clamp(fy, 60, s.groundY - 12) }
                    pushBeam(state.tangmenStrokes, mX, mY, fx, fy, fi % 2 === 1 ? '#ffd978' : '#3d998c', '#e8fffb', 6.4, (1 - bFrac * 0.5) * 0.94)
                }
                pushRing(state.tangmenStrokes, impX, impY, 16 + bFrac * 28, (16 + bFrac * 28) * 0.42,
                    '#3d998c', '#c8fff5', 3.6, (1 - bFrac) * 0.88, 'rgba(61, 153, 140, 0.16)')
                if (motion && bFrac >= 0.14 && state.tangmenShotKey !== cycleNum * 20 + 5 + bIdx) {
                    state.tangmenShotKey = cycleNum * 20 + 5 + bIdx; state.glintAt = time
                    state.spawnBoltSparks(mX + 4, mY + 4, time); state.spawnBoltSparks(impX, impY, time)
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
                var mzX = clamp(tx + Math.cos(radZ) * 42, 40, 420), mzY = clamp(ty + Math.sin(radZ) * 42, 36, 396)
                var cgR = 26 - zc * 12
                pushSpiralArc(state.tangmenStrokes, mzX, mzY, cgR, cgR, zc * 4.5, zc * 4.5 + 3.2, '#3d998c', '#c8fff5', 5.0, Math.sin(Math.PI * zc) * 0.90)
                var retOp = 0.90 * Math.sin(Math.PI * clamp(zc * 1.15, 0, 1))
                var r1 = 30 - zc * 14, r2 = 18 - zc * 8
                pushRing(state.tangmenStrokes, lockX, lockY, r1, r1, '#3d998c', '#c8fff5', 3.4, retOp)
                pushRing(state.tangmenStrokes, lockX, lockY, r2, r2, '#ffd978', '#ffffff', 2.4, retOp)
                var offT = 28 - zc * 14, tickLen = 10
                state.tangmenStrokes.push(
                    { d: 'M' + lockX.toFixed(1) + ' ' + (lockY - offT - tickLen).toFixed(1) + 'L' + lockX.toFixed(1) + ' ' + (lockY - offT).toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp },
                    { d: 'M' + lockX.toFixed(1) + ' ' + (lockY + offT).toFixed(1) + 'L' + lockX.toFixed(1) + ' ' + (lockY + offT + tickLen).toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp },
                    { d: 'M' + (lockX - offT - tickLen).toFixed(1) + ' ' + lockY.toFixed(1) + 'L' + (lockX - offT).toFixed(1) + ' ' + lockY.toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp },
                    { d: 'M' + (lockX + offT).toFixed(1) + ' ' + lockY.toFixed(1) + 'L' + (lockX + offT + tickLen).toFixed(1) + ' ' + lockY.toFixed(1), color: '#ffd978', width: 2.6, opacity: retOp }
                )
            } else if (zSub < 0.78) {
                var zf = (zSub - 0.41) / 0.37
                var recZ = Math.sin(Math.PI * clamp(zf / 0.48, 0, 1))
                tx = rhP.x + 36 - Math.cos(radZ) * recZ * 16
                ty = rhP.y - 4 - Math.sin(radZ) * recZ * 12
                ta = aimZ; tScale = 0.88; tSySign = 1; front = true
                var tipZ = clamp(tx + Math.cos(radZ) * 42, 40, 420)
                var tipZY = clamp(ty + Math.sin(radZ) * 42, 36, 396)
                var endZ = 442
                var endZY = clamp(tipZY + (endZ - tipZ) * Math.tan(radZ), 26, 408)
                var zOp = 1 - Rig.smooth(0.48, 1.0, zf)
                pushBeam(state.tangmenStrokes, tipZ, tipZY, endZ, endZY, '#ffd978', '#ffffff', 13.5, zOp)
                var pNx = -Math.sin(radZ) * 8, pNy = Math.cos(radZ) * 8
                for (var fl = -1; fl <= 1; fl += 2) {
                    pushBeam(state.tangmenStrokes, tipZ + pNx * fl, clamp(tipZY + pNy * fl, 26, 408),
                        endZ, clamp(endZY + pNy * fl, 26, 408), '#3d998c', '#c8fff5', 4.6, zOp * 0.85)
                }
                var ringTs = [0.20, 0.52, 0.82]
                for (var si = 0; si < ringTs.length; ++si) {
                    var sx = mix(tipZ, endZ, ringTs[si]), sy = mix(tipZY, endZY, ringTs[si])
                    var rS = (12 + si * 7) + zf * 26
                    pushRing(state.tangmenStrokes, sx, sy, rS * 0.44, rS, si === 1 ? '#3d998c' : '#c8fff5', '#ffffff', 3.2, zOp * 0.88)
                }
                pushStarburst(state.tangmenStrokes, lockX, lockY, 22 + zf * 24, 9 + zf * 8, 8, zf * 1.4, '#ffd978', 2.6, zOp * 0.92)
                if (motion && state.tangmenShotKey !== cycleNum * 20 + 15) {
                    state.tangmenShotKey = cycleNum * 20 + 15; state.glintAt = time
                    state.spawnBoltSparks(tipZ + 8, tipZY, time); state.spawnBoltSparks(lockX, lockY, time)
                }
            } else {
                var retU = Rig.smooth(0.78, 1.0, zSub)
                tx = mix(cx + 102, cx - 104, retU)
                ty = mix(feetY - 122, topPassY, Math.sin(Math.PI * retU)) - Math.sin(Math.PI * retU) * 6
                ta = mix(-14, 158, retU); tScale = 0.82; tSySign = 1; front = true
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

function stepMingjiaoProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var parts = kitPropParts(kit)
    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    var results = []
    state.mingjiaoStrokes = []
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
            var rhM = gripPoint(pose, 'right', cx + 54, feetY - 112)
            var lhM = gripPoint(pose, 'left', cx - 54, feetY - 112)
            var hPt = isSun ? rhM : lhM
            if (p < 0.20) {
                var u0 = Rig.smooth(0, 0.20, p)
                var a0 = Math.sin(Math.PI * u0)
                tx = mix(backPose.x, hPt.x + (isSun ? 28 : -28), u0) + (isSun ? 1 : -1) * a0 * 12
                ty = mix(backPose.y, hPt.y - 6, u0) - a0 * 14
                ta = mix(backPose.angleDeg, isSun ? -65 : 245, u0)
                tScale = mix(backSc, 0.90, u0); tSySign = isSun ? 1 : -1; front = u0 > 0.42
            } else if (p < 0.33) {
                var u1 = Rig.smooth(0.20, 0.33, p)
                if (isSun) {
                    tx = rhM.x + 32; ty = rhM.y - 6; ta = mix(-65, 45, u1); tScale = 0.92; tSySign = 1; front = true
                    var arcOp1 = Math.sin(Math.PI * clamp(u1, 0.08, 0.95))
                    pushSlashArc(state.mingjiaoStrokes, crescentArcPts(clamp(rhM.x + 28, 66, 394), clamp(rhM.y - 6, 56, 390), 58, 66, -1.25, -1.25 + clamp(u1 * 1.4, 0.15, 1) * 2.5, 12),
                        '#ff6b2b', '#fff7d6', 8.5, 3.0, arcOp1 * 0.96)
                    pushRing(state.mingjiaoStrokes, rhM.x + 48, rhM.y, 14 + u1 * 24, 14 + u1 * 24, '#ffd95e', '#ffffff', 3.0, arcOp1 * 0.88)
                    if (motion && state.mingjiaoSigStage < 1) {
                        state.mingjiaoSigStage = 1; state.glintAt = time; state.spawnSunMoonSparks(cx + 136, feetY - 122, time)
                    }
                } else {
                    tx = lhM.x - 28; ty = lhM.y - 6; ta = 225; tScale = 0.88; tSySign = -1; front = true
                }
            } else if (p < 0.46) {
                var u2 = Rig.smooth(0.33, 0.46, p)
                if (!isSun) {
                    tx = lhM.x - 32; ty = lhM.y - 6; ta = mix(245, 135, u2); tScale = 0.92; tSySign = -1; front = true
                    var arcOp2 = Math.sin(Math.PI * clamp(u2, 0.08, 0.95))
                    pushSlashArc(state.mingjiaoStrokes, crescentArcPts(clamp(lhM.x - 28, 66, 394), clamp(lhM.y - 6, 56, 390), 58, 66, Math.PI + 1.25, Math.PI + 1.25 - clamp(u2 * 1.4, 0.15, 1) * 2.5, 12),
                        '#38c9e8', '#d8f8ff', 8.5, 3.0, arcOp2 * 0.96)
                    pushRing(state.mingjiaoStrokes, lhM.x - 48, lhM.y, 14 + u2 * 24, 14 + u2 * 24, '#d8f8ff', '#ffffff', 3.0, arcOp2 * 0.88)
                    if (motion && state.mingjiaoSigStage < 2) {
                        state.mingjiaoSigStage = 2; state.glintAt = time; state.spawnSunMoonSparks(cx - 136, feetY - 122, time)
                    }
                } else {
                    tx = rhM.x + 28; ty = rhM.y - 6; ta = -45; tScale = 0.88; tSySign = 1; front = true
                }
            } else if (p < 0.60) {
                var u3 = Rig.smooth(0.46, 0.60, p)
                tx = mix(cx + (isSun ? 98 : -98), cx + (isSun ? 34 : -34), u3)
                ty = mix(feetY - 126, topPassY, u3)
                ta = mix(isSun ? -45 : 225, isSun ? -138 : -42, u3)
                tScale = 0.90; tSySign = isSun ? 1 : -1; front = true
                if (i === 0) {
                    var opOv = Math.sin(Math.PI * clamp(u3, 0.1, 0.95)) * 0.92
                    pushSpiralArc(state.mingjiaoStrokes, cx, topPassY + 8, 56, 22, -2.5, -0.5, '#ff6b2b', '#fff7d6', 6.4, opOv)
                    pushSpiralArc(state.mingjiaoStrokes, cx, topPassY + 8, 46, 18, 0.5, 2.5, '#38c9e8', '#d8f8ff', 6.4, opOv)
                    pushStarburst(state.mingjiaoStrokes, cx, topPassY + 8, 28, 10, 6, u3 * 3.0, '#ffd95e', 2.4, opOv * 0.88)
                }
            } else if (p < 0.84) {
                var u4 = (p - 0.60) / 0.24
                var burstU = Rig.smooth(0, 0.45, u4)
                tx = mix(cx + (isSun ? 34 : -34), cx + (isSun ? 114 : -114), burstU)
                ty = mix(topPassY, feetY - 110, burstU)
                ta = isSun ? mix(-138, 42, burstU) : mix(-42, 138, burstU)
                tScale = 0.94; tSySign = isSun ? 1 : -1; front = true
                if (i === 0) {
                    var xOp = 1 - Rig.smooth(0.68, 1.0, u4)
                    var reachX = clamp(u4 * 2.4, 0.15, 1)
                    pushBeam(state.mingjiaoStrokes, clamp(cx - 116 * reachX, 20, 440), Math.max(36, feetY - 166),
                        clamp(cx + 126 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 46), '#ff6b2b', '#fff7d6', 10.0, 0.96 * xOp)
                    pushBeam(state.mingjiaoStrokes, clamp(cx + 116 * reachX, 20, 440), Math.max(36, feetY - 166),
                        clamp(cx - 126 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 46), '#38c9e8', '#d8f8ff', 10.0, 0.96 * xOp)
                    pushRing(state.mingjiaoStrokes, cx, s.groundY - 3, 46 + u4 * 96, 12 + u4 * 24,
                        '#ff6b2b', '#ffd95e', 5.2, 0.90 * xOp, 'rgba(255, 107, 43, 0.20)')
                    pushRing(state.mingjiaoStrokes, cx, s.groundY - 3, 28 + u4 * 62, 8 + u4 * 16,
                        '#38c9e8', '#ffffff', 3.6, 0.86 * xOp)
                    pushStarburst(state.mingjiaoStrokes, cx, feetY - 104, 34 + u4 * 34, 13 + u4 * 10, 8, u4 * 1.4,
                        '#ffd95e', 2.8, 0.90 * xOp)
                    if (motion && state.mingjiaoSigStage < 3) {
                        state.mingjiaoSigStage = 3; state.glintAt = time
                        state.spawnSunMoonSparks(cx + 110, feetY - 100, time)
                        state.spawnSunMoonSparks(cx - 110, feetY - 100, time)
                    }
                }
            } else {
                var u5 = Rig.smooth(0.84, 1.0, p)
                tx = mix(cx + (isSun ? 114 : -114), backPose.x, u5)
                ty = mix(feetY - 110, backPose.y, u5) - Math.sin(Math.PI * u5) * 16
                ta = mix(isSun ? 42 : 138, backPose.angleDeg + (isSun ? 360 : -360), u5)
                tScale = mix(0.94, backSc, u5); tSySign = backSy; front = u5 < 0.42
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
            var rhP = gripPoint(pose, 'right', cx + 54, feetY - 112)
            var lhP = gripPoint(pose, 'left', cx - 54, feetY - 112)
            if (cyc < 0.34) {
                var lSub = (cyc / 0.34) * 3
                var lIdx = Math.floor(lSub)
                var lFrac = lSub - lIdx
                if (isSun) {
                    var whipOut = Math.sin(Math.PI * clamp(lFrac / 0.85, 0, 1))
                    tx = clamp(rhP.x + 28 + whipOut * 34, 44, 416)
                    ty = rhP.y - (lIdx === 2 ? 24 : 6)
                    ta = mix(-48, 52, Rig.smooth(0, 0.72, lFrac))
                    tScale = 0.92; tSySign = 1; front = true
                    var slx = clamp(rhP.x + 34, 66, 394), sly = clamp(ty, 62, 392)
                    var aS = lIdx === 1 ? 0.95 : -1.05, aC = lIdx === 1 ? -1.05 : 1.05
                    pushSlashArc(state.mingjiaoStrokes, crescentArcPts(slx, sly, 62, 62, aS, aS + (aC - aS) * clamp(lFrac * 1.4, 0.2, 1), 12),
                        '#ff6b2b', '#fff7d6', 8.5, 3.0, (1 - lFrac * 0.5) * 0.96)
                    pushRing(state.mingjiaoStrokes, clamp(slx + 48, 44, 416), sly, 12 + lFrac * 24, 12 + lFrac * 24,
                        '#ffd95e', '#ffffff', 3.0, (1 - lFrac) * 0.88)
                    if (motion && lFrac >= 0.14 && state.mingjiaoShotKey !== cycleNum * 20 + lIdx) {
                        state.mingjiaoShotKey = cycleNum * 20 + lIdx; state.glintAt = time
                        state.spawnSunMoonSparks(clamp(slx + 48, 44, 416), sly, time)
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
                pushSpiralArc(state.mingjiaoStrokes, cx, orbC, 138, 54, orbAng - 0.95, orbAng + 0.15,
                    isSun ? '#ff6b2b' : '#38c9e8', isSun ? '#ffe7a0' : '#d8f8ff', 7.4, 0.94)
                if (i === 0) {
                    pushRing(state.mingjiaoStrokes, cx, s.groundY - 3, 86 + Math.sin(a2 * Math.PI * 3) * 16, 21,
                        '#ff6b2b', '#ffd95e', 4.4, 0.84, 'rgba(255, 107, 43, 0.16)')
                    pushRing(state.mingjiaoStrokes, cx, orbC, 82, 32, '#38c9e8', '#d8f8ff', 3.4, 0.78)
                    var spStep = Math.floor(a2 * 4)
                    if (motion && state.mingjiaoShotKey !== cycleNum * 20 + 6 + spStep) {
                        state.mingjiaoShotKey = cycleNum * 20 + 6 + spStep; state.glintAt = time
                        state.spawnSunMoonSparks(tx, ty, time)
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
                        var emOp = Math.sin(Math.PI * clamp(zc * 1.15, 0, 1)) * 0.92
                        var rEm = 34 - zc * 14
                        pushSpiralArc(state.mingjiaoStrokes, emX, emY, rEm, rEm, -2.2 + zc * 3.0, 0.4 + zc * 3.0, '#ff6b2b', '#fff7d6', 6.0, emOp)
                        pushRing(state.mingjiaoStrokes, emX, emY, rEm + 8, rEm + 8, '#ffd95e', '#ffffff', 2.8, emOp * 0.88)
                        pushRing(state.mingjiaoStrokes, emX, emY, Math.max(8, rEm * 0.5), Math.max(8, rEm * 0.5), '#38c9e8', '#d8f8ff', 2.4, emOp * 0.88)
                    }
                } else if (zSub < 0.78) {
                    var zf = (zSub - 0.38) / 0.40
                    var slashU = Rig.smooth(0, 0.38, zf)
                    tx = cx + (isSun ? mix(80, 118, slashU) : mix(-80, -118, slashU))
                    ty = feetY - 122 + slashU * 14
                    ta = isSun ? mix(-120, 44, slashU) : mix(-60, 136, slashU)
                    tScale = 0.96; tSySign = isSun ? 1 : -1; front = true
                    if (i === 0) {
                        var xOp2 = 1 - Rig.smooth(0.50, 1.0, zf)
                        var rxSpan = clamp(zf * 2.5, 0.18, 1) * 132
                        pushBeam(state.mingjiaoStrokes, clamp(cx - rxSpan, 20, 440), Math.max(36, feetY - 172),
                            clamp(cx + rxSpan + 12, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#ff6b2b', '#fff7d6', 10.5, 0.98 * xOp2)
                        pushBeam(state.mingjiaoStrokes, clamp(cx + rxSpan + 12, 20, 440), Math.max(36, feetY - 172),
                            clamp(cx - rxSpan, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#38c9e8', '#d8f8ff', 10.5, 0.98 * xOp2)
                        pushRing(state.mingjiaoStrokes, cx, s.groundY - 3, 46 + zf * 92, 12 + zf * 24,
                            '#ff6b2b', '#ffd95e', 5.2, 0.90 * xOp2, 'rgba(255, 107, 43, 0.22)')
                        pushRing(state.mingjiaoStrokes, cx, s.groundY - 3, 28 + zf * 58, 8 + zf * 15,
                            '#38c9e8', '#ffffff', 3.4, 0.86 * xOp2)
                        pushStarburst(state.mingjiaoStrokes, cx, feetY - 104, 34 + zf * 36, 13 + zf * 10, 8, zf * 1.4,
                            '#ffd95e', 2.8, 0.92 * xOp2)
                        if (motion && state.mingjiaoShotKey !== cycleNum * 20 + 15) {
                            state.mingjiaoShotKey = cycleNum * 20 + 15; state.glintAt = time
                            state.spawnSunMoonSparks(cx + 114, feetY - 102, time)
                            state.spawnSunMoonSparks(cx - 114, feetY - 102, time)
                        }
                    }
                } else {
                    var retU = Rig.smooth(0.78, 1.0, zSub)
                    tx = mix(cx + (isSun ? 118 : -118), cx + (isSun ? 104 : -104), retU)
                    ty = mix(feetY - 108, feetY - 126, retU) - Math.sin(Math.PI * retU) * 14
                    ta = isSun ? mix(44, -78, retU) : mix(136, 212, retU)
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
            var fp = clamp(sim.actionTime / 0.9, 0, 1)
            var arcF = Math.sin(Math.PI * fp)
            tx = backPose.x + (isSun ? 1 : -1) * arcF * 24
            ty = backPose.y - arcF * 18
            ta = backPose.angleDeg + (isSun ? 1 : -1) * (1 - Rig.smooth(0, 1, fp)) * 360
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

        results.push({
            visible: true, part: part,
            x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale * (slot.scaleYSign || 1),
            front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
            hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
        })
    }
    return results
}

function stepGaibangProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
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
    state.gaibangStrokes = []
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
            tx = mix(backPose.x, cx + 102, u0) + a0 * 14
            ty = mix(backPose.y, feetY - 126, u0) - a0 * 12
            ta = mix(backPose.angleDeg, 55, u0)
            tScale = mix(backSc, 0.88, u0); tSySign = 1; front = u0 > 0.45
        } else if (p < 0.31) {
            var u1 = Rig.smooth(0.18, 0.31, p)
            tx = cx + 102; ty = feetY - 126; ta = mix(55, -75, u1); tScale = 0.88; tSySign = 1; front = true
            var op1 = Math.sin(Math.PI * clamp(u1, 0.08, 0.95))
            pushSlashArc(state.gaibangStrokes,
                crescentArcPts(clamp(cx + 96, 66, 394), clamp(feetY - 126, 62, 392), 56, 56, 0.85, -1.35, 12),
                '#6fa83b', '#e9ffaa', 7.8, 2.6, op1 * 0.94)
            if (motion && state.gaibangSigStage < 1) {
                state.gaibangSigStage = 1; state.glintAt = time
                state.spawnBambooSparks(clamp(cx + 128, 46, 420), feetY - 134, time)
            }
        } else if (p < 0.44) {
            var u2 = Rig.smooth(0.31, 0.44, p)
            if (u2 < 0.38) {
                var sw = u2 / 0.38
                tx = mix(cx + 102, cx - 102, sw)
                ty = mix(feetY - 126, topPassY, Math.sin(Math.PI * sw)) - Math.sin(Math.PI * sw) * 8
                ta = mix(-75, 245, sw)
            } else {
                var swR = (u2 - 0.38) / 0.62
                tx = cx - 102; ty = feetY - 126; ta = mix(245, 125, swR)
                var op2 = Math.sin(Math.PI * clamp(swR, 0.08, 0.95))
                pushSlashArc(state.gaibangStrokes,
                    crescentArcPts(clamp(cx - 96, 66, 394), clamp(feetY - 126, 62, 392), 54, 54, Math.PI + 1.25, Math.PI - 1.15, 12),
                    '#f2b949', '#fff5cc', 7.8, 2.6, op2 * 0.94)
                if (motion && state.gaibangSigStage < 2) {
                    state.gaibangSigStage = 2; state.glintAt = time
                    state.spawnBambooSparks(clamp(cx - 128, 40, 420), feetY - 126, time)
                }
            }
            tScale = 0.88; tSySign = 1; front = true
        } else if (p < 0.58) {
            var u3 = Rig.smooth(0.44, 0.58, p)
            tx = mix(cx - 102, cx, u3)
            ty = mix(feetY - 126, topPassY, u3)
            ta = 125 + u3 * 360
            tScale = 0.88; tSySign = 1; front = true
            pushSlashArc(state.gaibangStrokes, crescentArcPts(cx, topPassY + 6, 62, 24, u3 * 5, u3 * 5 + 3.2, 12),
                '#6fa83b', '#fff5cc', 6.4, 2.2, Math.sin(Math.PI * u3) * 0.90)
        } else if (p < 0.84) {
            var u4 = (p - 0.58) / 0.26
            var thrU = Rig.smooth(0, 0.42, u4)
            tx = mix(cx, clamp(cx + 108, 80, 344), thrU)
            ty = mix(topPassY, feetY - 122, thrU)
            ta = mix(125, -4, thrU)
            tScale = 0.88; tSySign = 1; front = true
            var tipX = tx + Math.cos(-4 * Math.PI / 180) * 52
            var tipY = ty + Math.sin(-4 * Math.PI / 180) * 52
            var reach = clamp(u4 * 2.4, 0.15, 1)
            var endX = clamp(tipX + (444 - tipX) * reach, tipX + 20, 444)
            var endY = clamp(mix(tipY, s.groundY - 22, 0.55), 40, s.groundY - 16)
            var wOp = 1 - Rig.smooth(0.55, 1.0, u4)
            pushSlashArc(state.gaibangStrokes, [
                [clamp(tipX, 16, 444), clamp(tipY, 32, 412)],
                [mix(tipX, endX, 0.28), clamp(tipY - 24, 32, 412)],
                [mix(tipX, endX, 0.56), clamp(mix(tipY, endY, 0.55) + 20, 32, 412)],
                [mix(tipX, endX, 0.82), clamp(mix(tipY, endY, 0.82) - 18, 32, 412)],
                [endX, endY]
            ], '#f2b949', '#fffbe0', 11.5, 4.0, wOp * 0.96)
            for (var co = -1; co <= 1; co += 2) {
                pushSlashArc(state.gaibangStrokes, [
                    [clamp(tipX, 16, 444), clamp(tipY + co * 10, 32, 412)],
                    [mix(tipX, endX, 0.35), clamp(mix(tipY, endY, 0.35) + co * 20, 32, 412)],
                    [mix(tipX, endX, 0.70), clamp(mix(tipY, endY, 0.70) - co * 20, 32, 412)],
                    [endX, clamp(endY + co * 8, 32, 412)]
                ], '#6fa83b', '#e9ffaa', 5.2, 2.0, wOp * 0.84)
            }
            var shockCx = clamp(cx + 60, 160, 300)
            for (var wi = 0; wi < 2; ++wi) {
                var rxW = clamp((42 + wi * 24) + u4 * 62, 20, 140)
                var wd = pointsToSmoothPath(crescentArcPts(shockCx, s.groundY - 4, rxW, rxW * 0.24, 0, Math.PI * 2, 20))
                if (wd) state.gaibangStrokes.push({ d: wd, color: wi === 0 ? '#f2b949' : '#6fa83b', width: wi === 0 ? 4.8 : 2.6, opacity: 0.84 * wOp })
            }
            if (motion && state.gaibangSigStage < 3) {
                state.gaibangSigStage = 3; state.glintAt = time
                state.spawnBambooSparks(clamp(tipX + 12, 40, 420), tipY, time)
                state.spawnBambooSparks(clamp(endX - 18, 40, 420), endY, time)
            }
        } else {
            var u5 = Rig.smooth(0.84, 1.0, p)
            tx = mix(clamp(cx + 104, 80, 368), backPose.x, u5)
            ty = mix(feetY - 118, backPose.y, u5) - Math.sin(Math.PI * u5) * 16
            ta = mix(18, backPose.angleDeg + 360, u5)
            tScale = mix(0.90, backSc, u5); tSySign = backSy; front = u5 < 0.42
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
            ta = mix(starts[Math.min(2, lIdx)], ends[Math.min(2, lIdx)], su)
            tScale = 0.88; tSySign = dir; front = true
            var aS = (starts[Math.min(2, lIdx)] - dir * 8) * Math.PI / 180
            var aC = aS + dir * clamp(su * 1.15, 0.14, 1.05) * 1.55
            var sOp = (1 - Rig.smooth(0.55, 1.0, lFrac)) * 0.94
            var slx = clamp(cx + dir * 98, 66, 394), sly = clamp(feetY - 124, 62, 392)
            pushSlashArc(state.gaibangStrokes, crescentArcPts(slx, sly, 56, 58, aS, aC, 12),
                '#6fa83b', '#e9ffaa', 8.2, 2.8, sOp)
            pushSlashArc(state.gaibangStrokes, crescentArcPts(slx, sly, 40, 42, aS + dir * 0.12, aC, 10),
                '#f2b949', '#fff5cc', 5.0, 2.0, sOp * 0.88)
            var sxSpot = clamp(slx + Math.cos((aS + aC) * 0.5) * 54, 46, 414)
            var sySpot = clamp(sly + Math.sin((aS + aC) * 0.5) * 54, 46, 396)
            var rImp = 10 + lFrac * 22
            var idG = pointsToSmoothPath(crescentArcPts(sxSpot, sySpot, rImp, rImp, 0, Math.PI * 2, 14))
            if (idG) state.gaibangStrokes.push({ d: idG, color: '#fff5cc', width: 2.4, opacity: sOp * 0.82 })
            if (motion && lFrac >= 0.14 && state.gaibangShotKey !== cycleNum * 20 + lIdx) {
                state.gaibangShotKey = cycleNum * 20 + lIdx; state.glintAt = time
                state.spawnBambooSparks(sxSpot, sySpot, time)
            }
        } else if (cyc < 0.68) {
            var a2 = (cyc - 0.34) / 0.34
            var cyY = Math.max(s.top + 56, topPassY + 8)
            tx = cx; ty = cyY; ta = a2 * 1080; tScale = 0.88; tSySign = 1; front = true
            var spinAng = a2 * Math.PI * 6
            pushSlashArc(state.gaibangStrokes, crescentArcPts(cx, cyY, 74, 26, spinAng, spinAng + 2.6, 12),
                '#6fa83b', '#e9ffaa', 6.8, 2.4, 0.92)
            pushSlashArc(state.gaibangStrokes, crescentArcPts(cx, cyY, 74, 26, spinAng + Math.PI, spinAng + Math.PI + 2.6, 12),
                '#f2b949', '#fff5cc', 6.2, 2.2, 0.88)
            for (var sp = 0; sp < 2; ++sp) {
                var ribPts = []
                for (var k2 = 0; k2 <= 8; ++k2) {
                    var fk = k2 / 8
                    var angR = spinAng * 0.6 + sp * Math.PI + fk * 4.2
                    ribPts.push([clamp(cx + Math.cos(angR) * mix(66, 38, fk), 24, 436), clamp(mix(s.groundY - 14, cyY + 18, fk), 40, 412)])
                }
                pushSlashArc(state.gaibangStrokes, ribPts, sp === 0 ? '#6fa83b' : '#f2b949', '#fffbe0', 4.6, 1.8, 0.78)
            }
            var spStep = Math.floor(a2 * 4)
            if (motion && state.gaibangShotKey !== cycleNum * 20 + 6 + spStep) {
                state.gaibangShotKey = cycleNum * 20 + 6 + spStep; state.glintAt = time
                state.spawnBambooSparks(cx + Math.cos(spinAng) * 58, cyY + 8, time)
            }
        } else {
            var zSub = (cyc - 0.68) / 0.32
            if (zSub < 0.38) {
                var zc = Rig.smooth(0, 0.38, zSub)
                tx = cx + 98; ty = feetY - 146; ta = -62; tScale = 0.86 + zc * 0.06; tSySign = 1; front = true
                var sigX = clamp(cx + 124, 60, 400), sigY = Math.max(s.top + 66, feetY - 186)
                var rEm = 34 - zc * 14
                var emOp = Math.sin(Math.PI * clamp(zc * 1.15, 0, 1)) * 0.92
                pushSlashArc(state.gaibangStrokes, crescentArcPts(sigX, sigY, rEm, rEm, zc * 4.0, zc * 4.0 + 3.2, 12),
                    '#6fa83b', '#e9ffaa', 5.8, 2.2, emOp)
                var cr1 = pointsToSmoothPath(crescentArcPts(sigX, sigY, rEm + 8, rEm + 8, 0, Math.PI * 2, 16))
                var cr2 = pointsToSmoothPath(crescentArcPts(sigX, sigY, Math.max(8, rEm * 0.5), Math.max(8, rEm * 0.5), 0, Math.PI * 2, 14))
                if (cr1) state.gaibangStrokes.push({ d: cr1, color: '#f2b949', width: 2.2, opacity: emOp * 0.85 })
                if (cr2) state.gaibangStrokes.push({ d: cr2, color: '#6fa83b', width: 2.0, opacity: emOp * 0.85 })
            } else if (zSub < 0.78) {
                var zf = (zSub - 0.38) / 0.40
                var slamU = Rig.smooth(0, 0.35, zf)
                tx = cx + 114; ty = mix(feetY - 146, s.groundY - pw * 0.38, slamU); ta = mix(-62, 78, slamU)
                tScale = 0.90; tSySign = 1; front = true
                var bOp = 1 - Rig.smooth(0.50, 1.0, zf)
                var ox = clamp(cx + 104, 54, 396), oy = s.groundY - 8
                var rayReach = clamp(zf * 2.5, 0.18, 1)
                var rays = [
                    [clamp(ox - 120 * rayReach, 16, 444), Math.max(40, oy - 22)],
                    [clamp(ox + 44 * rayReach, 16, 444), Math.max(40, oy - 110 * rayReach)],
                    [clamp(ox + 96 * rayReach, 16, 444), Math.max(40, oy - 24)]
                ]
                for (var ri = 0; ri < rays.length; ++ri) {
                    pushSlashArc(state.gaibangStrokes, [
                        [ox, oy],
                        [mix(ox, rays[ri][0], 0.5), mix(oy, rays[ri][1], 0.5)],
                        [rays[ri][0], rays[ri][1]]
                    ], ri === 1 ? '#f2b949' : '#6fa83b', '#fffbe0', 7.6, 2.6, bOp * 0.94)
                }
                var gCx = clamp(cx + 60, 150, 308)
                for (var wi2 = 0; wi2 < 2; ++wi2) {
                    var rxG = clamp(44 + wi2 * 24 + zf * 58, 20, 142)
                    var gd = pointsToSmoothPath(crescentArcPts(gCx, s.groundY - 4, rxG, rxG * 0.24, 0, Math.PI * 2, 20))
                    if (gd) state.gaibangStrokes.push({ d: gd, color: wi2 === 0 ? '#6fa83b' : '#f2b949', width: wi2 === 0 ? 4.8 : 2.6, opacity: 0.85 * bOp })
                }
                if (motion && state.gaibangShotKey !== cycleNum * 20 + 15) {
                    state.gaibangShotKey = cycleNum * 20 + 15; state.glintAt = time
                    state.spawnDust(ox, s.groundY, time)
                    state.spawnBambooSparks(ox, oy - 16, time)
                }
            } else {
                var retU = Rig.smooth(0.78, 1.0, zSub)
                tx = mix(cx + 104, cx + 102, retU)
                ty = mix(s.groundY - pw * 0.38, feetY - 126, retU) - Math.sin(Math.PI * retU) * 14
                ta = mix(78, -72, retU); tScale = 0.88; tSySign = 1; front = true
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

function stepLingxuegeProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var parts = kitPropParts(kit)
    var gAge = time - state.glintAt
    var glint = motion && gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
    var results = []
    state.lingxuegeStrokes = []
    var topPassY = Math.max(s.top + 54, crownTop - 28)
    var showChain = false
    var chainTaut = false
    var chainGlowing = false

    for (var i = 0; i < 2; ++i) {
        var part = parts[Math.min(i, parts.length - 1)]
        var pr = art.rects[part]
        var pw = pr[2] * art.scale, ph = pr[3] * art.scale
        var slot = state.propSlots[i]
        var backPose = backPoses[i] || backPoses[0]
        var backSc = backPose ? backPose.scaleX : 0.92
        var backSy = backPose ? (backPose.scaleY / (backSc || 1)) : (i === 0 ? -1 : 1)
        if (!slot.init && backPose) {
            slot.init = true
            slot.x = backPose.x; slot.y = backPose.y; slot.angle = backPose.angleDeg
            slot.scale = backSc; slot.scaleYSign = backSy
        }
        var isRight = i === 0
        var docked = true
        var tx = backPose ? backPose.x : (cx + (isRight ? 46 : -46))
        var ty = backPose ? backPose.y : 220
        var ta = backPose ? backPose.angleDeg : (isRight ? 134 : 46)
        var tScale = backSc, tSySign = backSy, front = false, directSnap = false

        if (sim.privacy) {
            docked = true
        } else if (action === 'sleep' || sim.sleep > 0.55) {
            docked = false
            if (isRight) { tx = cx + 112; ty = s.groundY - 5; ta = 188; tSySign = -1 }
            else { tx = cx - 112; ty = s.groundY - 5; ta = -8; tSySign = 1 }
            tScale = 0.78; front = true
        } else if (action === 'signature') {
            // 凌雪阁 '乱天狼·绯链双绝'：双菱链刃出手连鞭穿刺 -> 腾空红链交织锁定 -> 绯银十字天狼斩+八芒印震地 -> 归鞘！
            docked = false
            directSnap = true
            var p = kin.dancePhase
            var rhL = gripPoint(pose, 'right', cx + 52, feetY - 112)
            var lhL = gripPoint(pose, 'left', cx - 52, feetY - 112)
            var gPt = isRight ? rhL : lhL
            showChain = p >= 0.12 && p < 0.88
            if (p < 0.18) {
                var u0 = Rig.smooth(0, 0.18, p)
                var a0 = Math.sin(Math.PI * u0)
                tx = mix(backPose.x, gPt.x + (isRight ? 28 : -28), u0) + (isRight ? 1 : -1) * a0 * 12
                ty = mix(backPose.y, gPt.y - 6, u0) - a0 * 12
                ta = mix(backPose.angleDeg, isRight ? -25 : 205, u0)
                tScale = mix(backSc, 0.92, u0); tSySign = isRight ? 1 : -1; front = u0 > 0.42
            } else if (p < 0.32) {
                var u1 = Rig.smooth(0.18, 0.32, p)
                chainTaut = true; chainGlowing = true
                if (isRight) {
                    var whip1 = Math.sin(Math.PI * u1)
                    tx = clamp(rhL.x + 32 + whip1 * 48, 44, 416); ty = rhL.y - 6 + Math.sin(u1 * Math.PI) * 8; ta = mix(-25, 25, u1)
                    tScale = 0.94; tSySign = 1; front = true
                    pushBeam(state.lingxuegeStrokes, rhL.x + 12, rhL.y - 6, clamp(tx + 28, 40, 424), ty, '#e63946', '#fff0f2', 8.0, 0.92)
                    pushRing(state.lingxuegeStrokes, clamp(tx + 20, 44, 416), ty, 12 + u1 * 22, 12 + u1 * 22, '#e63946', '#ffffff', 3.0, Math.sin(Math.PI * u1) * 0.90)
                    if (motion && state.lingxuegeSigStage < 1) {
                        state.lingxuegeSigStage = 1; state.glintAt = time
                        state.spawnCrimsonSnowSparks(clamp(cx + 148, 46, 420), feetY - 124, time)
                    }
                } else {
                    tx = lhL.x - 24; ty = lhL.y - 4; ta = 196; tScale = 0.90; tSySign = -1; front = true
                }
            } else if (p < 0.46) {
                var u2 = Rig.smooth(0.32, 0.46, p)
                chainTaut = true; chainGlowing = true
                if (!isRight) {
                    var whip2 = Math.sin(Math.PI * u2)
                    tx = clamp(lhL.x - 32 - whip2 * 48, 44, 416); ty = lhL.y - 6 + Math.sin(u2 * Math.PI) * 8; ta = mix(205, 155, u2)
                    tScale = 0.94; tSySign = -1; front = true
                    pushBeam(state.lingxuegeStrokes, lhL.x - 12, lhL.y - 6, clamp(tx - 28, 36, 420), ty, '#dce3ec', '#e63946', 8.0, 0.92)
                    pushRing(state.lingxuegeStrokes, clamp(tx - 20, 44, 416), ty, 12 + u2 * 22, 12 + u2 * 22, '#dce3ec', '#e63946', 3.0, Math.sin(Math.PI * u2) * 0.90)
                    if (motion && state.lingxuegeSigStage < 2) {
                        state.lingxuegeSigStage = 2; state.glintAt = time
                        state.spawnCrimsonSnowSparks(clamp(cx - 148, 40, 420), feetY - 124, time)
                    }
                } else {
                    tx = rhL.x + 24; ty = rhL.y - 4; ta = -16; tScale = 0.90; tSySign = 1; front = true
                }
            } else if (p < 0.60) {
                var u3 = Rig.smooth(0.46, 0.60, p)
                tx = mix(cx + (isRight ? 94 : -106), cx + (isRight ? 36 : -36), u3)
                ty = mix(feetY - 126, topPassY, u3)
                ta = mix(isRight ? -16 : 196, isRight ? -136 : -44, u3)
                tScale = 0.92; tSySign = isRight ? 1 : -1; front = true
                if (i === 0) {
                    var opOv = Math.sin(Math.PI * clamp(u3, 0.1, 0.95)) * 0.92
                    pushSpiralArc(state.lingxuegeStrokes, cx, topPassY + 8, 56, 22, -2.5, -0.5, '#e63946', '#fff0f2', 6.4, opOv)
                    pushSpiralArc(state.lingxuegeStrokes, cx, topPassY + 8, 46, 18, 0.5, 2.5, '#dce3ec', '#ffffff', 6.0, opOv)
                    pushStarburst(state.lingxuegeStrokes, cx, topPassY + 8, 28, 10, 6, u3 * 3.0, '#e63946', 2.4, opOv * 0.88)
                }
            } else if (p < 0.84) {
                var u4 = (p - 0.60) / 0.24
                var burstU = Rig.smooth(0, 0.45, u4)
                chainTaut = true; chainGlowing = true
                tx = mix(cx + (isRight ? 36 : -36), cx + (isRight ? 124 : -124), burstU)
                ty = mix(topPassY, feetY - 112, burstU)
                ta = isRight ? mix(-136, 42, burstU) : mix(-44, 138, burstU)
                tScale = 0.94; tSySign = isRight ? 1 : -1; front = true
                if (i === 0) {
                    var xOp = 1 - Rig.smooth(0.68, 1.0, u4)
                    var reachX = clamp(u4 * 2.4, 0.15, 1)
                    pushBeam(state.lingxuegeStrokes, clamp(cx - 122 * reachX, 20, 440), Math.max(36, feetY - 168),
                        clamp(cx + 128 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 44), '#e63946', '#fff0f2', 9.6, 0.96 * xOp)
                    pushBeam(state.lingxuegeStrokes, clamp(cx + 122 * reachX, 20, 440), Math.max(36, feetY - 168),
                        clamp(cx - 128 * reachX, 20, 440), Math.min(s.groundY - 6, feetY - 44), '#dce3ec', '#e63946', 9.2, 0.94 * xOp)
                    pushRing(state.lingxuegeStrokes, cx, s.groundY - 3, 46 + u4 * 96, 12 + u4 * 24,
                        '#e63946', '#fff0f2', 5.0, 0.90 * xOp, 'rgba(230, 57, 70, 0.20)')
                    pushRing(state.lingxuegeStrokes, cx, s.groundY - 3, 28 + u4 * 60, 8 + u4 * 15,
                        '#dce3ec', '#ffffff', 3.4, 0.86 * xOp)
                    pushStarburst(state.lingxuegeStrokes, cx, feetY - 104, 34 + u4 * 34, 13 + u4 * 10, 8, u4 * 1.4,
                        '#ffd6da', 2.8, 0.90 * xOp)
                    if (motion && state.lingxuegeSigStage < 3) {
                        state.lingxuegeSigStage = 3; state.glintAt = time
                        state.spawnCrimsonSnowSparks(cx + 114, feetY - 102, time)
                        state.spawnCrimsonSnowSparks(cx - 114, feetY - 102, time)
                    }
                }
            } else {
                var u5 = Rig.smooth(0.84, 1.0, p)
                tx = mix(cx + (isRight ? 124 : -124), backPose.x, u5)
                ty = mix(feetY - 112, backPose.y, u5) - Math.sin(Math.PI * u5) * 16
                ta = mix(isRight ? 42 : 138, backPose.angleDeg + (isRight ? 360 : -360), u5)
                tScale = mix(0.94, backSc, u5); tSySign = backSy; front = u5 < 0.42
            }
        } else if (practicing) {
            // 凌雪阁 '斩无常·隐链追魂' 3段链刃绝杀：
            // Act 1 (0.00..0.34): 左右双链刃连手疾甩穿刺+绯白激波光环(手联动) ->
            // Act 2 (0.34..0.68): 自转高空双链螺旋狂飙绕阵+地面血月光环 ->
            // Act 3 (0.68..1.00): 死神星轮锁定 -> 凌空处决十字银绯斩+三重阵环！
            docked = false
            directSnap = kin.dancePhase > 0.04
            showChain = true
            var cyc = kin.dancePhase || ((sim.actionTime % 5.6) / 5.6)
            var cycleNum = Math.floor(sim.actionTime / 5.6)
            var rhLP = gripPoint(pose, 'right', cx + 52, feetY - 112)
            var lhLP = gripPoint(pose, 'left', cx - 52, feetY - 112)
            if (cyc < 0.34) {
                var lSub = (cyc / 0.34) * 3
                var lIdx = Math.floor(lSub)
                var lFrac = lSub - lIdx
                var activeRight = lIdx !== 1
                var dir = activeRight ? 1 : -1
                var gP = activeRight ? rhLP : lhLP
                chainTaut = true; chainGlowing = true
                if (isRight === activeRight) {
                    var whipOut = Math.sin(Math.PI * clamp(lFrac / 0.85, 0, 1))
                    tx = clamp(gP.x + dir * (36 + whipOut * 56), 44, 416)
                    ty = gP.y - (lIdx === 2 ? 24 : 6)
                    ta = activeRight ? mix(-42, 46, Rig.smooth(0, 0.72, lFrac)) : mix(222, 134, Rig.smooth(0, 0.72, lFrac))
                    tScale = 0.94; tSySign = dir; front = true
                    var endX = clamp(tx + dir * 28, 22, 438)
                    pushBeam(state.lingxuegeStrokes, gP.x, gP.y - 4, endX, ty,
                        '#e63946', '#fff0f2', 8.4, (1 - lFrac * 0.5) * 0.94)
                    pushRing(state.lingxuegeStrokes, clamp(tx + dir * 18, 44, 416), ty, 12 + lFrac * 24, 12 + lFrac * 24,
                        '#ffd6da', '#ffffff', 3.0, (1 - lFrac) * 0.88)
                    if (motion && lFrac >= 0.14 && state.lingxuegeShotKey !== cycleNum * 20 + lIdx) {
                        state.lingxuegeShotKey = cycleNum * 20 + lIdx; state.glintAt = time
                        state.spawnCrimsonSnowSparks(clamp(tx + dir * 18, 44, 416), ty, time)
                    }
                } else {
                    tx = (activeRight ? lhLP.x : rhLP.x) - dir * 24; ty = (activeRight ? lhLP.y : rhLP.y) - 4; ta = activeRight ? 202 : -22
                    tScale = 0.88; tSySign = -dir; front = true
                }
            } else if (cyc < 0.68) {
                var a2 = (cyc - 0.34) / 0.34
                var orbC = Math.max(s.top + 86, feetY - 128)
                var orbAng = -0.3 + a2 * Math.PI * 4.5 + (isRight ? 0 : Math.PI)
                chainTaut = true
                tx = cx + Math.cos(orbAng) * 138
                ty = orbC + Math.sin(orbAng) * 54
                ta = (orbAng + Math.PI / 2) * 180 / Math.PI
                tScale = 0.92; tSySign = isRight ? 1 : -1
                front = Math.sin(orbAng) >= -0.45
                pushSpiralArc(state.lingxuegeStrokes, cx, orbC, 138, 54, orbAng - 0.95, orbAng + 0.15,
                    isRight ? '#e63946' : '#9aa4b2', isRight ? '#ffd6da' : '#ffffff', 7.4, 0.94)
                if (i === 0) {
                    pushRing(state.lingxuegeStrokes, cx, s.groundY - 3, 84 + Math.sin(a2 * Math.PI * 3) * 16, 21,
                        '#e63946', '#ffd6da', 4.4, 0.84, 'rgba(230, 57, 70, 0.16)')
                    pushRing(state.lingxuegeStrokes, cx, orbC, 80, 32, '#dce3ec', '#ffffff', 3.4, 0.78)
                    var spStep = Math.floor(a2 * 4)
                    if (motion && state.lingxuegeShotKey !== cycleNum * 20 + 6 + spStep) {
                        state.lingxuegeShotKey = cycleNum * 20 + 6 + spStep; state.glintAt = time
                        state.spawnCrimsonSnowSparks(tx, ty, time)
                    }
                }
            } else {
                var zSub = (cyc - 0.68) / 0.32
                var emX = cx + 12, emY = Math.max(s.top + 68, feetY - 178)
                if (zSub < 0.38) {
                    var zc = Rig.smooth(0, 0.38, zSub)
                    tx = cx + (isRight ? 116 : -116); ty = feetY - 128 + zc * 6
                    ta = isRight ? -132 : -48; tScale = 0.90 + zc * 0.06; tSySign = isRight ? 1 : -1; front = true
                    if (i === 0) {
                        var emOp = Math.sin(Math.PI * clamp(zc * 1.15, 0, 1)) * 0.92
                        var rEm = 34 - zc * 14
                        pushSpiralArc(state.lingxuegeStrokes, emX, emY, rEm, rEm, zc * 3.5, zc * 3.5 + 3.0, '#e63946', '#fff0f2', 6.0, emOp)
                        pushRing(state.lingxuegeStrokes, emX, emY, rEm + 8, rEm + 8, '#dce3ec', '#ffffff', 2.8, emOp * 0.88)
                        pushRing(state.lingxuegeStrokes, emX, emY, Math.max(8, rEm * 0.5), Math.max(8, rEm * 0.5), '#e63946', '#ffd6da', 2.4, emOp * 0.88)
                    }
                } else if (zSub < 0.78) {
                    var zf = (zSub - 0.38) / 0.40
                    var slashU = Rig.smooth(0, 0.38, zf)
                    chainTaut = true; chainGlowing = true
                    tx = cx + (isRight ? mix(86, 122, slashU) : mix(-86, -122, slashU))
                    ty = feetY - 120 + slashU * 12
                    ta = isRight ? mix(-122, 42, slashU) : mix(-58, 138, slashU)
                    tScale = 0.96; tSySign = isRight ? 1 : -1; front = true
                    if (i === 0) {
                        var xOp2 = 1 - Rig.smooth(0.50, 1.0, zf)
                        var rxSpan = clamp(zf * 2.5, 0.18, 1) * 132
                        pushBeam(state.lingxuegeStrokes, clamp(cx - rxSpan, 20, 440), Math.max(36, feetY - 172),
                            clamp(cx + rxSpan + 12, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#e63946', '#fff0f2', 10.5, 0.98 * xOp2)
                        pushBeam(state.lingxuegeStrokes, clamp(cx + rxSpan + 12, 20, 440), Math.max(36, feetY - 172),
                            clamp(cx - rxSpan, 20, 440), Math.min(s.groundY - 6, feetY - 40), '#dce3ec', '#e63946', 9.8, 0.96 * xOp2)
                        pushRing(state.lingxuegeStrokes, cx, s.groundY - 3, 46 + zf * 92, 12 + zf * 24,
                            '#e63946', '#fff0f2', 5.2, 0.90 * xOp2, 'rgba(230, 57, 70, 0.22)')
                        pushRing(state.lingxuegeStrokes, cx, s.groundY - 3, 28 + zf * 58, 8 + zf * 15,
                            '#dce3ec', '#ffffff', 3.4, 0.86 * xOp2)
                        pushStarburst(state.lingxuegeStrokes, cx, feetY - 104, 34 + zf * 36, 13 + zf * 10, 8, zf * 1.4,
                            '#ffd6da', 2.8, 0.92 * xOp2)
                        if (motion && state.lingxuegeShotKey !== cycleNum * 20 + 15) {
                            state.lingxuegeShotKey = cycleNum * 20 + 15; state.glintAt = time
                            state.spawnCrimsonSnowSparks(cx + 116, feetY - 102, time)
                            state.spawnCrimsonSnowSparks(cx - 116, feetY - 102, time)
                        }
                    }
                } else {
                    var retU = Rig.smooth(0.78, 1.0, zSub)
                    tx = mix(cx + (isRight ? 122 : -122), cx + (isRight ? 104 : -94), retU)
                    ty = mix(feetY - 108, feetY - 124, retU) - Math.sin(Math.PI * retU) * 14
                    ta = isRight ? mix(42, -42, retU) : mix(138, 202, retU)
                    tScale = 0.90; tSySign = isRight ? 1 : -1; front = true
                }
            }
        } else if (action === 'rest') {
            docked = false
            tx = cx + (isRight ? 98 : -98)
            ty = 326 + (motion ? Math.sin(time * 1.7 + (isRight ? 0 : Math.PI)) * 3.8 : 0)
            ta = isRight ? -24 + (motion ? Math.sin(time * 1.1) * 2.5 : 0) : 204 - (motion ? Math.sin(time * 1.1) * 2.5 : 0)
            tScale = 0.84; tSySign = isRight ? 1 : -1; front = true
            if (i === 0 && motion && time - state.trailAt >= 0.56) {
                state.trailAt = time
                var crimMote = Math.random() < 0.5
                state.spawn({
                    kind: 'mote', x: cx + (Math.random() < 0.5 ? 98 : -98) + (Math.random() - 0.5) * 26, y: ty - 14,
                    vx: (Math.random() - 0.5) * 8, vy: -16,
                    size: 2.2, born: time, life: 0.72,
                    color: crimMote ? '#e63946' : '#dce3ec', accent: '#fff0f2'
                })
            }
        } else if (action === 'finish') {
            docked = false
            directSnap = true
            var fp = clamp(sim.actionTime / 0.9, 0, 1)
            var arcF = Math.sin(Math.PI * fp)
            tx = backPose.x + (isRight ? 1 : -1) * arcF * 24
            ty = backPose.y - arcF * 18
            ta = backPose.angleDeg + (isRight ? 1 : -1) * (1 - Rig.smooth(0, 1, fp)) * 360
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

        results.push({
            visible: true, part: part,
            x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale * (slot.scaleYSign || 1),
            front: slot.front, glint: glint, accent: kit.accentLight, docked: docked,
            hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
        })
    }

    if (showChain && results.length === 2 && !sim.privacy && state.lingxuegeStrokes.length <= 12) {
        var r0 = results[0], r1 = results[1]
        var a0r = r0.angleDeg * Math.PI / 180
        var a1r = r1.angleDeg * Math.PI / 180
        var p0x = clamp(r0.x - Math.cos(a0r) * r0.width * r0.scaleX * 0.42, 16, 444)
        var p0y = clamp(r0.y - Math.sin(a0r) * r0.width * r0.scaleX * 0.42, 24, 416)
        var p1x = clamp(r1.x - Math.cos(a1r) * r1.width * r1.scaleX * 0.42, 16, 444)
        var p1y = clamp(r1.y - Math.sin(a1r) * r1.width * r1.scaleX * 0.42, 24, 416)
        var sag = chainTaut ? 6 : 26
        var mx = mix(p0x, p1x, 0.5)
        var my = clamp(mix(p0y, p1y, 0.5) + sag, 24, 416)
        var chainD = 'M' + p0x.toFixed(1) + ' ' + p0y.toFixed(1) + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + p1x.toFixed(1) + ' ' + p1y.toFixed(1)
        state.lingxuegeStrokes.push(
            { d: chainD, color: '#2e2a32', width: 5.4, opacity: 0.90 },
            { d: chainD, color: chainGlowing ? '#f0f5fc' : '#dce3ec', width: 2.0, opacity: 0.94 }
        )
    }

    return results
}

function clX(v) { return clamp(v, Anatomy.normalCanvas.left + 16, Anatomy.normalCanvas.left + Anatomy.normalCanvas.width - 16) }
function clY(v) { return clamp(v, Anatomy.normalCanvas.top + 16, Anatomy.normalCanvas.top + Anatomy.normalCanvas.height - 16) }
function spinFlip(theta) {
    var c = Math.cos(theta)
    return (c >= 0 ? 1 : -1) * (0.56 + 0.44 * Math.abs(c))
}
function gripPoint(pose, side, fallbackX, fallbackY) {
    if (!pose || !pose.hands) return { x: fallbackX, y: fallbackY }
    var h = side === 'left' ? (pose.hands.leftHand || pose.hands.left) : (pose.hands.rightHand || pose.hands.right)
    if (!h) return { x: fallbackX, y: fallbackY }
    var p = handPalmScene(pose, h)
    return p ? { x: p.x, y: p.y } : { x: fallbackX, y: fallbackY }
}
function parseFillSpec(fillCol) {
    if (!fillCol) return { fill: '', fillOpacity: 1 }
    var m = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i.exec(fillCol)
    if (m) {
        var hx = function(v) { return ('0' + Math.max(0, Math.min(255, +v)).toString(16)).slice(-2) }
        return { fill: '#' + hx(m[1]) + hx(m[2]) + hx(m[3]), fillOpacity: parseFloat(m[4]) }
    }
    return { fill: fillCol, fillOpacity: 1 }
}
function pushRing(strokes, cx, cy, rx, ry, col, hiCol, w, op, fillCol) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var pts = []
    for (var i = 0; i <= 16; ++i) {
        var th = (i / 16) * Math.PI * 2
        pts.push([clX(cx + Math.cos(th) * rx), clY(cy + Math.sin(th) * ry)])
    }
    var d = pointsToSmoothPath(pts)
    if (!d) return
    var fs = parseFillSpec(fillCol)
    strokes.push({ d: d, color: col, fill: fs.fill, fillOpacity: fs.fillOpacity, width: w, opacity: op })
    if (hiCol && strokes.length < 24) {
        strokes.push({ d: d, color: hiCol, fill: '', width: Math.max(1.6, w * 0.34), opacity: Math.min(1, op * 1.15) })
    }
}
function pushStarburst(strokes, cx, cy, rOuter, rInner, numPts, rot, col, w, op, fillCol) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var d = ''
    var tot = numPts * 2
    for (var i = 0; i < tot; ++i) {
        var r = (i % 2 === 0) ? rOuter : rInner
        var a = rot + (i / tot) * Math.PI * 2
        var px = clX(cx + Math.cos(a) * r).toFixed(1)
        var py = clY(cy + Math.sin(a) * r).toFixed(1)
        d += (i === 0 ? 'M' : 'L') + px + ' ' + py
    }
    d += 'Z'
    var fs = parseFillSpec(fillCol)
    strokes.push({ d: d, color: col, fill: fs.fill, fillOpacity: fs.fillOpacity, width: w, opacity: op })
}
function pushBeam(strokes, x0, y0, x1, y1, col, coreCol, w, op) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var d = 'M' + clX(x0).toFixed(1) + ' ' + clY(y0).toFixed(1) + 'L' + clX(x1).toFixed(1) + ' ' + clY(y1).toFixed(1)
    strokes.push({ d: d, color: col, width: w, opacity: op })
    if (coreCol && strokes.length < 24) {
        strokes.push({ d: d, color: coreCol, width: Math.max(1.8, w * 0.36), opacity: Math.min(1, op * 1.15) })
    }
}
function pushSpiralArc(strokes, cx, cy, rx, ry, a0, a1, col, hiCol, w, op) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var pts = crescentArcPts(cx, cy, rx, ry, a0, a1, 14)
    for (var i = 0; i < pts.length; ++i) {
        pts[i][0] = clX(pts[i][0])
        pts[i][1] = clY(pts[i][1])
    }
    var d = pointsToSmoothPath(pts)
    if (!d) return
    strokes.push({ d: d, color: col, width: w, opacity: op })
    if (hiCol && strokes.length < 24) {
        strokes.push({ d: d, color: hiCol, width: Math.max(1.8, w * 0.34), opacity: Math.min(1, op * 1.15) })
    }
}
function glintIntensity(state, time) {
    var gAge = time - state.glintAt
    return gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
}

function stepCangyunProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var parts = kitPropParts(kit)
    var results = []
    state.cangyunStrokes = []
    var flyingShield = (action === 'signature' || practicing) && !sim.privacy

    for (var i = 0; i < Math.min(2, parts.length); ++i) {
        var part = parts[i], pr = art.rects[part]
        if (!pr) continue
        var pw = pr[2] * art.scale, ph = pr[3] * art.scale
        var slot = state.propSlots[i]
        var backPose = backPoses && backPoses[i]
        var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
        var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
        var tsy = backPose ? (backPose.scaleY < 0 ? -1 : 1) : 1
        var tfront = false, docked = false

        if (action === 'sleep') {
            tfront = true
            tscale = 0.90
            if (i === 0) {
                tx = cx - 110; ty = s.groundY - 14; tang = -12
            } else {
                tx = cx + 108; ty = s.groundY - 5; tang = 4
            }
        } else if (action === 'rest') {
            tfront = true; tscale = 0.94
            if (i === 0) {
                tx = cx - 44; ty = feetY - 38; tang = -8 + Math.sin(time * 1.4) * 3
            } else {
                tx = cx + 48; ty = feetY - 38; tang = -38 + Math.sin(time * 1.4) * 2
            }
        } else if (action === 'signature') {
            tfront = true; tscale = 0.96
            var p = clamp(sim.actionTime / durations.signature, 0, 1)
            if (p < 0.18) {
                var u0 = Rig.smooth(0, 0.18, p)
                if (i === 0) { tx = cx - 36; ty = feetY - 38; tang = -6 }
                else { tx = cx + 46; ty = feetY - 40 - 14 * u0; tang = mix(128, -42, u0) }
                if (u0 > 0.45 && state.cangyunSigStage < 1) { state.cangyunSigStage = 1; state.glintAt = time }
            } else if (p < 0.48) {
                var f1 = (p - 0.18) / 0.30
                var arc = Math.sin(Math.PI * f1)
                if (i === 0) {
                    tx = clX(cx + mix(-24, 152, Math.sin(Math.PI * f1 * 0.92)))
                    ty = feetY - 44 - arc * 26
                    tang = f1 * 720
                    if (state.cangyunSigStage < 2) { state.cangyunSigStage = 2; state.spawnCangyunSparks(cx + 84, feetY - 52, time) }
                } else {
                    tx = cx + 48; ty = feetY - 46; tang = -52
                }
                if (flyingShield && f1 > 0.08) {
                    var swx = clamp(cx + 148 * Math.sin(Math.PI * f1 * 0.92), cx + 10, 434)
                    var dArc = 'M' + clX(cx - 12).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + 'Q' + clX(mix(cx, swx, 0.55)).toFixed(1) + ' ' + clY(feetY - 82).toFixed(1) + ' ' + clX(swx).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1)
                    state.cangyunStrokes.push({ d: dArc, color: '#d9534f', width: 6.5, opacity: 0.72 * Math.sin(Math.PI * f1) },
                        { d: dArc, color: '#ffd166', width: 2.2, opacity: 0.92 * Math.sin(Math.PI * f1) })
                }
            } else if (p < 0.84) {
                var c2 = (p - 0.48) / 0.36
                if (i === 0) {
                    tx = cx - 44; ty = feetY - 38; tang = -10
                } else {
                    if (c2 < 0.40) {
                        var up = Rig.smooth(0, 0.40, c2)
                        tx = cx + mix(48, 20, up); ty = feetY - 52 - 30 * up; tang = mix(-52, -112, up)
                    } else {
                        var clv = clamp((c2 - 0.40) / 0.36, 0, 1)
                        tx = cx + mix(20, 62, clv); ty = feetY - 82 + 52 * clv; tang = mix(-112, 24, clv)
                        if (clv > 0.45 && state.cangyunSigStage < 3) { state.cangyunSigStage = 3; state.glintAt = time; state.spawnCangyunSparks(cx + 78, feetY - 26, time) }
                    }
                }
                if (flyingShield && c2 > 0.38 && c2 < 0.94) {
                    var cvOp = Math.sin(Math.PI * clamp((c2 - 0.38) / 0.56, 0, 1))
                    var slashD = 'M' + clX(cx + 12).toFixed(1) + ' ' + clY(feetY - 96).toFixed(1) + 'Q' + clX(cx + 114).toFixed(1) + ' ' + clY(feetY - 58).toFixed(1) + ' ' + clX(cx + 76).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                    state.cangyunStrokes.push({ d: slashD, color: '#b73538', width: 9.0, opacity: 0.78 * cvOp },
                        { d: slashD, color: '#ffe5a3', width: 3.0, opacity: 0.96 * cvOp })
                }
            } else {
                var ret = Rig.smooth(0.84, 1.0, p)
                if (backPose) {
                    tx = mix(cx - 44, backPose.x, ret); ty = mix(feetY - 38, backPose.y, ret)
                    tang = mix(-10, backPose.angleDeg, ret); tfront = ret < 0.38
                }
            }
        } else if (practicing) {
            tfront = true; tscale = 0.96
            var cyc = (sim.actionTime % 5.6) / 5.6
            if (cyc < 0.34) {
                var p1 = cyc / 0.34
                var sKey = Math.floor(p1 * 2), sp1 = p1 * 2 - sKey
                if (motion && sKey !== state.cangyunShotKey) { state.cangyunShotKey = sKey; state.spawnCangyunSparks(cx + 38, feetY - 40, time) }
                if (i === 0) {
                    tx = cx + (sKey === 0 ? -42 : 48 * Math.sin(Math.PI * sp1))
                    ty = feetY - 38; tang = sKey === 0 ? -8 : 12 * Math.sin(Math.PI * sp1)
                } else {
                    tx = cx + (sKey === 0 ? -52 : 58); ty = feetY - 36; tang = sKey === 0 ? -42 : mix(-75, 22, sp1)
                }
                if (!sim.privacy) {
                    var op1 = Math.sin(Math.PI * sp1)
                    var d1 = sKey === 0
                        ? 'M' + clX(cx - 56).toFixed(1) + ' ' + clY(feetY - 62).toFixed(1) + 'Q' + clX(cx - 88).toFixed(1) + ' ' + clY(feetY - 38).toFixed(1) + ' ' + clX(cx - 54).toFixed(1) + ' ' + clY(feetY - 16).toFixed(1)
                        : 'M' + clX(cx + 36).toFixed(1) + ' ' + clY(feetY - 78).toFixed(1) + 'Q' + clX(cx + 124).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + ' ' + clX(cx + 88).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                    state.cangyunStrokes.push({ d: d1, color: '#d9534f', width: 7.4, opacity: 0.78 * op1 },
                        { d: d1, color: '#ffd166', width: 2.6, opacity: 0.94 * op1 })
                }
            } else if (cyc < 0.68) {
                var p2 = (cyc - 0.34) / 0.34
                var orb = p2 * Math.PI * 2
                if (motion && Math.floor(p2 * 3) + 10 !== state.cangyunShotKey) { state.cangyunShotKey = Math.floor(p2 * 3) + 10; state.spawnCangyunSparks(cx, feetY - 42, time) }
                if (i === 0) {
                    tx = clX(cx + Math.cos(orb) * 96); ty = clY(feetY - 48 + Math.sin(orb) * 28); tang = p2 * 720
                } else {
                    tx = cx + 52; ty = feetY - 48 + Math.sin(orb * 2) * 14; tang = -28 + Math.cos(orb * 2) * 44
                }
                if (!sim.privacy) {
                    var op2 = Math.sin(Math.PI * p2)
                    var d2 = 'M' + clX(cx - 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 94).toFixed(1) + ' ' + clX(cx + 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1)
                    var d2b = 'M' + clX(cx + 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 4).toFixed(1) + ' ' + clX(cx - 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1)
                    state.cangyunStrokes.push({ d: d2, color: '#d9534f', width: 5.5, opacity: 0.76 * op2 },
                        { d: d2b, color: '#ffd166', width: 4.0, opacity: 0.85 * op2 })
                }
            } else {
                var p3 = (cyc - 0.68) / 0.32
                if (p3 < 0.42) {
                    var pr = p3 / 0.42
                    if (i === 0) { tx = cx - 44; ty = feetY - 40; tang = -10 }
                    else { tx = cx + mix(44, 18, pr); ty = feetY - 48 - 32 * pr; tang = mix(-32, -108, pr) }
                } else {
                    var cl3 = clamp((p3 - 0.42) / 0.38, 0, 1)
                    if (motion && state.cangyunShotKey !== 20) { state.cangyunShotKey = 20; state.glintAt = time; state.spawnCangyunSparks(cx + 68, feetY - 26, time) }
                    if (i === 0) { tx = cx - 48; ty = feetY - 34; tang = -14 }
                    else { tx = cx + mix(18, 66, cl3); ty = feetY - 80 + 54 * cl3; tang = mix(-108, 22, cl3) }
                    if (!sim.privacy) {
                        var op3 = Math.sin(Math.PI * cl3)
                        var sw1 = 'M' + clX(cx + 10).toFixed(1) + ' ' + clY(feetY - 98).toFixed(1) + 'Q' + clX(cx + 128).toFixed(1) + ' ' + clY(feetY - 54).toFixed(1) + ' ' + clX(cx + 96).toFixed(1) + ' ' + clY(feetY - 8).toFixed(1)
                        var sw2 = 'M' + clX(cx - 108).toFixed(1) + ' ' + clY(feetY - 8).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 22).toFixed(1) + ' ' + clX(cx + 108).toFixed(1) + ' ' + clY(feetY - 8).toFixed(1)
                        state.cangyunStrokes.push({ d: sw1, color: '#d9534f', width: 9.2, opacity: 0.80 * op3 },
                            { d: sw1, color: '#ffd166', width: 3.2, opacity: 0.96 * op3 },
                            { d: sw2, color: '#ff8c42', width: 5.5, opacity: 0.72 * op3 })
                    }
                }
            }
        } else {
            docked = true
        }

        if (!motion || !slot.init || docked) {
            slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
        } else {
            var rate = (action === 'signature' || practicing) ? 20 : 12
            var blend = approach(rate, dt)
            slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
            slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
        }
        results.push({
            visible: !(sim.privacy && !docked), part: part, x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: tsy * slot.scale, front: slot.front,
            glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
            accent: kit.accentLight, docked: docked,
            hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
        })
    }
    return results
}

function stepBadaoProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var parts = kitPropParts(kit)
    var results = []
    state.badaoStrokes = []

    for (var i = 0; i < Math.min(2, parts.length); ++i) {
        var part = parts[i], pr = art.rects[part]
        if (!pr) continue
        var pw = pr[2] * art.scale, ph = pr[3] * art.scale
        var slot = state.propSlots[i]
        var backPose = backPoses && backPoses[i]
        var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
        var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
        var tsy = backPose ? (backPose.scaleY < 0 ? -1 : 1) : 1
        var tfront = false, docked = false

        if (action === 'sleep') {
            tfront = true; tscale = 0.86
            tx = cx + (i === 0 ? -118 : 118); ty = s.groundY - 5; tang = i === 0 ? 176 : 4; tsy = i === 0 ? -1 : 1
        } else if (action === 'rest') {
            tfront = true; tscale = 0.94
            if (i === 0) { tx = cx + 52; ty = feetY - 40; tang = -14; tsy = 1 }
            else { tx = cx - 48; ty = feetY - 44; tang = -152; tsy = -1 }
        } else if (action === 'signature') {
            tfront = true; tscale = 0.98
            var p = clamp(sim.actionTime / durations.signature, 0, 1)
            if (p < 0.18) {
                var u0 = Rig.smooth(0, 0.18, p)
                if (i === 0) { tx = cx + 52; ty = feetY - 48; tang = mix(124, -44, u0); tsy = 1 }
                else { tx = cx - 50; ty = feetY - 48; tang = mix(128, -136, u0); tsy = -1 }
            } else if (p < 0.40) {
                var u1 = (p - 0.18) / 0.22
                tx = cx + (i === 0 ? 60 : -58); ty = feetY - 44; tang = i === 0 ? mix(-44, 34, u1) : mix(-136, -214, u1); tsy = i === 0 ? 1 : -1
                if (u1 > 0.35 && state.badaoSigStage < 1) { state.badaoSigStage = 1; state.spawnBadaoSparks(cx + 66, feetY - 48, time) }
            } else if (p < 0.84) {
                var spin = (p - 0.40) / 0.44
                var th = spin * Math.PI * 6 + (i === 1 ? Math.PI : 0)
                tx = clX(cx + Math.cos(th) * 66); ty = clY(feetY - 50 + Math.sin(th) * 20)
                tang = th * 180 / Math.PI; tsy = 1
                if (spin > 0.40 && state.badaoSigStage < 2) { state.badaoSigStage = 2; state.glintAt = time; state.spawnBadaoSparks(cx, feetY - 52, time) }
                if (!sim.privacy) {
                    var op = Math.sin(Math.PI * clamp(spin / 0.95, 0, 1))
                    var r1 = 'M' + clX(cx - 118).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 102).toFixed(1) + ' ' + clX(cx + 118).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1)
                    var r2 = 'M' + clX(cx + 112).toFixed(1) + ' ' + clY(feetY - 36).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY + 12).toFixed(1) + ' ' + clX(cx - 112).toFixed(1) + ' ' + clY(feetY - 36).toFixed(1)
                    state.badaoStrokes.push({ d: r1, color: '#9b6bff', width: 8.6, opacity: 0.78 * op },
                        { d: r1, color: '#efe6ff', width: 2.8, opacity: 0.95 * op },
                        { d: r2, color: '#6c3fd1', width: 7.4, opacity: 0.72 * op },
                        { d: r2, color: '#ffd66b', width: 2.2, opacity: 0.88 * op })
                }
            } else {
                var ret = Rig.smooth(0.84, 1.0, p)
                if (backPose) {
                    tx = mix(cx + (i === 0 ? 58 : -54), backPose.x, ret); ty = mix(feetY - 44, backPose.y, ret)
                    tang = mix(i === 0 ? 20 : 160, backPose.angleDeg, ret); tfront = ret < 0.4
                }
            }
        } else if (practicing) {
            tfront = true; tscale = 0.98
            var cyc = (sim.actionTime % 5.6) / 5.6
            if (cyc < 0.34) {
                var s3 = (cyc / 0.34) * 3, si = Math.floor(s3), su = s3 % 1
                if (motion && si !== state.badaoShotKey) { state.badaoShotKey = si; state.spawnBadaoSparks(cx + (si === 1 ? -60 : 60), feetY - 44, time) }
                var dir = si === 1 ? -1 : 1
                tx = cx + (i === 0 ? dir * 56 : -dir * 48)
                ty = feetY - 44 + (i === 0 ? (-16 + 26 * su) : 0)
                tang = i === 0 ? (dir > 0 ? mix(-48, 30, su) : mix(-132, -210, su)) : (dir > 0 ? -156 : -24)
                tsy = i === 0 ? (dir > 0 ? 1 : -1) : 1
                if (!sim.privacy) {
                    var op1 = Math.sin(Math.PI * su)
                    var d1 = dir > 0
                        ? 'M' + clX(cx + 22).toFixed(1) + ' ' + clY(feetY - 76).toFixed(1) + 'Q' + clX(cx + 124).toFixed(1) + ' ' + clY(feetY - 44).toFixed(1) + ' ' + clX(cx + 76).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                        : 'M' + clX(cx - 22).toFixed(1) + ' ' + clY(feetY - 76).toFixed(1) + 'Q' + clX(cx - 124).toFixed(1) + ' ' + clY(feetY - 44).toFixed(1) + ' ' + clX(cx - 76).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                    state.badaoStrokes.push({ d: d1, color: '#9b6bff', width: 7.8, opacity: 0.78 * op1 },
                        { d: d1, color: '#efe6ff', width: 2.6, opacity: 0.94 * op1 })
                }
            } else if (cyc < 0.68) {
                var p2 = (cyc - 0.34) / 0.34
                var th2 = p2 * Math.PI * 4 + (i === 1 ? Math.PI : 0)
                if (motion && Math.floor(p2 * 3) + 10 !== state.badaoShotKey) { state.badaoShotKey = Math.floor(p2 * 3) + 10; state.spawnBadaoSparks(cx, feetY - 48, time) }
                tx = cx + Math.cos(th2) * 58; ty = feetY - 48 + Math.sin(th2) * 16; tang = th2 * 180 / Math.PI; tsy = 1
                if (!sim.privacy) {
                    var op2 = Math.sin(Math.PI * p2)
                    // Violet snow-willow blade-wall pillars!
                    for (var b = -1; b <= 1; ++b) {
                        var wx = clX(cx + b * 68)
                        var wallD = 'M' + wx.toFixed(1) + ' ' + clY(feetY - 94).toFixed(1) + 'Q' + clX(wx + 8).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1) + ' ' + wx.toFixed(1) + ' ' + clY(feetY - 6).toFixed(1)
                        state.badaoStrokes.push({ d: wallD, color: '#9b6bff', width: 6.2, opacity: 0.72 * op2 },
                            { d: wallD, color: '#ffffff', width: 2.0, opacity: 0.92 * op2 })
                    }
                }
            } else {
                var p3 = (cyc - 0.68) / 0.32
                if (p3 < 0.38) {
                    var pr3 = p3 / 0.38
                    tx = cx + (i === 0 ? 34 : -34); ty = feetY - 66 - 14 * pr3; tang = i === 0 ? -96 : -84; tsy = i === 0 ? 1 : -1
                } else {
                    var cl3 = clamp((p3 - 0.38) / 0.42, 0, 1)
                    if (motion && state.badaoShotKey !== 20) { state.badaoShotKey = 20; state.glintAt = time; state.spawnBadaoSparks(cx + 58, feetY - 32, time) }
                    tx = cx + (i === 0 ? mix(34, 72, cl3) : mix(-34, -72, cl3)); ty = feetY - 78 + 50 * cl3
                    tang = i === 0 ? mix(-96, 28, cl3) : mix(-84, -208, cl3); tsy = i === 0 ? 1 : -1
                    if (!sim.privacy) {
                        var op3 = Math.sin(Math.PI * cl3)
                        var sl1 = 'M' + clX(cx - 118).toFixed(1) + ' ' + clY(feetY - 82).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 38).toFixed(1) + ' ' + clX(cx + 118).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                        var sl2 = 'M' + clX(cx + 118).toFixed(1) + ' ' + clY(feetY - 82).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 38).toFixed(1) + ' ' + clX(cx - 118).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                        state.badaoStrokes.push({ d: sl1, color: '#9b6bff', width: 8.8, opacity: 0.78 * op3 },
                            { d: sl1, color: '#ffd66b', width: 2.8, opacity: 0.94 * op3 },
                            { d: sl2, color: '#7a45e6', width: 7.4, opacity: 0.74 * op3 })
                    }
                }
            }
        } else {
            docked = true
        }

        if (!motion || !slot.init || docked) {
            slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
        } else {
            var rate = (action === 'signature' || practicing) ? 20 : 12
            var blend = approach(rate, dt)
            slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
            slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
        }
        results.push({
            visible: !(sim.privacy && !docked), part: part, x: slot.x, y: slot.y, width: pw, height: ph,
            angleDeg: slot.angle, scaleX: slot.scale, scaleY: tsy * slot.scale, front: slot.front,
            glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
            accent: kit.accentLight, docked: docked,
            hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
        })
    }
    return results
}

function stepPenglaiProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.penglaiStrokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 112; ty = s.groundY - 14; tang = -68; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 44; ty = feetY - 64 + Math.sin(time * 1.4) * 3; tang = -14; tscale = 0.94
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = clamp(sim.actionTime / durations.signature, 0, 1)
        if (p < 0.18) {
            var u0 = Rig.smooth(0, 0.18, p)
            tx = cx + mix(-42, 0, u0); ty = mix(feetY - 58, crownTop - 36, u0); tang = mix(-32, 0, u0)
        } else if (p < 0.82) {
            var u1 = (p - 0.18) / 0.64
            tx = cx + Math.sin(u1 * Math.PI * 2) * 10
            ty = crownTop - 34 - Math.sin(u1 * Math.PI * 2) * 4
            tang = Math.cos(u1 * Math.PI * 2) * 14
            if (u1 > 0.20 && state.penglaiSigStage < 1) { state.penglaiSigStage = 1; state.glintAt = time; state.spawnPenglaiSparks(cx, feetY - 12, time) }
            if (u1 > 0.60 && state.penglaiSigStage < 2) { state.penglaiSigStage = 2; state.spawnPenglaiSparks(cx + 38, feetY - 22, time) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u1)
                var wv1 = 'M' + clX(cx - 116).toFixed(1) + ' ' + clY(feetY - 4).toFixed(1) + 'Q' + clX(cx - 42).toFixed(1) + ' ' + clY(feetY - 34).toFixed(1) + ' ' + clX(cx + 116).toFixed(1) + ' ' + clY(feetY - 6).toFixed(1)
                var wv2 = 'M' + clX(cx - 102).toFixed(1) + ' ' + clY(feetY - 18).toFixed(1) + 'Q' + clX(cx + 32).toFixed(1) + ' ' + clY(feetY + 12).toFixed(1) + ' ' + clX(cx + 104).toFixed(1) + ' ' + clY(feetY - 24).toFixed(1)
                state.penglaiStrokes.push({ d: wv1, color: '#4ea8de', width: 7.4, opacity: 0.78 * op },
                    { d: wv1, color: '#e0f6ff', width: 2.6, opacity: 0.94 * op },
                    { d: wv2, color: '#3176ad', width: 5.5, opacity: 0.70 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = mix(cx, backPose.x, ret); ty = mix(crownTop - 20, backPose.y, ret); tang = mix(0, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.penglaiShotKey) { state.penglaiShotKey = Math.floor(p1 * 2); state.spawnPenglaiSparks(cx + 36, feetY - 36, time) }
            tx = cx + Math.sin(p1 * Math.PI * 2) * 44; ty = feetY - 56; tang = Math.sin(p1 * Math.PI * 4) * 32
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                var cw1 = 'M' + clX(cx - 108).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 82).toFixed(1) + ' ' + clX(cx + 108).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1)
                state.penglaiStrokes.push({ d: cw1, color: '#4ea8de', width: 6.8, opacity: 0.78 * op1 },
                    { d: cw1, color: '#ffffff', width: 2.2, opacity: 0.94 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.penglaiShotKey) { state.penglaiShotKey = Math.floor(p2 * 3) + 10; state.spawnPenglaiSparks(cx, feetY - 20, time) }
            tx = cx + Math.sin(p2 * Math.PI * 2) * 14; ty = crownTop - 36; tang = Math.cos(p2 * Math.PI * 2) * 12
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var sw = 'M' + clX(cx - 108).toFixed(1) + ' ' + clY(feetY - 6).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY + 18).toFixed(1) + ' ' + clX(cx + 108).toFixed(1) + ' ' + clY(feetY - 6).toFixed(1)
                var sw2 = 'M' + clX(cx - 88).toFixed(1) + ' ' + clY(feetY - 20).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + ' ' + clX(cx + 88).toFixed(1) + ' ' + clY(feetY - 20).toFixed(1)
                state.penglaiStrokes.push({ d: sw, color: '#4ea8de', width: 7.4, opacity: 0.80 * op2 },
                    { d: sw2, color: '#8fd3fa', width: 4.5, opacity: 0.86 * op2 },
                    { d: sw, color: '#ffffff', width: 2.2, opacity: 0.94 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.penglaiShotKey !== 20) { state.penglaiShotKey = 20; state.glintAt = time; state.spawnPenglaiSparks(cx, feetY - 12, time) }
            tx = cx + mix(36, -34, Rig.smooth(0, 1, p3)); ty = mix(crownTop - 22, feetY - 54, Rig.smooth(0.1, 0.8, p3)); tang = p3 * 360 - 180
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var wb = 'M' + clX(cx - 122).toFixed(1) + ' ' + clY(feetY - 10).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 52).toFixed(1) + ' ' + clX(cx + 122).toFixed(1) + ' ' + clY(feetY - 10).toFixed(1)
                state.penglaiStrokes.push({ d: wb, color: '#4ea8de', width: 8.6, opacity: 0.80 * op3 },
                    { d: wb, color: '#e0f6ff', width: 3.0, opacity: 0.96 * op3 })
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 18 : 11
        var blend = approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepYantianzongProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.yantianzongStrokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 102; ty = s.groundY - 16; tang = 0; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 50; ty = feetY - 56 + Math.sin(time * 2.1) * 4; tang = Math.sin(time * 1.4) * 5; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.96
        var p = clamp(sim.actionTime / durations.signature, 0, 1)
        if (p < 0.82) {
            var u = clamp(p / 0.82, 0, 1)
            tx = clX(cx + Math.cos(u * Math.PI * 2.5 - 0.6) * 72)
            ty = clY(crownTop - 10 + Math.sin(u * Math.PI * 2.5 - 0.6) * 18)
            tang = Math.sin(u * Math.PI * 4) * 12
            if (u > 0.25 && state.yantianzongSigStage < 1) { state.yantianzongSigStage = 1; state.spawnYantianzongSparks(tx, ty, time) }
            if (u > 0.62 && state.yantianzongSigStage < 2) { state.yantianzongSigStage = 2; state.glintAt = time; state.spawnYantianzongSparks(cx, crownTop - 16, time) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                // Three astral starlight constellation triangle lines!
                var ax = clX(cx - 96).toFixed(1), ay = clY(feetY - 98).toFixed(1)
                var bx = clX(cx + 96).toFixed(1), by = clY(feetY - 98).toFixed(1)
                var cxp = clX(cx).toFixed(1), cyp = clY(crownTop - 36).toFixed(1)
                var tri = 'M' + ax + ' ' + ay + 'L' + cxp + ' ' + cyp + 'L' + bx + ' ' + by + 'Z'
                state.yantianzongStrokes.push({ d: tri, color: '#a97cff', width: 5.5, opacity: 0.72 * op },
                    { d: tri, color: '#fff3c4', width: 2.0, opacity: 0.94 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = mix(cx + 50, backPose.x, ret); ty = mix(feetY - 62, backPose.y, ret); tang = mix(0, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.yantianzongShotKey) { state.yantianzongShotKey = Math.floor(p1 * 2); state.spawnYantianzongSparks(cx - 56, feetY - 56, time) }
            tx = cx - 56 - Math.sin(p1 * Math.PI) * 18; ty = feetY - 62 - Math.cos(p1 * Math.PI * 2) * 12; tang = Math.sin(p1 * Math.PI * 2) * 14
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                var sd1 = 'M' + clX(cx - 120).toFixed(1) + ' ' + clY(feetY - 82).toFixed(1) + 'Q' + clX(cx - 48).toFixed(1) + ' ' + clY(feetY - 102).toFixed(1) + ' ' + clX(cx + 42).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1)
                state.yantianzongStrokes.push({ d: sd1, color: '#a97cff', width: 6.4, opacity: 0.76 * op1 },
                    { d: sd1, color: '#fff3c4', width: 2.2, opacity: 0.94 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.yantianzongShotKey) { state.yantianzongShotKey = Math.floor(p2 * 3) + 10; state.spawnYantianzongSparks(cx, feetY - 48, time) }
            var th2 = p2 * Math.PI * 4
            tx = clX(cx + Math.cos(th2) * 82); ty = clY(feetY - 54 + Math.sin(th2) * 22); tang = Math.cos(th2) * 10
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var o1 = 'M' + clX(cx - 94).toFixed(1) + ' ' + clY(feetY - 54).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 96).toFixed(1) + ' ' + clX(cx + 94).toFixed(1) + ' ' + clY(feetY - 54).toFixed(1)
                var o2 = 'M' + clX(cx + 94).toFixed(1) + ' ' + clY(feetY - 54).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1) + ' ' + clX(cx - 94).toFixed(1) + ' ' + clY(feetY - 54).toFixed(1)
                state.yantianzongStrokes.push({ d: o1, color: '#a97cff', width: 5.2, opacity: 0.78 * op2 },
                    { d: o2, color: '#ffe27a', width: 3.4, opacity: 0.88 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.yantianzongShotKey !== 20) { state.yantianzongShotKey = 20; state.glintAt = time; state.spawnYantianzongSparks(cx, feetY - 54, time) }
            tx = cx; ty = crownTop - 34 - Math.sin(p3 * Math.PI) * 10; tang = Math.sin(p3 * Math.PI * 2) * 8
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var burst1 = 'M' + clX(cx - 108).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1) + 'L' + clX(cx + 108).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1)
                var burst2 = 'M' + clX(cx).toFixed(1) + ' ' + clY(crownTop - 38).toFixed(1) + 'L' + clX(cx).toFixed(1) + ' ' + clY(feetY - 4).toFixed(1)
                var burst3 = 'M' + clX(cx - 82).toFixed(1) + ' ' + clY(feetY - 92).toFixed(1) + 'L' + clX(cx + 82).toFixed(1) + ' ' + clY(feetY - 10).toFixed(1)
                state.yantianzongStrokes.push({ d: burst1, color: '#a97cff', width: 6.2, opacity: 0.78 * op3 },
                    { d: burst2, color: '#ffe27a', width: 4.5, opacity: 0.90 * op3 },
                    { d: burst3, color: '#f2deff', width: 3.0, opacity: 0.86 * op3 })
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 18 : 11
        var blend = approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepYaozongProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.yaozongStrokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 104; ty = s.groundY - 14; tang = -10; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 44; ty = feetY - 38; tang = -8 + Math.sin(time * 1.4) * 3; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.96
        var p = clamp(sim.actionTime / durations.signature, 0, 1)
        if (p < 0.82) {
            var u = p / 0.82
            tx = cx + Math.sin(u * Math.PI * 2) * 52; ty = feetY - 54 - Math.sin(Math.PI * u) * 18; tang = Math.sin(u * Math.PI * 2) * 14
            if (u > 0.28 && state.yaozongSigStage < 1) { state.yaozongSigStage = 1; state.glintAt = time; state.spawnYaozongSparks(cx, feetY - 52, time) }
            if (u > 0.64 && state.yaozongSigStage < 2) { state.yaozongSigStage = 2; state.spawnYaozongSparks(cx + 38, feetY - 64, time) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                var wv = 'M' + clX(cx - 114).toFixed(1) + ' ' + clY(feetY - 18).toFixed(1) + 'C' + clX(cx - 44).toFixed(1) + ' ' + clY(feetY - 92).toFixed(1) + ' ' + clX(cx + 44).toFixed(1) + ' ' + clY(feetY + 4).toFixed(1) + ' ' + clX(cx + 114).toFixed(1) + ' ' + clY(feetY - 62).toFixed(1)
                state.yaozongStrokes.push({ d: wv, color: '#3cb896', width: 7.6, opacity: 0.76 * op },
                    { d: wv, color: '#dcfff0', width: 2.8, opacity: 0.94 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = mix(cx - 42, backPose.x, ret); ty = mix(feetY - 50, backPose.y, ret); tang = mix(0, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.yaozongShotKey) { state.yaozongShotKey = Math.floor(p1 * 2); state.spawnYaozongSparks(cx + 40, feetY - 46, time) }
            tx = cx - 44; ty = feetY - 44; tang = Math.sin(p1 * Math.PI * 2) * 16
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                for (var n = -1; n <= 1; ++n) {
                    var nd = 'M' + clX(cx + 16).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'Q' + clX(cx + 76).toFixed(1) + ' ' + clY(feetY - 58 + n * 18).toFixed(1) + ' ' + clX(cx + 126).toFixed(1) + ' ' + clY(feetY - 46 + n * 24).toFixed(1)
                    state.yaozongStrokes.push({ d: nd, color: n === 0 ? '#dcfff0' : '#3cb896', width: n === 0 ? 3.2 : 5.4, opacity: 0.85 * op1 })
                }
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.yaozongShotKey) { state.yaozongShotKey = Math.floor(p2 * 3) + 10; state.spawnYaozongSparks(cx, feetY - 44, time) }
            tx = cx + Math.cos(p2 * Math.PI * 2) * 56; ty = feetY - 54 + Math.sin(p2 * Math.PI * 2) * 16; tang = Math.sin(p2 * Math.PI * 2) * 14
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var hr1 = 'M' + clX(cx - 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 90).toFixed(1) + ' ' + clX(cx + 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1)
                var hr2 = 'M' + clX(cx + 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 6).toFixed(1) + ' ' + clX(cx - 98).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1)
                state.yaozongStrokes.push({ d: hr1, color: '#3cb896', width: 5.6, opacity: 0.78 * op2 },
                    { d: hr2, color: '#9cf296', width: 4.2, opacity: 0.86 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.yaozongShotKey !== 20) { state.yaozongShotKey = 20; state.glintAt = time; state.spawnYaozongSparks(cx, feetY - 56, time) }
            tx = cx; ty = crownTop - 30; tang = Math.sin(p3 * Math.PI * 2) * 10
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var hl = 'M' + clX(cx - 108).toFixed(1) + ' ' + clY(feetY - 10).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 38).toFixed(1) + ' ' + clX(cx + 108).toFixed(1) + ' ' + clY(feetY - 10).toFixed(1)
                state.yaozongStrokes.push({ d: hl, color: '#3cb896', width: 7.4, opacity: 0.76 * op3 },
                    { d: hl, color: '#fff6d6', width: 2.8, opacity: 0.94 * op3 })
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 18 : 11
        var blend = approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepDaozongProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.daozongStrokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 118; ty = s.groundY - 5; tang = 178; tscale = 0.86
    } else if (action === 'rest') {
        tfront = true; tx = cx + 48; ty = feetY - 38; tang = -14 + Math.sin(time * 1.4) * 2; tscale = 0.94
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = clamp(sim.actionTime / durations.signature, 0, 1)
        if (p < 0.24) {
            var u0 = Rig.smooth(0, 0.24, p)
            tx = cx - 34; ty = feetY - 40; tang = mix(-128, -172, u0)
        } else if (p < 0.46) {
            var u1 = (p - 0.24) / 0.22
            tx = cx + 64; ty = feetY - 52; tang = mix(-172, 4, u1)
            if (u1 > 0.35 && state.daozongSigStage < 1) { state.daozongSigStage = 1; state.glintAt = time; state.spawnDaozongSparks(cx + 68, feetY - 46, time) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u1)
                var issen = 'M' + clX(cx - 122).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'L' + clX(cx + 122).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1)
                var issen2 = 'M' + clX(cx - 98).toFixed(1) + ' ' + clY(feetY - 64).toFixed(1) + 'L' + clX(cx + 108).toFixed(1) + ' ' + clY(feetY - 26).toFixed(1)
                state.daozongStrokes.push({ d: issen, color: '#4a85e8', width: 8.6, opacity: 0.82 * op },
                    { d: issen, color: '#ffffff', width: 2.8, opacity: 0.98 * op },
                    { d: issen2, color: '#e3f1ff', width: 2.4, opacity: 0.86 * op })
            }
        } else if (p < 0.84) {
            var u2 = (p - 0.46) / 0.38
            tx = cx + 48; ty = feetY - 52; tang = mix(16, -34, Rig.smooth(0, 0.4, u2))
            if (u2 > 0.30 && state.daozongSigStage < 2) { state.daozongSigStage = 2; state.spawnDaozongSparks(cx + 50, feetY - 54, time) }
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * clamp(u2 / 0.85, 0, 1))
                var sl = 'M' + clX(cx - 88).toFixed(1) + ' ' + clY(feetY - 22).toFixed(1) + 'Q' + clX(cx + 16).toFixed(1) + ' ' + clY(feetY - 82).toFixed(1) + ' ' + clX(cx + 114).toFixed(1) + ' ' + clY(feetY - 24).toFixed(1)
                state.daozongStrokes.push({ d: sl, color: '#4a85e8', width: 6.4, opacity: 0.74 * op2 },
                    { d: sl, color: '#e3f1ff', width: 2.2, opacity: 0.92 * op2 })
            }
        } else {
            var ret = Rig.smooth(0.84, 1.0, p)
            if (backPose) { tx = mix(cx + 46, backPose.x, ret); ty = mix(feetY - 46, backPose.y, ret); tang = mix(-34, backPose.angleDeg, ret); tfront = ret < 0.40 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.98
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            var si = Math.floor(p1 * 2), su = p1 * 2 - si
            if (motion && si !== state.daozongShotKey) { state.daozongShotKey = si; state.spawnDaozongSparks(cx + (si === 0 ? 52 : -52), feetY - 46, time) }
            tx = cx + (si === 0 ? 58 : -58); ty = feetY - 46; tang = si === 0 ? mix(-50, 24, su) : mix(-130, -204, su)
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * su)
                var d1 = si === 0
                    ? 'M' + clX(cx - 24).toFixed(1) + ' ' + clY(feetY - 76).toFixed(1) + 'L' + clX(cx + 118).toFixed(1) + ' ' + clY(feetY - 18).toFixed(1)
                    : 'M' + clX(cx + 24).toFixed(1) + ' ' + clY(feetY - 76).toFixed(1) + 'L' + clX(cx - 118).toFixed(1) + ' ' + clY(feetY - 18).toFixed(1)
                state.daozongStrokes.push({ d: d1, color: '#4a85e8', width: 7.4, opacity: 0.78 * op1 },
                    { d: d1, color: '#ffffff', width: 2.4, opacity: 0.95 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.daozongShotKey) { state.daozongShotKey = Math.floor(p2 * 3) + 10; state.spawnDaozongSparks(cx, feetY - 50, time) }
            var th2 = p2 * Math.PI * 4
            tx = cx + Math.cos(th2) * 58; ty = feetY - 50 + Math.sin(th2) * 14; tang = th2 * 180 / Math.PI
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var v1 = 'M' + clX(cx - 104).toFixed(1) + ' ' + clY(feetY - 50).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 94).toFixed(1) + ' ' + clX(cx + 104).toFixed(1) + ' ' + clY(feetY - 50).toFixed(1)
                state.daozongStrokes.push({ d: v1, color: '#4a85e8', width: 6.0, opacity: 0.76 * op2 },
                    { d: v1, color: '#e3f1ff', width: 2.2, opacity: 0.92 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (p3 < 0.36) {
                tx = cx - 32; ty = feetY - 36; tang = -172
            } else {
                var df3 = clamp((p3 - 0.36) / 0.42, 0, 1)
                if (motion && state.daozongShotKey !== 20) { state.daozongShotKey = 20; state.glintAt = time; state.spawnDaozongSparks(cx + 68, feetY - 42, time) }
                tx = cx + 60; ty = feetY - 54; tang = mix(-172, -4, df3)
                if (!sim.privacy) {
                    var op3 = Math.sin(Math.PI * df3)
                    var full = 'M' + clX(cx - 126).toFixed(1) + ' ' + clY(feetY - 44).toFixed(1) + 'L' + clX(cx + 126).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1)
                    state.daozongStrokes.push({ d: full, color: '#4a85e8', width: 9.2, opacity: 0.82 * op3 },
                        { d: full, color: '#ffffff', width: 3.0, opacity: 0.98 * op3 })
                }
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 22 : 12
        var blend = approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepWanlingProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.wanlingStrokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 106; ty = s.groundY - 8; tang = 92; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 44; ty = feetY - 46; tang = 8 + Math.sin(time * 1.4) * 3; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = clamp(sim.actionTime / durations.signature, 0, 1)
        if (p < 0.84) {
            var u = p / 0.84
            tx = cx + 52; ty = feetY - 50; tang = -6 + Math.sin(u * Math.PI * 4) * 12
            if (u > 0.24 && state.wanlingSigStage < 1) { state.wanlingSigStage = 1; state.glintAt = time; state.spawnWanlingSparks(cx + 64, feetY - 50, time) }
            if (u > 0.54 && state.wanlingSigStage < 2) { state.wanlingSigStage = 2; state.spawnWanlingSparks(cx + 88, feetY - 56, time) }
            if (!sim.privacy && u > 0.18) {
                var sp = (u - 0.18) / 0.66
                var op = Math.sin(Math.PI * clamp(sp, 0, 1))
                // 3 blazing golden-jade meteor arrow trajectories fanning RIGHT!
                for (var a = -1; a <= 1; ++a) {
                    var ax0 = clX(cx + 58), ay0 = clY(feetY - 50)
                    var ax1 = clX(cx + 188), ay1 = clY(feetY - 52 + a * 26)
                    var ad = 'M' + ax0.toFixed(1) + ' ' + ay0.toFixed(1) + 'L' + ax1.toFixed(1) + ' ' + ay1.toFixed(1)
                    state.wanlingStrokes.push({ d: ad, color: a === 0 ? '#ffd66b' : '#e0a938', width: a === 0 ? 7.2 : 4.8, opacity: 0.84 * op },
                        { d: ad, color: '#fff5cc', width: 2.0, opacity: 0.96 * op })
                }
            }
        } else {
            var ret = Rig.smooth(0.84, 1.0, p)
            if (backPose) { tx = mix(cx + 42, backPose.x, ret); ty = mix(feetY - 48, backPose.y, ret); tang = mix(-8, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.98
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            var si = Math.floor(p1 * 3), su = p1 * 3 - si
            if (motion && si !== state.wanlingShotKey) { state.wanlingShotKey = si; state.spawnWanlingSparks(cx + 62, feetY - 48, time) }
            tx = cx + 52; ty = feetY - 48; tang = -14 + si * 10
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * su)
                var dy = (si - 1) * 26
                var shot = 'M' + clX(cx + 56).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'L' + clX(cx + 184).toFixed(1) + ' ' + clY(feetY - 48 + dy).toFixed(1)
                state.wanlingStrokes.push({ d: shot, color: '#e0a938', width: 6.4, opacity: 0.82 * op1 },
                    { d: shot, color: '#7edb78', width: 2.2, opacity: 0.94 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.wanlingShotKey) { state.wanlingShotKey = Math.floor(p2 * 3) + 10; state.spawnWanlingSparks(cx + 28, feetY - 42, time) }
            tx = cx + 44; ty = feetY - 46; tang = 32
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                for (var r = -1; r <= 1; ++r) {
                    var rx0 = clX(cx + 20 + r * 36), rx1 = clX(cx + 56 + r * 44)
                    var rain = 'M' + rx0.toFixed(1) + ' ' + clY(feetY - 78).toFixed(1) + 'L' + rx1.toFixed(1) + ' ' + clY(feetY - 4).toFixed(1)
                    state.wanlingStrokes.push({ d: rain, color: '#e0a938', width: 5.4, opacity: 0.80 * op2 },
                        { d: rain, color: '#fff5cc', width: 2.0, opacity: 0.94 * op2 })
                }
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (p3 < 0.42) {
                tx = cx + 48; ty = feetY - 46; tang = -6
            } else {
                var sh3 = clamp((p3 - 0.42) / 0.40, 0, 1)
                if (motion && state.wanlingShotKey !== 20) { state.wanlingShotKey = 20; state.glintAt = time; state.spawnWanlingSparks(cx + 76, feetY - 48, time) }
                tx = cx + 56; ty = feetY - 48; tang = mix(-6, -16, sh3)
                if (!sim.privacy) {
                    var op3 = Math.sin(Math.PI * sh3)
                    var pierc = 'M' + clX(cx + 42).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + 'L' + clX(cx + 208).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1)
                    var ribbon = 'M' + clX(cx + 48).toFixed(1) + ' ' + clY(feetY - 62).toFixed(1) + 'Q' + clX(cx + 124).toFixed(1) + ' ' + clY(feetY - 34).toFixed(1) + ' ' + clX(cx + 200).toFixed(1) + ' ' + clY(feetY - 56).toFixed(1)
                    state.wanlingStrokes.push({ d: pierc, color: '#e0a938', width: 8.8, opacity: 0.86 * op3 },
                        { d: pierc, color: '#ffffff', width: 2.8, opacity: 0.98 * op3 },
                        { d: ribbon, color: '#7edb78', width: 3.4, opacity: 0.84 * op3 })
                }
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 20 : 11
        var blend = approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepDuanshiProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.duanshiStrokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 112; ty = s.groundY - 10; tang = -24; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx + 44; ty = feetY - 40; tang = 22 + Math.sin(time * 1.4) * 5; tscale = 0.94
    } else if (action === 'signature') {
        tfront = true; tscale = 0.98
        var p = clamp(sim.actionTime / durations.signature, 0, 1)
        if (p < 0.82) {
            var u = p / 0.82
            tx = cx + Math.sin(u * Math.PI * 2) * 54; ty = feetY - 50 - Math.sin(Math.PI * u) * 18; tang = Math.sin(u * Math.PI * 4) * 42
            if (u > 0.28 && state.duanshiSigStage < 1) { state.duanshiSigStage = 1; state.glintAt = time; state.spawnDuanshiSparks(cx, feetY - 48, time) }
            if (u > 0.62 && state.duanshiSigStage < 2) { state.duanshiSigStage = 2; state.spawnDuanshiSparks(cx - 46, feetY - 56, time) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                var cw1 = 'M' + clX(cx - 118).toFixed(1) + ' ' + clY(feetY - 64).toFixed(1) + 'C' + clX(cx - 42).toFixed(1) + ' ' + clY(feetY - 106).toFixed(1) + ' ' + clX(cx + 42).toFixed(1) + ' ' + clY(feetY + 6).toFixed(1) + ' ' + clX(cx + 118).toFixed(1) + ' ' + clY(feetY - 56).toFixed(1)
                state.duanshiStrokes.push({ d: cw1, color: '#5fb7e6', width: 7.8, opacity: 0.78 * op },
                    { d: cw1, color: '#eefaff', width: 2.8, opacity: 0.94 * op })
            }
        } else {
            var ret = Rig.smooth(0.82, 1.0, p)
            if (backPose) { tx = mix(cx + 44, backPose.x, ret); ty = mix(feetY - 44, backPose.y, ret); tang = mix(18, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.98
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            var si = Math.floor(p1 * 2), su = p1 * 2 - si
            if (motion && si !== state.duanshiShotKey) { state.duanshiShotKey = si; state.spawnDuanshiSparks(cx - 56, feetY - 50, time) }
            tx = cx - 48; ty = feetY - 48; tang = -24 - Math.sin(Math.PI * su) * 34
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * su)
                var wbl = 'M' + clX(cx - 32).toFixed(1) + ' ' + clY(feetY - 72).toFixed(1) + 'Q' + clX(cx - 128).toFixed(1) + ' ' + clY(feetY - 48).toFixed(1) + ' ' + clX(cx - 88).toFixed(1) + ' ' + clY(feetY - 18).toFixed(1)
                state.duanshiStrokes.push({ d: wbl, color: '#5fb7e6', width: 7.4, opacity: 0.80 * op1 },
                    { d: wbl, color: '#ffffff', width: 2.6, opacity: 0.95 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.duanshiShotKey) { state.duanshiShotKey = Math.floor(p2 * 3) + 10; state.spawnDuanshiSparks(cx, crownTop - 10, time) }
            tx = cx + Math.sin(p2 * Math.PI * 2) * 36; ty = crownTop - 26; tang = Math.sin(p2 * Math.PI * 4) * 28
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var cld = 'M' + clX(cx - 104).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + ' ' + clX(cx + 104).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                state.duanshiStrokes.push({ d: cld, color: '#5fb7e6', width: 6.4, opacity: 0.78 * op2 },
                    { d: cld, color: '#eefaff', width: 2.6, opacity: 0.94 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.duanshiShotKey !== 20) { state.duanshiShotKey = 20; state.glintAt = time; state.spawnDuanshiSparks(cx + 50, feetY - 48, time) }
            tx = cx + 48; ty = feetY - 50; tang = mix(-32, 34, p3)
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var rib = 'M' + clX(cx - 118).toFixed(1) + ' ' + clY(feetY - 38).toFixed(1) + 'C' + clX(cx - 38).toFixed(1) + ' ' + clY(feetY - 94).toFixed(1) + ' ' + clX(cx + 38).toFixed(1) + ' ' + clY(feetY + 4).toFixed(1) + ' ' + clX(cx + 118).toFixed(1) + ' ' + clY(feetY - 46).toFixed(1)
                state.duanshiStrokes.push({ d: rib, color: '#5fb7e6', width: 8.2, opacity: 0.80 * op3 },
                    { d: rib, color: '#ffe285', width: 2.6, opacity: 0.94 * op3 })
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 18 : 11
        var blend = approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
        hitRect: docked && backPose ? backPose.hitRect : makeHitRect(slot.x, slot.y, pw, ph, slot.angle, slot.scale)
    }]
}

function stepWuxianglouProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses) {
    var art = sim.art, kit = art.normalKit, s = Anatomy.normalScene
    var time = sim.time, action = sim.action
    var pr = art.rects[kit.propPart], pw = pr[2] * art.scale, ph = pr[3] * art.scale
    var slot = state.propSlots[0], backPose = backPoses && backPoses[0]
    var tx = backPose ? backPose.x : cx, ty = backPose ? backPose.y : feetY - 56
    var tang = backPose ? backPose.angleDeg : 0, tscale = backPose ? (backPose.scaleX || 1) : 1
    var tfront = false, docked = false
    state.wuxianglouStrokes = []

    if (action === 'sleep') {
        tfront = true; tx = cx - 104; ty = s.groundY - 14; tang = -78; tscale = 0.88
    } else if (action === 'rest') {
        tfront = true; tx = cx - 48; ty = feetY - 48 + Math.sin(time * 2.0) * 3; tang = Math.sin(time * 1.6) * 8; tscale = 0.92
    } else if (action === 'signature') {
        tfront = true; tscale = 0.96
        var p = clamp(sim.actionTime / durations.signature, 0, 1)
        if (p < 0.84) {
            var u = p / 0.84
            tx = cx + 62 + Math.sin(u * Math.PI * 2) * 16; ty = feetY - 50 - Math.sin(u * Math.PI * 2) * 12
            tang = Math.sin(u * Math.PI * 4) * 18
            if (u > 0.25 && state.wuxianglouSigStage < 1) { state.wuxianglouSigStage = 1; state.glintAt = time; state.spawnWuxianglouSparks(tx, ty, time) }
            if (u > 0.65 && state.wuxianglouSigStage < 2) { state.wuxianglouSigStage = 2; state.spawnWuxianglouSparks(cx, crownTop - 16, time) }
            if (!sim.privacy) {
                var op = Math.sin(Math.PI * u)
                var w1 = 'M' + clX(cx - 46).toFixed(1) + ' ' + clY(feetY - 56).toFixed(1) + 'Q' + clX(cx + 12).toFixed(1) + ' ' + clY(feetY - 88).toFixed(1) + ' ' + clX(tx).toFixed(1) + ' ' + clY(ty - 20).toFixed(1)
                var w2 = 'M' + clX(cx - 46).toFixed(1) + ' ' + clY(feetY - 44).toFixed(1) + 'Q' + clX(cx + 22).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1) + ' ' + clX(tx).toFixed(1) + ' ' + clY(ty + 18).toFixed(1)
                state.wuxianglouStrokes.push({ d: w1, color: '#e86898', width: 4.8, opacity: 0.80 * op },
                    { d: w1, color: '#ffe38f', width: 1.8, opacity: 0.92 * op },
                    { d: w2, color: '#c474e8', width: 4.2, opacity: 0.78 * op })
            }
        } else {
            var ret = Rig.smooth(0.84, 1.0, p)
            if (backPose) { tx = mix(cx + 50, backPose.x, ret); ty = mix(feetY - 48, backPose.y, ret); tang = mix(10, backPose.angleDeg, ret); tfront = ret < 0.42 }
        }
    } else if (practicing) {
        tfront = true; tscale = 0.96
        var cyc = (sim.actionTime % 5.6) / 5.6
        if (cyc < 0.34) {
            var p1 = cyc / 0.34
            if (motion && Math.floor(p1 * 2) !== state.wuxianglouShotKey) { state.wuxianglouShotKey = Math.floor(p1 * 2); state.spawnWuxianglouSparks(cx + 56, feetY - 46, time) }
            tx = cx + Math.sin(p1 * Math.PI * 2) * 58; ty = feetY - 46 + Math.cos(p1 * Math.PI * 2) * 10; tang = Math.sin(p1 * Math.PI * 4) * 20
            if (!sim.privacy) {
                var op1 = Math.sin(Math.PI * p1)
                var s1 = 'M' + clX(cx - 108).toFixed(1) + ' ' + clY(feetY - 56).toFixed(1) + 'C' + clX(cx - 36).toFixed(1) + ' ' + clY(feetY - 94).toFixed(1) + ' ' + clX(cx + 36).toFixed(1) + ' ' + clY(feetY - 14).toFixed(1) + ' ' + clX(cx + 108).toFixed(1) + ' ' + clY(feetY - 52).toFixed(1)
                state.wuxianglouStrokes.push({ d: s1, color: '#c474e8', width: 5.8, opacity: 0.78 * op1 },
                    { d: s1, color: '#fce8ff', width: 2.0, opacity: 0.92 * op1 })
            }
        } else if (cyc < 0.68) {
            var p2 = (cyc - 0.34) / 0.34
            if (motion && Math.floor(p2 * 3) + 10 !== state.wuxianglouShotKey) { state.wuxianglouShotKey = Math.floor(p2 * 3) + 10; state.spawnWuxianglouSparks(cx, feetY - 48, time) }
            tx = cx + Math.cos(p2 * Math.PI * 2) * 64; ty = feetY - 52 + Math.sin(p2 * Math.PI * 2) * 16; tang = Math.sin(p2 * Math.PI * 2) * 16
            if (!sim.privacy) {
                var op2 = Math.sin(Math.PI * p2)
                var sp1 = 'M' + clX(cx - 92).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + ' ' + clX(cx + 92).toFixed(1) + ' ' + clY(feetY - 12).toFixed(1)
                state.wuxianglouStrokes.push({ d: sp1, color: '#c474e8', width: 6.4, opacity: 0.76 * op2 },
                    { d: sp1, color: '#ff82b8', width: 2.6, opacity: 0.90 * op2 })
            }
        } else {
            var p3 = (cyc - 0.68) / 0.32
            if (motion && state.wuxianglouShotKey !== 20) { state.wuxianglouShotKey = 20; state.glintAt = time; state.spawnWuxianglouSparks(cx + 46, feetY - 48, time) }
            tx = cx + 52; ty = feetY - 50 - Math.sin(p3 * Math.PI) * 16; tang = Math.sin(p3 * Math.PI * 2) * 14
            if (!sim.privacy) {
                var op3 = Math.sin(Math.PI * p3)
                var c1 = 'M' + clX(cx - 104).toFixed(1) + ' ' + clY(feetY - 78).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + ' ' + clX(cx + 104).toFixed(1) + ' ' + clY(feetY - 16).toFixed(1)
                var c2 = 'M' + clX(cx + 104).toFixed(1) + ' ' + clY(feetY - 78).toFixed(1) + 'Q' + clX(cx).toFixed(1) + ' ' + clY(feetY - 42).toFixed(1) + ' ' + clX(cx - 104).toFixed(1) + ' ' + clY(feetY - 16).toFixed(1)
                state.wuxianglouStrokes.push({ d: c1, color: '#e86898', width: 5.4, opacity: 0.80 * op3 },
                    { d: c2, color: '#c474e8', width: 5.4, opacity: 0.80 * op3 },
                    { d: c1, color: '#ffe38f', width: 1.8, opacity: 0.94 * op3 })
            }
        }
    } else {
        docked = true
    }

    if (!motion || !slot.init || docked) {
        slot.init = true; slot.x = tx; slot.y = ty; slot.angle = tang; slot.scale = tscale; slot.front = tfront
    } else {
        var rate = (action === 'signature' || practicing) ? 18 : 11
        var blend = approach(rate, dt)
        slot.x += (tx - slot.x) * blend; slot.y += (ty - slot.y) * blend
        slot.angle = angleApproach(slot.angle, tang, blend); slot.scale += (tscale - slot.scale) * blend; slot.front = tfront
    }
    return [{
        visible: !(sim.privacy && !docked), part: kit.propPart, x: slot.x, y: slot.y, width: pw, height: ph,
        angleDeg: slot.angle, scaleX: slot.scale, scaleY: slot.scale, front: slot.front,
        glint: docked && backPose ? backPose.glint : glintIntensity(state, time),
        accent: kit.accentLight, docked: docked,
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
    if (motion && action === 'signature' && !state.signatureDustDone && sim.actionTime >= durations.signature * (kit && kit.id === 'qixiu-chaidie' ? 0.82 : kit && kit.id === 'wanhua-hanmo' ? 0.80 : kit && kit.id === 'shaolin-chanzhang' ? 0.60 : kit && kit.id === 'cangjian-shuangjian' ? 0.57 : kit && kit.id === 'tiance-changqiang' ? 0.62 : kit && kit.id === 'changge-guqin' ? 0.68 : kit && kit.id === 'wudu-chongdi' ? 0.68 : kit && kit.id === 'tangmen-qianjinu' ? 0.74 : kit && (kit.id === 'mingjiao-wandao' || kit.id === 'gaibang-dagoubang' || kit.id === 'lingxuege-lianren' || kit.id === 'cangyun-dundao' || kit.id === 'badao-shuangdao' || kit.id === 'penglai-yusan' || kit.id === 'yantianzong-hundeng' || kit.id === 'yaozong-yaoxia' || kit.id === 'daozong-hengdao' || kit.id === 'wanling-changgong' || kit.id === 'duanshi-zheshan' || kit.id === 'wuxianglou-kuilei') ? 0.66 : 0.89)) {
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
        : (action === 'signature' && sim.actionTime < (kit && (kit.id === 'qixiu-chaidie' || kit.id === 'wanhua-hanmo' || kit.id === 'shaolin-chanzhang' || kit.id === 'cangjian-shuangjian' || kit.id === 'tiance-changqiang' || kit.id === 'changge-guqin' || kit.id === 'wudu-chongdi' || kit.id === 'tangmen-qianjinu' || kit.id === 'mingjiao-wandao' || kit.id === 'gaibang-dagoubang' || kit.id === 'lingxuege-lianren' || kit.id === 'cangyun-dundao' || kit.id === 'badao-shuangdao' || kit.id === 'penglai-yusan' || kit.id === 'yantianzong-hundeng' || kit.id === 'yaozong-yaoxia' || kit.id === 'daozong-hengdao' || kit.id === 'wanling-changgong' || kit.id === 'duanshi-zheshan' || kit.id === 'wuxianglou-kuilei') ? 1.90 : 1.35)) ? 0.72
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
        taiji: !!(kit && (kit.id === 'chunyang-xianling' || kit.id === 'qixiu-chaidie' || kit.id === 'wanhua-hanmo' || kit.id === 'shaolin-chanzhang' || kit.id === 'cangjian-shuangjian' || kit.id === 'tiance-changqiang' || kit.id === 'changge-guqin' || kit.id === 'wudu-chongdi' || kit.id === 'tangmen-qianjinu' || kit.id === 'mingjiao-wandao' || kit.id === 'gaibang-dagoubang' || kit.id === 'lingxuege-lianren' || kit.id === 'cangyun-dundao' || kit.id === 'badao-shuangdao' || kit.id === 'penglai-yusan' || kit.id === 'yantianzong-hundeng' || kit.id === 'yaozong-yaoxia' || kit.id === 'daozong-hengdao' || kit.id === 'wanling-changgong' || kit.id === 'duanshi-zheshan' || kit.id === 'wuxianglou-kuilei'))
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
            else if (kit.id === 'wudu-chongdi')
                props = stepWuduProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'tangmen-qianjinu')
                props = stepTangmenProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'mingjiao-wandao')
                props = stepMingjiaoProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'gaibang-dagoubang')
                props = stepGaibangProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'lingxuege-lianren')
                props = stepLingxuegeProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'cangyun-dundao')
                props = stepCangyunProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'badao-shuangdao')
                props = stepBadaoProps(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'penglai-yusan')
                props = stepPenglaiProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'yantianzong-hundeng')
                props = stepYantianzongProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'yaozong-yaoxia')
                props = stepYaozongProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'daozong-hengdao')
                props = stepDaozongProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'wanling-changgong')
                props = stepWanlingProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'duanshi-zheshan')
                props = stepDuanshiProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id === 'wuxianglou-kuilei')
                props = stepWuxianglouProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
            else if (kit.id !== 'qixiu-chaidie')
                props = stepChunyangProp(state, sim, dt, pose, kin, motion, cx, feetY, crownTop, practicing, backPoses)
        }
    } else {
        state.chunyangStrokes = []
        state.qixiuTrails = [[], []]
        state.wanhuaScroll = null
        state.wanhuaStrokes = []
        state.shaolinTrail = []
        state.shaolinStrokes = []
        state.cangjianTrails = [[], []]
        state.cangjianStrokes = []
        state.tianceStrokes = []
        state.changgeStrokes = []
        state.wuduStrokes = []
        state.tangmenStrokes = []
        state.mingjiaoStrokes = []
        state.gaibangStrokes = []
        state.lingxuegeStrokes = []
        state.cangyunStrokes = []
        state.badaoStrokes = []
        state.penglaiStrokes = []
        state.yantianzongStrokes = []
        state.yaozongStrokes = []
        state.daozongStrokes = []
        state.wanlingStrokes = []
        state.duanshiStrokes = []
        state.wuxianglouStrokes = []
    }
    if (!practicing && action !== 'signature') {
        state.chunyangStrokes = []
        state.qixiuTrails = [[], []]
        state.qixiuHaloStrokes = []
        state.shaolinTrail = []
        state.shaolinStrokes = []
        state.cangjianTrails = [[], []]
        state.cangjianStrokes = []
        state.tianceStrokes = []
        state.changgeStrokes = []
        state.wuduStrokes = []
        state.tangmenStrokes = []
        state.mingjiaoStrokes = []
        state.gaibangStrokes = []
        state.lingxuegeStrokes = []
        state.cangyunStrokes = []
        state.badaoStrokes = []
        state.penglaiStrokes = []
        state.yantianzongStrokes = []
        state.yaozongStrokes = []
        state.daozongStrokes = []
        state.wanlingStrokes = []
        state.duanshiStrokes = []
        state.wuxianglouStrokes = []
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
    var bubbleExtraLift = (kit && (kit.id === 'chunyang-xianling' || kit.id === 'qixiu-chaidie' || kit.id === 'wanhua-hanmo' || kit.id === 'shaolin-chanzhang' || kit.id === 'cangjian-shuangjian' || kit.id === 'tiance-changqiang' || kit.id === 'changge-guqin' || kit.id === 'wudu-chongdi' || kit.id === 'tangmen-qianjinu' || kit.id === 'mingjiao-wandao' || kit.id === 'gaibang-dagoubang' || kit.id === 'lingxuege-lianren' || kit.id === 'cangyun-dundao' || kit.id === 'badao-shuangdao' || kit.id === 'penglai-yusan' || kit.id === 'yantianzong-hundeng' || kit.id === 'yaozong-yaoxia' || kit.id === 'daozong-hengdao' || kit.id === 'wanling-changgong' || kit.id === 'duanshi-zheshan' || kit.id === 'wuxianglou-kuilei') && action === 'signature') ? 44 : 0
    var bubble = {
        text: bOp > 0.02 ? state.bubbleText : '',
        opacity: bOp,
        x: cx,
        y: Math.max(s.top + 14, crownTop - 32 - bubbleExtraLift - (1 - bOp) * 6)
    }

    var strokes = []
    if (kit && kit.id === 'chunyang-xianling' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.chunyangStrokes
    else if (kit && kit.id === 'wanhua-hanmo' && !sim.privacy && (practicing || action === 'signature'))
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
    else if (kit && kit.id === 'wudu-chongdi' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.wuduStrokes
    else if (kit && kit.id === 'tangmen-qianjinu' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.tangmenStrokes
    else if (kit && kit.id === 'mingjiao-wandao' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.mingjiaoStrokes
    else if (kit && kit.id === 'gaibang-dagoubang' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.gaibangStrokes
    else if (kit && kit.id === 'lingxuege-lianren' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.lingxuegeStrokes
    else if (kit && kit.id === 'cangyun-dundao' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.cangyunStrokes
    else if (kit && kit.id === 'badao-shuangdao' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.badaoStrokes
    else if (kit && kit.id === 'penglai-yusan' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.penglaiStrokes
    else if (kit && kit.id === 'yantianzong-hundeng' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.yantianzongStrokes
    else if (kit && kit.id === 'yaozong-yaoxia' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.yaozongStrokes
    else if (kit && kit.id === 'daozong-hengdao' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.daozongStrokes
    else if (kit && kit.id === 'wanling-changgong' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.wanlingStrokes
    else if (kit && kit.id === 'duanshi-zheshan' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.duanshiStrokes
    else if (kit && kit.id === 'wuxianglou-kuilei' && !sim.privacy && (practicing || action === 'signature'))
        strokes = state.wuxianglouStrokes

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
