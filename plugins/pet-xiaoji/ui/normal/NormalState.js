.pragma library
.import "../PetAnatomy.js" as Anatomy
.import "NormalStrokeKit.js" as Kit

// 正常模式通用状态机、粒子发射器与台词气泡（不含任何门派硬编码）。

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

// 像素风格粒子矢量路径（单位格居中于 0,0，由 QML/SVG 按 size 缩放）。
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

function pickLine(art, kind, serial) {
    var kit = art && art.normalKit
    var list = (kit && kit.lines && kit.lines[kind] && kit.lines[kind].length)
        ? kit.lines[kind] : (defaultLines[kind] || null)
    if (!list || !list.length) return ''
    return list[Math.abs(serial || 0) % list.length]
}

function State(art) {
    this.art = art
    this.reset()
}

// 换皮肤或离开桌宠模式时，同时丢弃握持、收招、轮换顺序和轨迹历史。
State.prototype.reset = function() {
    var kit = this.art && this.art.normalKit
    var s = Anatomy.normalScene
    var count = kit ? Kit.kitPropParts(kit).length : 0
    this.propSlots = []
    for (var i = 0; i < count; ++i) {
        this.propSlots.push({ init: false, x: s.centerX, y: 230, angle: 134, scale: 1, front: false })
    }
    this.auraOpacity = 0
    this.auraAngle = 0
    this.orbitAngle = -0.55
    this.trailAt = -10
    this.slashTime = -10
    this.nextGlint = 3.2
    this.glintAt = -10
    this.particles = []
    this.lastAction = ''
    this.lastSerial = -1
    this.walkStepIndex = -1
    this.signatureDustDone = false
    this.signatureBloomDone = false
    this.formStart = 0
    this.nextTake = { signature: 0, practice: 0 }
    this.contactMark = null
    this.bladesTogether = false
    this.lastForm = null
    this.footprints = []
    this.tipTrails = [[], []]
    this.crossCycle = -1
    this.rainCycle = -1
    this.sealCycle = -1
    // 未升级门派的旧版局部状态统一收口到 legacy，不再为每个门派平铺重复字段。
    this.legacy = { sigStage: 0, shotKey: -1, auxKey: -1, strokes: [] }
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

// 只记录连发亮度的时间，不在每次触发时切换主手或扰动正在播放的关节。
State.prototype.pulseOutput = function(time) {
    if (time - this.slashTime >= 0.48) {
        this.slashTime = time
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

// 通用径向粒子绽放：各门派传入各自的配色与形态配置，避免在状态机里堆积二十份雷同函数。
State.prototype.spawnBurst = function(cx, cy, time, spec) {
    var count = spec.count || 10
    var colors = spec.colors
    var phase = spec.phase !== undefined ? spec.phase : 0.16
    var rx = spec.rx !== undefined ? spec.rx : 14
    var ry = spec.ry !== undefined ? spec.ry : 10
    var spdBase = spec.speed !== undefined ? spec.speed : 46
    var spdAlt = spec.speedAlt !== undefined ? spec.speedAlt : 20
    var vyScale = spec.vyScale !== undefined ? spec.vyScale : 0.55
    var vyBias = spec.vyBias !== undefined ? spec.vyBias : -16
    var lifeBase = spec.life !== undefined ? spec.life : 0.76
    var lifeAlt = spec.lifeAlt !== undefined ? spec.lifeAlt : 0.14
    var accent = spec.accent || '#ffffff'
    for (var i = 0; i < count; ++i) {
        var th = (i / count) * Math.PI * 2 + phase
        var spd = spdBase + (i % 2) * spdAlt
        var kind = typeof spec.kind === 'function' ? spec.kind(i)
            : (i % 2 === 0 ? (spec.kindA || 'star') : (spec.kindB || 'mote'))
        var size = typeof spec.size === 'function' ? spec.size(i)
            : (i % 2 === 0 ? (spec.sizeA || 3.2) : (spec.sizeB || 2.6))
        this.spawn({
            kind: kind,
            x: cx + Math.cos(th) * rx,
            y: cy + Math.sin(th) * ry,
            vx: Math.cos(th) * spd,
            vy: Math.sin(th) * spd * vyScale + vyBias,
            size: size,
            born: time,
            life: lifeBase + (i % 2) * lifeAlt,
            color: colors[i % colors.length],
            accent: accent
        })
    }
}

// 进招时重置特效和落步记录，保留停手所需的关节。气泡取当前招式名，避免与按次轮换错位。
State.prototype.onActionEnter = function(action, serial, time, cx, cy, crownY, form, hasMartialForm) {
    var kit = this.art && this.art.normalKit
    var accent = kit ? kit.accent : '#ffe078'
    this.walkStepIndex = -1
    this.footprints.length = 0
    this.signatureDustDone = false
    this.signatureBloomDone = false
    this.contactMark = null
    this.bladesTogether = false
    this.tipTrails = [[], []]
    this.crossCycle = -1
    this.rainCycle = -1
    this.sealCycle = -1
    this.legacy.sigStage = 0
    this.legacy.shotKey = -1
    this.legacy.auxKey = -1
    this.legacy.strokes = []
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
        if (!hasMartialForm) {
            this.spawnStar(cx - 56, cy - 28, time, accent, 0.12)
            this.spawnStar(cx + 58, cy - 34, time, '#eefaff', 0.22)
        }
        var skill = form && form.special
        this.triggerBubble(skill ? skill.name : pickLine(this.art, 'signature', serial), time, skill ? durations.signature : 2.1)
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
