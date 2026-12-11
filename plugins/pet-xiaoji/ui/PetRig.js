.pragma library

// The painted body moves as one surface, as in KuroCat's 2D BigFish.
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)) }
function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
function rotate(x, y, angle) {
    var c = Math.cos(angle), s = Math.sin(angle)
    return { x: c * x - s * y, y: s * x + c * y }
}
function base(pose, x, y) {
    var f = pose.art.profile, s = pose.spine, b = pose.body
    var t = clamp((y - f[1]) / (f[2] - f[1]), 0, 1), u = 1 - t
    var shear = u * u * (3 - 2 * u)
    x = f[0] + (x - f[0]) * (1 + b[3] * smooth(0.45, 0.9, t))
    x += s[0] * shear + s[3] * b[2] * 30 * Math.pow(Math.max(0, t - 0.14), 1.3)
    y += (s[1] + b[0]) * shear + s[2] * (-9.5 * shear + 8.5 * Math.sin(t * Math.PI))
        + s[3] * (-14 + (t - 0.18) * 16)
    return { x: f[0] + (x - f[0]) * (1 + b[1] * 0.3), y: f[2] + (y - f[2]) * (1 - b[1]) }
}
function bodyPlate(pose) {
    var f = pose.art.profile, knot = pose.art.axes.collar
    var neck = base(pose, knot[0], knot[1]), crown = base(pose, knot[0], f[1])
    var dx = crown.x + pose.head[1] - neck.x, dy = neck.y - crown.y - pose.head[2]
    var angle = Math.atan2(dx, dy) + pose.head[0] + pose.head[3]
    var flipX = pose.flipX !== undefined ? pose.flipX : 1
    var scaleX = (1 + pose.body[1] * .3) * flipX
    var scaleY = Math.hypot(dx, dy) / (knot[1] - f[1])
    var cosine = Math.cos(angle), sine = Math.sin(angle)
    var a = cosine * scaleX, b = sine * scaleX, c = -sine * scaleY, d = cosine * scaleY
    var waistY = f[2] - 48
    var center = rotate(neck.x - f[0], neck.y - waistY, pose.head[3])
    return { angle: angle, matrix: [a, b, c, d,
        center.x + f[0] - a * knot[0] - c * knot[1], center.y + waistY - b * knot[0] - d * knot[1]] }
}
function point(pose, x, y) {
    var m = pose.plate.matrix
    return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] }
}
function scene(pose, x, y) {
    var p = point(pose, x, y)
    return { x: pose.originX + p.x * pose.art.scale, y: pose.originY + p.y * pose.art.scale }
}
function local(pose, x, y) { return { x: (x - pose.originX) / pose.art.scale, y: (y - pose.originY) / pose.art.scale } }
function headContains(pose, x, y) {
    var headBounds = pose.art.headBounds, p = local(pose, x, y), m = pose.plate.matrix, det = m[0]*m[3]-m[1]*m[2]
    if (Math.abs(det) < 1e-4) return false
    var dx = p.x-m[4], dy = p.y-m[5]
    var px = (m[3]*dx-m[2]*dy)/det, py = (m[0]*dy-m[1]*dx)/det
    return px >= headBounds.left && px <= headBounds.left+headBounds.width && py >= headBounds.top && py <= headBounds.bottom
}

// The painted ribbons hang from the same transformed collar as the shoulders.
// Compose local lag after the body transform; their root never separates when leaning.
function clothMatrix(pose, name, parentMatrix) {
    var axis = pose.art.axes[name], movement = pose.parts[name], m = parentMatrix || pose.plate.matrix
    if (name === 'ribbon' && pose.art.ribbonStatic) return m
    var angle = movement[0] + movement[1] * .009 * Math.sin(movement[2])
    var c = Math.cos(angle), s = Math.sin(angle)
    var a = m[0]*c + m[2]*s, b = m[1]*c + m[3]*s
    var u = m[2]*c - m[0]*s, v = m[3]*c - m[1]*s
    return [a,b,u,v, m[4]+(m[0]-a)*axis[0]+(m[2]-u)*axis[1], m[5]+(m[1]-b)*axis[0]+(m[3]-v)*axis[1]]
}
