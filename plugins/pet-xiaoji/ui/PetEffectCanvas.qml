import QtQuick
import "PetAnatomy.js" as Anatomy

// 粒子和轨迹在场景坐标中留下，身体或双手移动时不带走已经释放的特效。
Canvas {
    id: root
    required property var pose
    required property Repeater layers
    required property var sceneBox
    property var tracks: []
    property real lastTime: -1
    property bool canvasDirty: false
    readonly property real resolution: Math.min(1, 960 / Math.max(1, sceneBox.width, sceneBox.height))
    width: Math.ceil(sceneBox.width * resolution)
    height: Math.ceil(sceneBox.height * resolution)
    x: (sceneBox.left - pose.originX) / pose.art.scale
    y: (sceneBox.top - pose.originY) / pose.art.scale
    scale: 1 / (pose.art.scale * resolution)
    transformOrigin: Item.TopLeft
    smooth: false

    function hasActiveWork() {
        for (let i = 0; i < root.tracks.length; ++i) {
            const state = root.tracks[i]
            if (state && ((state.drops && state.drops.length > 0) || (state.points && state.points.length > 0)))
                return true
        }
        for (let i = 0; i < root.layers.count; ++i) {
            const node = root.layers.itemAt(i)
            if (node && node.visible && (node.part.emitter || node.part.trail))
                return true
        }
        return false
    }

    onPoseChanged: {
        if (root.visible && (root.hasActiveWork() || root.canvasDirty))
            requestPaint()
    }
    onVisibleChanged: {
        if (visible && (root.hasActiveWork() || root.canvasDirty))
            requestPaint()
    }

    // 按每秒发射量积累余数，低帧率下将粒子均摊到两次采样之间。
    function emitDrops(state, source, spec, now, dt, begin, unit) {
        const amount = state.credit + dt * (spec.rate ?? 12)
        const count = Math.floor(amount) + (begin ? spec.burst ?? 0 : 0)
        state.credit = amount - Math.floor(amount)
        const previous = state.previous ?? source
        for (let i = 0; i < count; ++i) {
            const t = (i + 1) / count
            const angle = ((spec.angle ?? -90) + (Math.random() - .5) * (spec.spread ?? 60)) * Math.PI / 180
            const speed = (spec.speed ?? 32) * unit * (.75 + .5 * Math.random())
            state.drops.push({born: now - dt * (1 - t), life: spec.life ?? .6,
                x: previous.x + (source.x - previous.x) * t, y: previous.y + (source.y - previous.y) * t,
                vx: speed * Math.cos(angle), vy: speed * Math.sin(angle), gravity: (spec.gravity ?? 60) * unit,
                size: (spec.size ?? 1.5) * unit * (.7 + .6 * Math.random()), alpha: source.alpha})
        }
        // 快速循环的瞬发动作只保留最近一批可见粒子。
        if (state.drops.length > 256) state.drops.splice(0, state.drops.length - 256)
    }

    // 采用恒加速度抛物线，按真实存活时间淡出，避免帧率改变飞行距离。
    function drawDrops(ctx, state, now, color) {
        ctx.fillStyle = color
        let live = 0
        for (const drop of state.drops) {
            const age = now - drop.born
            if (age >= drop.life) continue
            state.drops[live++] = drop
            const remaining = 1 - age / drop.life
            const side = Math.max(1, Math.round(drop.size * Math.sqrt(remaining)))
            ctx.globalAlpha = remaining * drop.alpha
            ctx.fillRect(Math.round(drop.x + age * drop.vx - side / 2),
                         Math.round(drop.y + age * (drop.vy + age * drop.gravity / 2) - side / 2), side, side)
        }
        state.drops.length = live
    }

    // 依照点的年龄收窄并淡出尾迹。新一轮动作从新笔画开始，避免跨屏连线。
    function drawTrail(ctx, points, now, spec, color, unit) {
        const life = spec.life ?? .25
        while (points.length && now - points[0].time >= life) points.shift()
        ctx.strokeStyle = spec.color ?? color
        ctx.lineCap = "round"
        for (let i = 1; i < points.length; ++i) {
            const tip = points[i]
            if (tip.begin) continue
            const remaining = 1 - (now - tip.time) / life
            ctx.globalAlpha = remaining * tip.alpha
            ctx.lineWidth = (spec.width ?? 2) * unit * remaining
            ctx.beginPath()
            ctx.moveTo(points[i - 1].x, points[i - 1].y)
            ctx.lineTo(tip.x, tip.y)
            ctx.stroke()
        }
    }

    // 与角色同帧取样，图层退出显示区间后停止发射，已发出的粒子自然消散。
    onPaint: {
        const ctx = getContext("2d")
        ctx.reset()
        ctx.clearRect(0, 0, width, height)
        const now = root.pose.time
        if (now < root.lastTime) root.tracks = []
        const dt = root.lastTime < 0 ? 0 : Math.max(0, now - root.lastTime)
        root.lastTime = now
        const zoom = root.pose.art.scale * root.resolution
        const unit = Anatomy.unit * zoom
        root.tracks.length = root.layers.count
        for (let i = 0; i < root.layers.count; ++i) {
            const node = root.layers.itemAt(i)
            if (!node || (!node.part.emitter && !node.part.trail)) continue
            const part = node.part
            let state = root.tracks[i]
            if (!state || state.node !== node) {
                state = {node: node, drops: [], points: [], credit: 0, previous: null}
                root.tracks[i] = state
            }
            if (node.visible) {
                // 既识别外部重播，也识别常驻和循环动作自己的时间回绕。
                const begin = !state.previous || node.timeline < state.progress
                    || (part.when !== "always" && (state.serial !== root.pose.serial || state.clipName !== root.pose.clipName))
                if (begin) { state.previous = null; state.credit = 0 }
                const source = {time: now, begin: begin, alpha: node.opacity,
                    x: (root.pose.originX - root.sceneBox.left) * root.resolution + (node.x + node.width / 2) * zoom,
                    y: (root.pose.originY - root.sceneBox.top) * root.resolution + (node.y + node.height / 2) * zoom}
                if (part.emitter) root.emitDrops(state, source, part.emitter, now, begin ? 0 : dt, begin, unit)
                if (part.trail && (begin || dt > 0)) state.points.push(source)
                state.previous = source
                state.serial = root.pose.serial
                state.clipName = root.pose.clipName
                state.progress = node.timeline
            } else state.previous = null
            if (part.trail) root.drawTrail(ctx, state.points, now, part.trail, part.color, unit)
            if (part.emitter) root.drawDrops(ctx, state, now, part.emitter.color ?? part.color)
        }
        let anyRemaining = false
        for (let i = 0; i < root.tracks.length; ++i) {
            const state = root.tracks[i]
            if (state && ((state.drops && state.drops.length > 0) || (state.points && state.points.length > 0) || state.previous !== null)) {
                anyRemaining = true
                break
            }
        }
        root.canvasDirty = anyRemaining
    }
}
