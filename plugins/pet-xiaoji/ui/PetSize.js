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

function heightFor(width, displayMode) {
    var box = displayMode === 'normal' ? Anatomy.normalScene : Anatomy.scene
    return Math.round(width * box.height / box.width)
}
