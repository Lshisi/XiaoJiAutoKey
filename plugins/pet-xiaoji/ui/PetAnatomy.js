.pragma library

var scene = { width: 540, height: 488, top: -18, statusY: 445 }
var origin = [95.75716157205238, 23.982744373530352]
var scale = 1.0472120741778927
var body = [60, 92, 243, 254]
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
    result.origin = origin
    result.scale = scale
    result.unit = unit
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
    result.reach = art.reach*unit
    result.mouth = point(art.mouth)
    result.cheeks = art.cheeks.map(point)
    result.rects = {}
    for (var part in art.rects) {
        if (part !== 'eyesOpen' && part !== 'eyesClosed') result.rects[part] = rect(art.rects[part])
    }
    result.handParts = {}
    if (art.handParts) {
        for (var hand in art.handParts) {
            var skin = art.handParts[hand]
            result.handParts[hand] = { part: skin.part, root: point(skin.root), tip: point(skin.tip), mirror: !!skin.mirror }
        }
    }
    var eyes = result.eyeCenters, width = result.eyeSize[0], height = result.eyeSize[1]
    result.rects.eyesOpen = [Math.min(eyes[0][0],eyes[1][0])-width/2,
        Math.min(eyes[0][1],eyes[1][1])-height/2,
        Math.abs(eyes[1][0]-eyes[0][0])+width, Math.abs(eyes[1][1]-eyes[0][1])+height]
    return result
}
