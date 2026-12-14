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
