.pragma library
.import "PetAnatomy.js" as Anatomy

var minWidth = 96
var maxWidth = 216
var pixelsPerUnit = 1.5
var defaultWidth = 144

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

function modelWidthFor(baseWidth, displayMode) {
    var box = modelBoxFor(displayMode)
    return displayMode === 'normal'
        ? Math.round(box.width * scaleFor(baseWidth))
        : Math.round(baseWidth)
}

function heightFor(baseWidth, displayMode) {
    var box = modelBoxFor(displayMode)
    return Math.round(box.height * scaleFor(baseWidth))
}

function surfaceMetrics(baseWidth, displayMode) {
    var model = modelBoxFor(displayMode)
    var canvas = canvasBoxFor(displayMode)
    var scale = scaleFor(baseWidth)
    var modelWidth = modelWidthFor(baseWidth, displayMode)
    var modelHeight = heightFor(baseWidth, displayMode)
    var left = Math.round((model.left - canvas.left) * scale)
    var top = Math.round((model.top - canvas.top) * scale)
    var right = Math.round((canvas.left + canvas.width - (model.left + model.width)) * scale)
    var bottom = Math.round((canvas.top + canvas.height - (model.top + model.height)) * scale)
    return {
        scale: scale,
        modelWidth: modelWidth,
        modelHeight: modelHeight,
        surfaceWidth: left + modelWidth + right,
        surfaceHeight: top + modelHeight + bottom,
        insets: { left: left, top: top, right: right, bottom: bottom }
    }
}
