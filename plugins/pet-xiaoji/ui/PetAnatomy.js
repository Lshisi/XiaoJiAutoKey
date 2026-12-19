.pragma library

var scene = { width: 540, height: 488, top: -18, statusY: 445 }
var normalScene = { width: 460, height: 470, top: -24, statusY: 432, groundY: 408, centerX: 248 }
var keyboardModel = { left: 52, top: 92, width: 452, height: 354, statusY: 445 }
var normalModel = { left: 22, top: keyboardModel.top, width: keyboardModel.width, height: keyboardModel.height, statusY: 432, groundY: 408, centerX: 248 }
var keyboardCanvas = { left: -34, top: -84, width: 624, height: 572 }
var normalCanvas = { left: -64, top: keyboardCanvas.top, width: keyboardCanvas.width, height: keyboardCanvas.height }
var origin = [95.75716157205238, 23.982744373530352]
var scale = 1.0472120741778927
var body = [60, 92, 243, 254]
var normalOrigin = [normalScene.centerX - (body[0] + body[2] / 2) * scale,
    normalScene.groundY - (body[1] + body[3]) * scale]

// 112×98 共用画布。右侧多出的透明区给飘带和披风，按身体中线而非画布中心对齐。
var skinSize = [112, 98]
var centerX = 50
var unit = body[3] / (skinSize[1] - 15)
var tx = body[0] + body[2] / 2 - centerX * unit
var ty = body[1] + body[3] - skinSize[1] * unit

// 将母体像素坐标换到动作坐标，衣饰外延不参与缩放。
function point(x, y) {
    return [tx + x * unit, ty + y * unit]
}

// 掌心相对母体静止位置偏移 [向右像素, 向下像素]，未配置的一侧沿用默认位置。
function restPalm(x, y, offset) {
    return offset ? point(x + offset[0], y + offset[1]) : point(x, y)
}

// 背饰只随角色原点移动，后面的朝向与比例参数原样保留。
function mount(pin) {
    return point(pin[0], pin[1]).concat(pin.slice(2))
}

// 按原图宽高等比缩放肩点，保持和 PetAccessories 的居中绘制一致。
function skinShoulder(skin, uv, axis) {
    const dims = skin.asset.split(":", 2)
    const scale = skin.size / Math.max(+dims[0], +dims[1])
    return point(50 + skin.x + (uv[0] - .5) * dims[0] * scale,
                 49 + skin.y + (uv[1] - .5) * dims[1] * scale).concat(axis.slice(2))
}

// 只在更换整图时扫描透明边缘。返回角色局部坐标，和底图、手臂使用相同的等比缩放。
function visibleSkin(skin) {
    const parts = skin.asset.split(":")
    const w = +parts[0], h = +parts[1], pixels = parts[2]
    let l = w, r = 0, t = h, b = 0
    for (let y = 0; y < h; ++y) {
        for (let x = 0; x < w; ++x) {
            const a = (y * w + x) * 8 + 6
            if (pixels[a] === "0" && pixels[a+1] === "0") continue
            l = Math.min(x, l); r = Math.max(x + 1, r)
            t = Math.min(y, t); b = Math.max(y + 1, b)
        }
    }
    if (r <= l || b <= t) return null
    const pixel = skin.size * unit / Math.max(w, h)
    const center = point(50 + skin.x, 49 + skin.y)
    return {x: center[0] + (l - w/2) * pixel, y: center[1] + (t - h/2) * pixel,
            width: (r - l) * pixel, height: (b - t) * pixel}
}

// 配列只决定一倍时的基准大小。倍率和偏移独立生效，放大时由画布让出空间。
function seated(art, bounds, desk, deck) {
    if (!bounds) return art
    const seat = desk?.seat ?? .76
    const x = deck.centerX + (desk?.offsetX ?? 0)
    const rim = deck.centerY - deck.height / 2
    const y = rim + (desk?.offsetY ?? 0)
    const fit = Math.min(deck.width * .82 / bounds.width,
        seat > 0 ? (rim - keyboardModel.top - 12) / (bounds.height * seat) : Infinity, art.scale * 1.5)
    const s = fit * (desk?.scale ?? 1)
    const mid = bounds.x + bounds.width / 2
    const top = bounds.y
    const result = Object.assign({}, art, {
        scale: s, origin: [x - mid * s, y - (top + bounds.height * seat) * s],
        crownBounds: [bounds.x, top, bounds.width, bounds.height * .2],
        headBounds: {left: bounds.x + bounds.width * .12, top: top,
                     width: bounds.width * .76, bottom: top + bounds.height * Math.min(seat, .56)},
        deskBottom: top + bounds.height * seat
    })
    // 缩小身体后仍能按到原来的键位，键鼠目标始终使用场景坐标。
    result.reach *= art.scale / s
    result.mouseReach *= art.scale / s
    return result
}

// 从主色生成像素高光和阴影，避免换色后仍残留门派配色。
function handTone(hex, amount) {
    let result = "#"
    for (let i = 1; i < 7; i += 2) {
        const c = parseInt(hex.slice(i, i + 2), 16)
        const v = Math.round(c + ((amount > 0 ? 255 : 0) - c) * Math.abs(amount))
        result += (v < 16 ? "0" : "") + v.toString(16)
    }
    return result
}

// 整图通常自带双手，旧作品只在敲键和操作鼠标时补掌心。内置角色保留原始骨骼与绘图缓存。
function withHands(art, design) {
    const skin = design?.layers[0]?.anchor === "skin" ? design.layers[0] : null
    const hands = design?.hands
    if (!design) return art
    const mode = hands?.mode || (skin ? "typing" : "full")
    const result = Object.assign({}, art, {handMode: mode})
    for (const part of design.layers) {
        if (part.role === "arm" || part.role === "palm") result[part.anchor + part.role] = part
    }
    if (!skin && !hands) return result
    if (skin && mode === "full") {
        result.axes = Object.assign({}, art.axes, {
            leftHand: skinShoulder(skin, hands.leftShoulder || [.35, .65], art.axes.leftHand),
            rightHand: skinShoulder(skin, hands.rightShoulder || [.65, .65], art.axes.rightHand)
        })
    }
    const style = art.chubbyArm
    const colors = Object.assign({}, style.colors)
    if (hands?.outlineColor) colors.ink = hands.outlineColor
    if (hands?.armColor) {
        colors.armBase = hands.armColor
        colors.armLight = handTone(colors.armBase, .16)
        colors.armShade = handTone(colors.armBase, -.18)
    }
    if (hands?.armShadeColor) colors.armShade = hands.armShadeColor
    if (hands?.pawColor || skin) {
        colors.palmBase = hands?.pawColor || "#fff1e4"
        colors.palmLight = handTone(colors.palmBase, .45)
        colors.palmShade = handTone(colors.palmBase, -.12)
    }
    const width = hands?.armWidth || 1
    result.chubbyArm = Object.assign({}, style, {colors: colors, _parts: null,
        pixelStep: style.pixelStep * width,
        palmScale: style.palmScale * (hands?.pawScale || (skin ? .8 : 1)) / width})
    result.reach *= hands?.reach || 1
    result.mouseReach *= hands?.reach || 1
    return result
}

// 所有门派共用肩、眼和脚底位置，掌心按披风留出余量，绘图缓存按角色分开。
function register(art) {
    var result = Object.assign({}, art)
    result.origin = [origin[0] + 8, origin[1] + 23]
    result.normalOrigin = normalOrigin
    result.scale = scale
    result.unit = unit
    result.normalKit = Object.assign({}, art.normalKit)
    if (art.normalKit.backMount) result.normalKit.backMount = mount(art.normalKit.backMount)
    if (art.normalKit.backMounts) result.normalKit.backMounts = art.normalKit.backMounts.map(mount)

    result.profile = [tx + centerX * unit, ty + 15 * unit, ty + skinSize[1] * unit]
    result.crownBounds = point(40, 0).concat([45 * unit, 25 * unit])
    result.headBounds = { left: tx + 19 * unit, top: ty, width: 62 * unit, bottom: ty + 50 * unit }
    result.eyeCenters = [point(37, 38.5), point(63, 38.5)]
    result.eyeSize = [art.eyeSize[0] * unit, art.eyeSize[1] * unit]
    result.pixelEyes = Object.assign({}, art.pixelEyes, { unit: unit, centers: result.eyeCenters })
    result.mouth = point(49, 44)
    result.cheeks = [point(30, 44), point(65, 44)]
    var offsets = art.restPalmOffsets || {}
    result.axes = {
        collar: point(centerX, 56),
        eyesOpen: point(centerX, 38.5),
        // 肩点固定在母体上，配饰只影响自然下垂的掌心位置。
        leftHand: point(23, 52).concat(restPalm(13, 66, offsets.left)),
        rightHand: point(77, 52).concat(restPalm(87, 69, offsets.right))
    }
    result.privacyShoulders = [point(22, 57), point(78, 57)]
    result.reach = (art.reach || 26) * unit
    result.mouseReach = 32 * unit
    result.chubbyArm = {
        pixelStep: unit,
        armShoulderR: 3.4 * unit,
        armCurve: 1.8 * unit,
        palmScale: 1.04,
        colors: art.armColors
    }

    // 三层贴图共用同一个像素原点，道具保留独立画布。
    var plate = [tx, ty, skinSize[0] * unit, skinSize[1] * unit]
    result.rects = { body: plate, ornament: plate, collar: plate }
    result.sourceSizes = Object.assign({}, art.sourceSizes, {
        body: skinSize, ornament: skinSize, collar: skinSize
    })
    for (var part in art.rects) {
        var pr = art.rects[part]
        result.rects[part] = [0, 0, pr[2] * unit, pr[3] * unit]
    }
    return result
}
