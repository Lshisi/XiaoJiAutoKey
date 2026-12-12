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
var eyeSize = [30, 31]

// Fit the whole portrait uniformly. Its face, shoulders and clothing retain their registered relationship.
function register(art) {
    var frame = art.anatomy
    var unit = Math.min(body[2]/frame[2], body[3]/frame[3])
    var tx = body[0]+body[2]/2-(frame[0]+frame[2]/2)*unit
    var ty = body[1]+body[3]-(frame[1]+frame[3])*unit
    var point = function(p) { return [tx+p[0]*unit, ty+p[1]*unit] }
    var rect = function(r) { return point(r).concat([r[2]*unit, r[3]*unit]) }
    var result = Object.assign({}, art)
    result.origin = art.deskOffset ? [origin[0] + art.deskOffset[0], origin[1] + art.deskOffset[1]] : origin
    result.normalOrigin = normalOrigin
    result.normalKit = art.normalKit ? Object.assign({}, art.normalKit) : null
    if (result.normalKit && result.normalKit.backMount) {
        var bm = result.normalKit.backMount
        var bp = point([bm[0], bm[1]])
        result.normalKit.backMount = [bp[0], bp[1], bm[2]]
    }
    if (result.normalKit && result.normalKit.backMounts) {
        result.normalKit.backMounts = result.normalKit.backMounts.map(function(m) {
            var p = point([m[0], m[1]])
            return [p[0], p[1]].concat(m.slice(2))
        })
    }
    result.scale = scale
    result.unit = unit
    result.bodyOrigin = point([0, 0])
    if (art.chubbyArm) {
        var chubby = art.chubbyArm
        result.chubbyArm = {
            pixelStep: (chubby.pixelStep || 1) * unit,
            strokeWidth: (chubby.strokeWidth || 1.75) * unit,
            armShoulderR: (chubby.armShoulderR || 3.4) * unit,
            armMidR: (chubby.armMidR || 3.8) * unit,
            armWristR: (chubby.armWristR || 3.4) * unit,
            armCurve: (chubby.armCurve || 1.6) * unit,
            palmScale: chubby.palmScale || 1,
            palmPattern: chubby.palmPattern || null,
            armBasePattern: chubby.armBasePattern || null,
            edgeInkPattern: chubby.edgeInkPattern || null,
            colors: chubby.colors
        }
    }
    if (art.pixelEyes) {
        result.pixelEyes = Object.assign({}, art.pixelEyes, {
            unit: unit,
            origin: result.bodyOrigin
        })
    }
    if (art.privacyShoulders) result.privacyShoulders = art.privacyShoulders.map(point)
    result.profile = [tx+art.profile[0]*unit, ty+art.profile[1]*unit, ty+art.profile[2]*unit]
    result.crownBounds = rect(art.crownBounds)
    var head = art.headBounds, start = point([head.left, head.top])
    result.headBounds = { left: start[0], top: start[1], width: head.width*unit, bottom: ty+head.bottom*unit }
    result.axes = {}
    for (var name in art.axes) {
        var pin = art.axes[name]
        result.axes[name] = pin.length === 4 ? point(pin).concat(point(pin.slice(2))) : point(pin)
    }
    result.eyeCenters = art.eyeCenters.map(point)
    result.eyeSize = (art.eyeSize || eyeSize).map(function(n) { return n*unit })
    result.axes.eyesOpen = [(result.eyeCenters[0][0]+result.eyeCenters[1][0])/2,
        (result.eyeCenters[0][1]+result.eyeCenters[1][1])/2]
    if (art.reach !== undefined) result.reach = art.reach * unit
    if (art.mouseReach !== undefined) result.mouseReach = art.mouseReach * unit
    result.mouth = point(art.mouth)
    result.cheeks = art.cheeks.map(point)
    result.rects = {}
    var propParts = {}
    if (art.normalKit && art.normalKit.propPart) propParts[art.normalKit.propPart] = true
    if (art.normalKit && art.normalKit.propParts) {
        for (var pi = 0; pi < art.normalKit.propParts.length; ++pi) propParts[art.normalKit.propParts[pi]] = true
    }
    for (var part in art.rects) {
        if (propParts[part]) {
            var pr = art.rects[part]
            result.rects[part] = [0, 0, pr[2] * unit, pr[3] * unit]
        } else result.rects[part] = rect(art.rects[part])
    }
    return result
}
