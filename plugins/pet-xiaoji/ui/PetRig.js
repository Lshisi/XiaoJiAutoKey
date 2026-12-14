.pragma library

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
// 围绕衣领中点做球面侧转：圆身保持丰满轮廓不做纸片透视斜切，由眼睛、衣饰和双肩分层视差表达转腰。
function bodyPlate(pose) {
    var f = pose.art.profile, knot = pose.art.axes.collar
    var neck = base(pose, knot[0], knot[1]), crown = base(pose, knot[0], f[1])
    var dx = crown.x + pose.head[1] - neck.x, dy = neck.y - crown.y - pose.head[2]
    var angle = Math.atan2(dx, dy) + pose.head[0] + pose.head[3]
    var flipX = pose.flipX !== undefined ? pose.flipX : 1
    var turn = pose.turn || 0
    var turnSin = Math.sin(turn), turnCos = Math.cos(turn)
    var scaleX = (1 + pose.body[1] * .3) * flipX * (.90 + .10 * turnCos)
    var scaleY = Math.hypot(dx, dy) / (knot[1] - f[1])
    var cosine = Math.cos(angle), sine = Math.sin(angle)
    var a = cosine * scaleX, b = sine * scaleX, c = -sine * scaleY, d = cosine * scaleY
    var waistY = f[2] - 48
    var center = rotate(neck.x - f[0], neck.y - waistY, pose.head[3])
    var px = center.x + f[0] + turnSin * 3.5 * pose.art.unit
    var py = center.y + waistY
    return {
        angle: angle, scaleX: scaleX, turn: turn, turnSin: turnSin, turnCos: turnCos,
        matrix: [a, b, c, d, px - a * knot[0] - c * knot[1], py - b * knot[0] - d * knot[1]]
    }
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

// 正向运动学。上臂相对身体外侧的水平线转动，前臂继续向内屈肘，返回相对肩膀的场景位移。
function armForward(art, side, raiseDeg, bendDeg) {
    var bones = art.armBones
    var shoulder = raiseDeg * Math.PI / 180
    var wrist = shoulder + clamp(bendDeg, 0, bones.maxBend) * Math.PI / 180
    var step = art.unit * art.scale
    return [side * step * (bones.upper * Math.cos(shoulder) + bones.lower * Math.cos(wrist)),
            step * (bones.upper * Math.sin(shoulder) + bones.lower * Math.sin(wrist))]
}

// 反向运动学。在肩膀局部坐标中取两圆的外侧交点，固定左右肘的弯折方向。
// 掌心靠近肩膀时将前后纵深投影到平面，避免穿过肩点时肘部突然翻边。
function armElbow(art, side, dx, dy, weight) {
    var bones = art.armBones
    var a = bones.upper * art.unit, b = bones.lower * art.unit
    var distance = Math.hypot(dx, dy)
    var minimum = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(bones.maxBend * Math.PI / 180))
    var span = clamp(distance, minimum, a + b)
    var along = (a * a - b * b + span * span) / (2 * span)
    var across = Math.sqrt(Math.max(0, a * a - along * along)) * side * weight
    return { x: (along * dx + across * dy) / span, y: (along * dy - across * dx) / span }
}
