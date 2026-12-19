.pragma library
.import "PetAnatomy.js" as Anatomy

var minWidth = 72
var maxWidth = 216
var pixelsPerUnit = 1.5
var defaultWidth = 144
var presets = [50, 75, 100, 125, 150]

function percent(width) {
    return Math.round(width * 100 / defaultWidth)
}

function applyPercent(api, value) {
    var width = Math.round(defaultWidth * value / 100)
    api.saveSetting("size", width / pixelsPerUnit)
}

function widthFor(size) {
    if (size === undefined) return defaultWidth
    // Values saved before the 72/96/120 size scale was introduced.
    var oldIndex = [160, 224, 288].indexOf(size)
    var units = oldIndex < 0 ? size : [72, 96, 120][oldIndex]
    return Math.max(minWidth, Math.min(maxWidth, Math.round(units * pixelsPerUnit)))
}

function modelBoxFor(displayMode) {
    return displayMode === 'normal' ? Anatomy.normalModel : Anatomy.keyboardModel
}

function canvasBoxFor(displayMode) {
    return displayMode === 'normal' ? Anatomy.normalCanvas : Anatomy.keyboardCanvas
}

function scaleFor(baseWidth) {
    return baseWidth / Anatomy.keyboardModel.width
}

function heightFor(baseWidth) {
    return Math.round(Anatomy.keyboardModel.height * scaleFor(baseWidth))
}

// 整图按静止姿势扩展内容区，保留原画布的动画留白，不随每帧动作改变窗口。
function deskFrame(art, bounds, board) {
    const model = Anatomy.keyboardModel, canvas = Anatomy.keyboardCanvas
    const deck = board.deck, mouse = board.mouse
    const x = art.origin[0] + bounds.x * art.scale
    const y = art.origin[1] + bounds.y * art.scale
    const left = Math.floor(Math.min(model.left, x, deck.centerX - deck.bottomHalf - 4, mouse.centerX - mouse.width / 2))
    const right = Math.ceil(Math.max(model.left + model.width, x + bounds.width * art.scale,
        deck.centerX + deck.bottomHalf + 4, mouse.centerX + mouse.width / 2))
    const top = Math.floor(Math.min(model.top, y, mouse.centerY - mouse.height / 2))
    const bottom = Math.ceil(Math.max(model.top + model.height, deck.centerY + deck.height / 2 + 14,
        mouse.centerY + mouse.height / 2))
    const dx = left - model.left, dy = top - model.top
    const dw = right - left - model.width, dh = bottom - top - model.height
    return {model: {left: left, top: top, width: right-left, height: bottom-top},
        canvas: {left: canvas.left + dx, top: canvas.top + dy, width: canvas.width + dw, height: canvas.height + dh}}
}

// 以键盘原始比例计算像素。仅在逼近宿主窗口上限时等比缩小整个场景。
function surfaceMetrics(baseWidth, frame) {
    var model = frame?.model || Anatomy.keyboardModel
    var canvas = frame?.canvas || Anatomy.keyboardCanvas
    // 宿主单边最大 2048，给各边取整和下方文字预留空间。
    var scale = Math.min(scaleFor(baseWidth), (2048 - 2) / canvas.width, (2048 - 48 - 2) / canvas.height)
    var modelWidth = Math.round(model.width * scale)
    var modelHeight = Math.round(model.height * scale)
    var left = Math.round((model.left - canvas.left) * scale)
    var top = Math.round((model.top - canvas.top) * scale)
    var right = Math.round((canvas.left + canvas.width - (model.left + model.width)) * scale)
    // Reserve space for readable captions without changing the model or its resize anchor.
    var bottom = Math.max(48, Math.round((canvas.top + canvas.height - (model.top + model.height)) * scale))
    return {
        scale: scale,
        modelWidth: modelWidth,
        modelHeight: modelHeight,
        surfaceWidth: left + modelWidth + right,
        surfaceHeight: top + modelHeight + bottom,
        insets: { left: left, top: top, right: right, bottom: bottom }
    }
}

function windowOptions(metrics) {
    return {
        width: metrics.surfaceWidth,
        height: metrics.surfaceHeight,
        contentInsets: metrics.insets,
        keepContentTopRight: true
    }
}
