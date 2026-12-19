.pragma library

// 手部选项只接受已知字段。肩点相对于原始图片，左右按画面方向计算。
function validateHands(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)
        || !["full", "typing", "hidden"].includes(input.mode))
        throw Error(qsTr("请选择完整手臂、仅敲键掌心或隐藏手部"))
    const result = {mode: input.mode}
    for (const key of ["armColor", "pawColor", "outlineColor", "armShadeColor"]) {
        if (input[key] === undefined) continue
        if (typeof input[key] !== "string" || !/^#[0-9a-f]{6}$/i.test(input[key]))
            throw Error(qsTr("手部颜色应为 #RRGGBB"))
        result[key] = input[key]
    }
    for (const key of ["leftShoulder", "rightShoulder"]) {
        const p = input[key]
        if (p === undefined) continue
        if (!Array.isArray(p) || p.length !== 2 || !p.every(n => Number.isFinite(n) && n >= 0 && n <= 1))
            throw Error(qsTr("肩点坐标应在 0 到 1 之间"))
        result[key] = [p[0], p[1]]
    }
    for (const key of ["armWidth", "pawScale", "reach"]) {
        const n = input[key]
        if (n === undefined) continue
        if (!Number.isFinite(n) || n < 0.5 || n > 1.5)
            throw Error(qsTr("手部比例应在 0.5 到 1.5 之间"))
        result[key] = n
    }
    return result
}

// 键盘坐姿独立于普通模式的图层偏移，省略的参数由当前配列自动适配。
function validateDesk(input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
        throw Error(qsTr("键盘坐姿应为对象"))
    const desk = numbers(input, {seat: [0, 1]})
    // 只排除不能用于场景变换的数值，保留有限的正倍率和双向位移。
    for (const key of ["scale", "offsetX", "offsetY"]) {
        const n = input[key]
        if (n === undefined) continue
        if (!Number.isFinite(n) || !Number.isFinite(Math.fround(n * 100000))
            || (key === "scale" && (n <= 0 || !Number.isFinite(Math.fround(100000 / n)))))
            throw Error(qsTr("无效的坐姿参数") + " " + key)
        desk[key] = n
    }
    return desk
}

var actions = ["pet","hop","dance","waving","blink","stretch","yawn","look","ruffle"]
var triggers = ["signature","practice","idle","sleep","pamper","wake","rest","finish","waiting"]
var bodyKeys = {"at":[0,1],"x":[-60,60],"y":[-60,60],"leftX":[-60,60],"leftY":[-60,60],"rightX":[-60,60],"rightY":[-60,60],"eyes":[0,1]}
var effectKeys = {"at":[0,1],"x":[-120,120],"y":[-120,120],"angle":[-720,720],"scale":[0,4],"opacity":[0,1]}

var easingModes = ["smooth","linear","in","out"]
var curveKeys = {curveX: [-120,120], curveY: [-120,120]}
var emissionKeys = {rate: [0,64], burst: [0,48], life: [.08,3], speed: [0,200],
                    angle: [-360,360], spread: [0,360], gravity: [-300,300], size: [.5,12]}
var trailKeys = {life: [.05,1], width: [.5,20]}

// 每一段从当前关键帧出发，缓动控制速度，弧线偏移只影响身体或图层的中心点。
function frames(input, fields) {
    if (!Array.isArray(input) || input.length < 2 || input.length > 32 || input[0]?.at !== 0 || input[input.length - 1]?.at !== 1)
        throw Error(qsTr("关键帧需要从 0 到 1，共 2 至 32 帧"))
    const ranges = Object.assign({}, fields, curveKeys)
    const allowed = Object.keys(ranges).concat(["ease"])
    let previous = -1
    return input.map(frame => {
        if (!frame || !Number.isFinite(frame.at) || frame.at <= previous || Object.keys(frame).some(k => !allowed.includes(k)))
            throw Error(qsTr("请检查关键帧字段和时间顺序"))
        previous = frame.at
        const result = numbers(frame, ranges)
        if (frame.ease !== undefined) {
            if (!easingModes.includes(frame.ease)) throw Error(qsTr("关键帧缓动方式无效"))
            result.ease = frame.ease
        }
        return result
    })
}

// 以两帧间的时间比例采样，曲线在两端归零，避免切段时发生跳变。
function sample(track, progress) {
    if (!track) return null
    let i = 1
    while (i < track.length - 1 && track[i].at < progress) ++i
    const a = track[i - 1], b = track[i]
    const t = Math.min(1, Math.max(0, (progress - a.at) / (b.at - a.at)))
    const u = a.ease === "linear" ? t : a.ease === "in" ? t * t
        : a.ease === "out" ? t * (2 - t) : t * t * (3 - 2 * t)
    const out = {}
    for (const k of Object.keys(a).concat(Object.keys(b))) {
        if (k === "ease" || k === "curveX" || k === "curveY" || k === "at" || out[k] !== undefined) continue
        const fallback = ["eyes","scale","opacity"].includes(k) ? 1 : 0
        const start = a[k] ?? fallback
        out[k] = start + ((b[k] ?? fallback) - start) * u
    }
    const arc = 4 * u * (1 - u)
    if (a.curveX) out.x = (out.x ?? 0) + a.curveX * arc
    if (a.curveY) out.y = (out.y ?? 0) + a.curveY * arc
    return out
}

// 主动作从零开始，后续段只允许选择基础动作，禁止递归调用角色动作。
function phases(input) {
    if (!Array.isArray(input) || input.length > 7) throw Error(qsTr("动作最多追加七段"))
    let last = 0
    return input.map(step => {
        if (!Number.isFinite(step?.at) || step.at <= last || step.at >= 1 || !actions.includes(step.motion))
            throw Error(qsTr("动作分段必须使用基础动作，起点在 0 和 1 之间严格递增"))
        last = step.at
        return {at: step.at, motion: step.motion}
    })
}

// 粒子和拖尾仅接收声明过的参数，颜色省略时沿用所属图层的颜色。
function effectOptions(input, ranges) {
    const allowed = Object.keys(ranges).concat(["color"])
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k => !allowed.includes(k)))
        throw Error(qsTr("请检查特效参数"))
    const result = numbers(input, ranges)
    if (input.color !== undefined) {
        if (typeof input.color !== "string" || !/^#[0-9a-f]{6}$/i.test(input.color)) throw Error(qsTr("特效颜色无效"))
        result.color = input.color
    }
    if (result.burst !== undefined && !Number.isInteger(result.burst)) throw Error(qsTr("粒子数量应为整数"))
    return result
}

var roles = ["decoration","head","eyes","mouth","hair","cloth","arm","palm"]
var deviceRanges = {"keyboardX":[-40,40],"keyboardY":[-45,24],"keyboardScale":[0.75,1.15],"mouseX":[-40,60],"mouseY":[-60,40],"mouseScale":[0.6,1.4]}
var deviceColors = ["shell","top","ink","pressedTop","pressedInk","accentTop","mouseColor"]
var layerRanges = {"rotation":[-180,180],"swing":[-45,45],"period":[0.2,10],"moveX":[-40,40],"moveY":[-40,40],"pivotX":[0,1],"pivotY":[0,1],"start":[0,1],"end":[0,1]}

// 只接受内置符号或独立素材文件引用，角色配置不再携带像素正文。
function isAssetReference(asset) {
    return typeof asset === "string" && /^asset:[a-z0-9][a-z0-9_-]{0,47}$/.test(asset)
}

// MCP 有时会把返回值再次加上 asset: 前缀，保存前统一成单层引用。
function normalizeAssetReference(asset) {
    if (typeof asset !== "string") return asset
    while (asset.startsWith("asset:asset:")) asset = asset.slice(6)
    return asset
}

// 校验 MCP 上传的像素正文，并返回可写入素材文件的分段数据。
function parsePixelAsset(asset) {
    if (typeof asset !== "string" || !/^[1-9]\d{0,3}:[1-9]\d{0,3}:[0-9a-f]+$/i.test(asset))
        throw Error(qsTr("请上传有效的像素素材"))
    const parts = asset.split(":")
    const width = +parts[0], height = +parts[1], pixels = parts[2].toLowerCase()
    // 留足原生 MCP 请求封装空间，一张 8×6 的图集可容纳 48 帧 120×120 特效。
    if (width > 2048 || height > 2048 || width * height > 737280 || pixels.length !== width * height * 8)
        throw Error(qsTr("像素尺寸与数据不匹配"))
    return {width: width, height: height, pixels: pixels}
}

// 所有动效、坐标和缩放使用有限数值，未指定的字段保持原有绘制方式。
function numbers(input, ranges) {
    const result = {}
    for (const key of Object.keys(ranges)) {
        const n = input[key]
        if (n === undefined) continue
        if (!Number.isFinite(n) || n < ranges[key][0] || n > ranges[key][1])
            throw Error(qsTr("参数超出范围") + " " + key)
        result[key] = n
    }
    return result
}

// 局部更新只复制已有角色及明确允许的字段，最终仍由角色库完整校验。
function patch(item, changes) {
    if (!changes || typeof changes !== "object" || Array.isArray(changes) || !Object.keys(changes).length)
        throw Error(qsTr("请指定修改内容"))
    const next = Object.assign({}, item, {layers: item.layers.slice()})
    for (const key of Object.keys(changes)) {
        const v = changes[key]
        if (["base","line","touch","actions"].includes(key)) next[key] = v
        else if (["desk","hands","devices"].includes(key)) {
            if (v === null) delete next[key]
            else {
                if (typeof v !== "object" || Array.isArray(v)) throw Error(qsTr("请传入参数对象"))
                const allowed = key === "devices" ? Object.keys(deviceRanges).concat(deviceColors)
                    : key === "desk" ? ["scale","offsetX","offsetY","seat"]
                    : ["mode","leftShoulder","rightShoulder","armColor","armShadeColor","pawColor","outlineColor","armWidth","pawScale","reach"]
                next[key] = mergeFields(item[key], v, allowed)
            }
        } else if (key === "layers") {
            if (!Array.isArray(v) || v.length > 12) throw Error(qsTr("图层修改应为数组"))
            for (const edit of v) {
                if (!Number.isInteger(edit?.index) || edit.index < 0 || edit.index > next.layers.length)
                    throw Error(qsTr("图层序号无效"))
                const fields = Object.keys(layerRanges).concat(["anchor","asset","color","size","x","y","when","role","frames","sheet","plane","emitter","trail"])
                const part = mergeFields(next.layers[edit.index], edit, fields.concat(["index"]))
                delete part.index
                next.layers[edit.index] = part
            }
        } else throw Error(qsTr("不支持修改该字段") + " " + key)
    }
    return next
}

// 只合并一层，避免外部对象改写原型或共享的角色数据。
function mergeFields(previous, edits, allowed) {
    const result = Object.assign({}, previous || {})
    for (const key of Object.keys(edits)) {
        if (!allowed.includes(key)) throw Error(qsTr("未知参数") + " " + key)
        result[key] = edits[key]
    }
    return result
}

// 仅接收纯数据，所有素材均为限尺寸的 RGBA 像素或内置符号。
function validate(value, characters) {
    const custom = value?.actions === undefined ? [] : value.actions
    if (!Array.isArray(custom) || custom.length > 8) throw Error(qsTr("最多配置八个自定义动作"))
    const definitions = []
    const available = actions.slice()
    for (const action of custom) {
        if (typeof action?.name !== "string" || !/^custom_[a-zA-Z0-9_]{1,24}$/.test(action.name)
            || available.includes(action.name) || !actions.includes(action.motion))
            throw Error(qsTr("自定义动作名称重复或基础动作无效"))
        const spec = Object.assign({name: action.name, motion: action.motion}, numbers(action, {duration: [.2, 12]}))
        if (action.trigger !== undefined) {
            if (!triggers.includes(action.trigger) || definitions.some(d => d.trigger === action.trigger))
                throw Error(qsTr("动作触发条件无效或重复"))
            spec.trigger = action.trigger
        }
        if (action.line !== undefined) {
            if (typeof action.line !== "string" || action.line.length > 64 || /[<>\x00-\x1f]/.test(action.line)) throw Error(qsTr("动作台词无效"))
            spec.line = action.line
        }
        if (action.frames !== undefined) spec.frames = frames(action.frames, bodyKeys)
        if (action.phases !== undefined) spec.phases = phases(action.phases)
        definitions.push(spec)
        available.push(action.name)
    }
    if (!value || value.version !== 1 || !characters.some(c => c.id === value.base)
        || typeof value.name !== "string" || !value.name.trim() || value.name.length > 24
        || typeof value.line !== "string" || value.line.length > 64 || /[<>\x00-\x1f]/.test(value.name + value.line)
        || !available.includes(value.touch)
        || !Array.isArray(value.layers) || value.layers.length > 12)
        throw Error(qsTr("请检查门派、角色名、台词和动作"))
    const layers = []
    for (const layer of value.layers) {
        if (layer && typeof layer.asset === "string") layer.asset = normalizeAssetReference(layer.asset)
        if (!layer || !["head","body","left","right","skin"].includes(layer.anchor)
            || (layer.anchor === "skin" && (layers.length !== 0 || layer.when !== "always"
                || typeof layer.asset !== "string" || !layer.asset.includes(":")))
            || !["always","touch","typing"].concat(triggers, available).includes(layer.when)
            || !Number.isInteger(layer.x) || Math.abs(layer.x) > 100
            || !Number.isInteger(layer.y) || Math.abs(layer.y) > 100
            || !Number.isInteger(layer.size) || layer.size < 4 || layer.size > 160
            || typeof layer.color !== "string" || !/^#[0-9a-f]{6}$/i.test(layer.color)
            || typeof layer.asset !== "string")
            throw Error(qsTr("图层挂点、尺寸或颜色无效"))
        if (!["★","♥","✦","♛","⚔","❀"].includes(layer.asset)
            && !isAssetReference(layer.asset))
            throw Error(qsTr("请先上传素材，再填写 asset:<id> 引用"))
        const role = layer.role ?? "decoration"
        const limb = role === "arm" || role === "palm"
        if (!roles.includes(role) || (layer.anchor === "skin" && (role !== "decoration" || Object.keys(layerRanges).some(k => layer[k] !== undefined)))
            || (limb && (!["left","right"].includes(layer.anchor) || layer.when !== "always"
                || !layer.asset.includes(":") || layers.some(p => p.role === role && p.anchor === layer.anchor)
                || Object.keys(layerRanges).some(k => layer[k] !== undefined)))
            || (layer.start ?? 0) >= (layer.end ?? 1))
            throw Error(qsTr("请检查图层类型、手部挂点和动作时间段"))
        layers.push(Object.assign(numbers(layer, layerRanges), {role: role, anchor: layer.anchor, when: layer.when, x: layer.x, y: layer.y,
            size: layer.size, color: layer.color, asset: layer.asset}))
        const part = layers[layers.length - 1]
        if (layer.plane != null || layer.emitter != null || layer.trail != null) {
            if (limb || layer.anchor === "skin") throw Error(qsTr("请将特效放在独立图层上"))
            if (layer.plane != null) {
                if (!["back","front"].includes(layer.plane)) throw Error(qsTr("请指定前景或后景"))
                part.plane = layer.plane
            }
            if (layer.emitter != null) part.emitter = effectOptions(layer.emitter, emissionKeys)
            if (layer.trail != null) part.trail = effectOptions(layer.trail, trailKeys)
        }
        // 图集按行播放，允许最后一行留空。实际像素尺寸在解析素材时核对。
        if (layer.sheet != null) {
            const sheet = layer.sheet
            // 前后景可共用一份素材，起始格从零计，播放范围不能越过图集末尾。
            const first = sheet.first ?? 0
            const count = sheet.count ?? (sheet.columns * sheet.rows - first)
            if (limb || layer.anchor === "skin" || !isAssetReference(layer.asset)
                || !Number.isInteger(sheet.columns) || sheet.columns < 1 || sheet.columns > 240
                || !Number.isInteger(sheet.rows) || sheet.rows < 1 || sheet.rows > 240
                || !Number.isInteger(first) || first < 0 || first >= sheet.columns * sheet.rows
                || !Number.isInteger(count) || count < 1 || count > sheet.columns * sheet.rows - first)
                throw Error(qsTr("请检查图集行列数、帧数和图层类型"))
            layers[layers.length - 1].sheet = {columns: sheet.columns, rows: sheet.rows, count: count}
            if (first) layers[layers.length - 1].sheet.first = first
        }
        if (layer.frames !== undefined) {
            if (limb || layer.anchor === "skin") throw Error(qsTr("手臂、掌心和底图请使用动作关键帧"))
            layers[layers.length - 1].frames = frames(layer.frames, effectKeys)
        }
    }
    const item = {version: 1, base: value.base, name: value.name.trim(), line: value.line, touch: value.touch, layers: layers}
    if (definitions.length) item.actions = definitions
    if (value.hands !== undefined) item.hands = validateHands(value.hands)
    if (value.desk !== undefined) item.desk = validateDesk(value.desk)
    if (value.devices !== undefined) {
        const d = value.devices
        if (!d || typeof d !== "object" || Array.isArray(d)) throw Error(qsTr("设备参数应为对象"))
        item.devices = numbers(d, deviceRanges)
        for (const k of deviceColors) {
            if (d[k] === undefined) continue
            if (typeof d[k] !== "string" || !/^#[0-9a-f]{6}$/i.test(d[k])) throw Error(qsTr("设备颜色无效"))
            item.devices[k] = d[k]
        }
    }
    return item
}

// 领养码使用同一份 JSON，避免中文在不同客户端的二进制转换中丢失。
function decode(text) {
    const source = text.trim()
    if (source.length > 6000000) throw Error(qsTr("角色包过大"))
    return JSON.parse(source.startsWith("XJP-") ? decodeURIComponent(source.slice(4)) : source)
}
