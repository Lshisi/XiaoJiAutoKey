.pragma library
.import "KeyboardLayout.js" as Board

var rimPath = Board.defaultBoard.rimPath
var shellPath = Board.defaultBoard.shellPath
var platePath = Board.defaultBoard.platePath

// 键盘几何共用，颜色由当前桌宠门派提供，主题色仅作兼容兜底。
function mix(a, b, amount) {
    var result = "#"
    for (var i = 1; i < 7; i += 2) {
        var value = Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - amount)
            + parseInt(b.slice(i, i + 2), 16) * amount)
        var digits = value.toString(16)
        result += digits.length === 1 ? "0" + digits : digits
    }
    return result
}

// 根据门派主色、深色和浅色计算键盘层次，兼容旧调用方的三个参数。
function palette(accent, pressed, foreground, light) {
    accent = String(accent)
    light = light ? String(light) : mix(accent, "#ffffff", 0.60)
    return {
        top: mix("#f8f8f5", light, 0.08), side: mix("#a6abae", accent, 0.16),
        modifierTop: mix("#efefeb", light, 0.24), modifierSide: mix("#979aa2", accent, 0.20),
        accentTop: accent, accentSide: String(pressed), accentInk: String(foreground),
        pressedTop: light, pressedSide: accent, pressedInk: "#17282d",
        plate: mix("#747986", accent, 0.22), shell: mix("#24262c", accent, 0.28),
        rim: mix("#191a1e", accent, 0.18), outline: mix("#363840", accent, 0.24), ink: "#2c2f36"
    }
}

function keyColors(key, colors, pressed) {
    if (pressed) return { top: colors.pressedTop, side: colors.pressedSide, ink: colors.pressedInk }
    return {
        top: key.accent === "accent" ? colors.accentTop : key.accent === "mod" ? colors.modifierTop : colors.top,
        side: key.accent === "accent" ? colors.accentSide : key.accent === "mod" ? colors.modifierSide : colors.side,
        ink: key.accent === "accent" ? colors.accentInk : colors.ink
    }
}

function roundRect(x, y, width, height, fill) {
    return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" rx="1.8" fill="' + fill + '"/>'
}

function keyboard(colors, keyPoses, interactive, board) {
    var b = board || Board.defaultBoard
    var shapes = [
        '<path fill="' + colors.rim + '" d="' + b.rimPath + '"/>',
        '<path fill="' + colors.shell + '" stroke="' + colors.outline + '" stroke-width="1.1" d="' + b.shellPath + '"/>',
        '<path fill="' + colors.plate + '" d="' + b.platePath + '"/>'
    ]
    var rotSuffix = b.legendRotation ? ' rotate(' + b.legendRotation + ')' : ''
    for (var i = 0; i < b.keys.length; ++i) {
        var key = b.keys[i], g = key.geometry, depth = keyPoses ? keyPoses[i].depth : 0
        var paint = keyColors(key, colors, depth > .14)
        shapes.push('<g transform="translate(' + g.x + ' ' + g.y + ')"' + (interactive ? ' data-cap="' + i + '"' : '')
            + '><g transform="translate(0 ' + depth * 2 + ')">')
        shapes.push(roundRect(0, 1.4, g.width, g.height, paint.side))
        shapes.push(roundRect(0, 0, g.width, g.height - 0.9, paint.top))
        if (g.legend) {
            var legend = g.legend.replace(/&/g, "&amp;").replace(/</g, "&lt;")
            shapes.push('<text transform="translate(' + g.width / 2 + ' ' + (g.height - 0.9) / 2
                + ')' + rotSuffix + '" font-family="Segoe UI, sans-serif" font-size="' + g.fontSize
                + '" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="' + paint.ink + '">' + legend + '</text>')
        }
        shapes.push('</g></g>')
    }
    var viewW = b.deck.cacheWidth, viewH = b.deck.cacheHeight
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + (viewW * 2) + '" height="' + (viewH * 2)
        + '" viewBox="' + (-viewW / 2) + ' ' + (-viewH / 2) + ' ' + viewW + ' ' + viewH
        + '"><title>KuroCat ' + b.id + ' (' + b.facing + ') keyboard · MIT</title>' + shapes.join("") + '</svg>'
}
