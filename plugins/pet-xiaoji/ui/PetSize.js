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

// Both modes use the same frame and padding. Only the scene origin differs.
function surfaceMetrics(baseWidth) {
    var model = Anatomy.keyboardModel
    var canvas = Anatomy.keyboardCanvas
    var scale = scaleFor(baseWidth)
    var modelWidth = Math.round(baseWidth)
    var modelHeight = heightFor(baseWidth)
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
