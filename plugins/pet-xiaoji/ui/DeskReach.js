.pragma library
.import "KeyboardLayout.js" as Board
.import "PetRig.js" as Rig

// BigFish's 108-key layout: the body travels to the mouse, each hand works
// close to its shoulder, and the keyboard itself identifies the exact key.
var mouseWindow = .9
var tapWindow = .36
var tapContact = .085

// 12x12 native pixel-art round chibi palm template modeled directly on the
// Shaolin reference artwork: crisp dark pixel outline (#), soft top highlight
// (H), flat warm palm fill (B), and gentle lower crescent shade (S).
// Baked ONCE per character (never re-rasterized per frame) -> 100% pixel art, 0% shimmer.
var defaultPalmPattern = [
    '....####....',
    '..########..',
    '.###HHHH###.',
    '.##HHBBBB##.',
    '##HBBBBBBB##',
    '##BBBBBBBB##',
    '##BBBBBBBB##',
    '##SBBBBBBS##',
    '.##SSSSSS##.',
    '.###SSSS###.',
    '..########..',
    '....####....'
]

// 5x5 rounded rigid pixel-art arm base fill (B) and independent per-side
// 5x5 rounded ink edge stamp (#). Omitting edge stamps at the fixed shoulder
// root (i = 0) leaves the root open without a dark cap; rendering all arm/palm
// ink before all fill fuses the wrist cleanly into the palm; and collar.png
// itself provides pixel-exact collar/scarf/cape occlusion with zero flicker.
var defaultArmBasePattern = [
    '.BBB.',
    'BBBBB',
    'BBBBB',
    'BBBBB',
    '.BBB.'
]

var defaultEdgeInkPattern = [
    '.###.',
    '#####',
    '#####',
    '#####',
    '.###.'
]

var armJointCount = 10

function bias(point, board) {
    var deck = (board && board.deck) || Board.deck
    return Rig.clamp((point.x - deck.centerX) / (deck.width * .46), -1, 1)
}
function chubbyTypingPoint(point, shoulder, side, bounce, board) {
    var inner = 58, outer = 48
    var minX = shoulder.x - (side < 0 ? outer : inner)
    var maxX = shoulder.x + (side < 0 ? inner : outer)
    var x = Rig.clamp(point.x, minX, maxX)
    var edge = Board.rearY(x, bounce || 0, board)
    return { x: x, y: Rig.clamp(point.y + (bounce || 0), edge + 6, edge + 22) }
}

// The input pulse and the held state are separate: repeating one key gives
// a new upstroke; holding it settles into contact without a tapping loop.
var repeatBeat = .22
function stroke(age, held, motion, automatic) {
    if (!motion) return { lift: 0, pressure: held ? 1 : 0 }
    if (automatic) {
        var up = Math.sin(Math.PI * Rig.clamp(age / repeatBeat, 0, 1))
        return { lift: 6 * up * up, pressure: .4 * (1 - up * up) }
    }
    var lift = 12 * (1 - Rig.smooth(.026, tapContact, age))
    var pressure = Rig.smooth(.035, tapContact, age) * (1 - Rig.smooth(.098, .165, age))
    return { lift: lift + (held ? 0 : 8 * Rig.smooth(.105, .175, age)),
        pressure: Math.max(pressure, held ? .46 * Rig.smooth(tapContact, .14, age) : 0) }
}

// 每只手独立记录掌心和袖口进度，侧耳等单手动作不会带起另一边。
function Hand(part, side, axis) {
    this.cuffLift = 0
    this.part = part
    this.side = side
    this.axis = axis
    this.held = null
    this.lastPoint = null
    this.hitAt = -10
    this.strokeAt = -10
    this.automatic = false
    this.dx = this.axis[2] - this.axis[0]
    this.dy = this.axis[3] - this.axis[1]
    this.turn = 0
    this.pressure = 0
    this.squash = 0
    this.restSpan = Math.hypot(this.dx, this.dy)
    this.limit = this.restSpan
    this.drawing = null
}
function n(value) { return Math.round(value * 20) / 20 }
function fmt(value) { return Math.round(value * 100) / 100 }

Hand.prototype.keyPoint = function(time, motion) {
    var age = time - this.strokeAt
    if (age >= tapWindow) this.lastPoint = null
    return motion && this.automatic && age < repeatBeat && this.lastPoint ? this.lastPoint
        : this.held || (motion ? this.lastPoint : null)
}

// 招式直接传入投影后的袖口。只在未分层时反求肘点，避免二次弯折，日常手势保留原来的可达范围。
Hand.prototype.solve = function(pose, shoulder, target, lift, pressure, dt, motion, front, maxReach, cuff) {
    var chubby = pose.art.chubbyArm
    var follow = motion ? 1 - Math.exp(-26 * dt) : 1
    var root = Rig.local(pose, shoulder.x, shoulder.y)
    this.dx += ((target.x - shoulder.x) / pose.art.scale - this.dx) * follow
    this.dy += ((target.y - shoulder.y - lift) / pose.art.scale - this.dy) * follow
    this.pressure += (pressure - this.pressure) * (motion ? 1 - Math.exp(-44 * dt) : 1)
    this.squash = motion ? this.squash * Math.exp(-14 * dt) : (pressure > .2 ? .55 : 0)
    var armWeight = pose.armWeight || 0
    var bones = pose.art.armBones
    var maxLen = armWeight ? (bones.upper + bones.lower) * pose.art.unit
                           : maxReach || pose.art.reach || (this.restSpan * 1.65)
    var localVec = Rig.rotate(this.dx, this.dy, -pose.plate.angle)
    var rawLen = Math.hypot(localVec.x, localVec.y)
    var clampedLen = Math.min(rawLen, maxLen)
    var scaleLen = rawLen > 1e-4 ? clampedLen / rawLen : 1
    var dx = n(localVec.x * scaleLen)
    var dy = n(localVec.y * scaleLen)
    var sleeve = null, shift = null
    if (cuff) {
        var joint = Rig.local(pose, cuff.x, cuff.y)
        shift = Rig.rotate(joint.x - root.x, joint.y - root.y, -pose.plate.angle)
    }
    if (shift) {
        // 只拆开绘制，肩腕缓存仍对应整条手臂。袖口已经是肘部，不再给前臂算第二个肘。
        var offset = Rig.rotate(shift.x, shift.y, pose.plate.angle)
        sleeve = root
        root = { x: root.x + offset.x, y: root.y + offset.y }
        dx = n(dx - shift.x)
        dy = n(dy - shift.y)
        armWeight = 0
    }
    var sq = Math.round(Rig.clamp(Math.max(this.squash, this.pressure * .55, pose.privacy ? .26 : 0), 0, 1) * 40) / 40
    if (!this.drawing || this.drawing.dx !== dx || this.drawing.dy !== dy || this.drawing.sq !== sq
            || this.drawing.armWeight !== armWeight) {
        var elbow = armWeight ? Rig.armElbow(pose.art, this.side, dx, dy, armWeight) : null
        this.drawing = pixelRigArm(dx, dy, this.side, sq, chubby, elbow)
        this.drawing.armWeight = armWeight
    }
    pose.hands[this.part] = {
        part: this.part,
        x: root.x,
        y: root.y,
        angle: pose.plate.angle * 180 / Math.PI,
        side: this.side,
        sleeve: sleeve,
        front: !!front || !!sleeve,
        art: this.drawing
    }
}

// Convert a static binary pixel mask into seamless closed orthogonal SVG paths.
function tracePixelMask(mask, w, h, originX, originY, step) {
    var edges = {}
    function addEdge(x1, y1, x2, y2, dir) {
        var key = x1 + ',' + y1
        if (!edges[key]) edges[key] = []
        edges[key].push({ x1: x1, y1: y1, x2: x2, y2: y2, dir: dir, used: false })
    }
    for (var y = 0; y < h; ++y) {
        var row = y * w
        for (var x = 0; x < w; ++x) {
            if (!mask[row + x]) continue
            if (y === 0 || !mask[row - w + x]) addEdge(x, y, x + 1, y, 0)
            if (x === w - 1 || !mask[row + x + 1]) addEdge(x + 1, y, x + 1, y + 1, 1)
            if (y === h - 1 || !mask[row + w + x]) addEdge(x + 1, y + 1, x, y + 1, 2)
            if (x === 0 || !mask[row + x - 1]) addEdge(x, y + 1, x, y, 3)
        }
    }
    var out = ''
    for (var startKey in edges) {
        var list = edges[startKey]
        for (var i = 0; i < list.length; ++i) {
            var first = list[i]
            if (first.used) continue
            var pts = []
            var cur = first
            while (cur && !cur.used) {
                cur.used = true
                pts.push({ x: cur.x1, y: cur.y1, dir: cur.dir })
                var nextKey = cur.x2 + ',' + cur.y2
                var cand = edges[nextKey]
                if (!cand) break
                var chosen = null
                var pref = [(cur.dir + 1) & 3, cur.dir, (cur.dir + 3) & 3]
                for (var p = 0; p < pref.length && !chosen; ++p) {
                    for (var c = 0; c < cand.length; ++c) {
                        if (!cand[c].used && cand[c].dir === pref[p]) { chosen = cand[c]; break }
                    }
                }
                cur = chosen
            }
            if (pts.length < 4) continue
            var corners = []
            var len = pts.length
            for (var k = 0; k < len; ++k) {
                if (pts[k].dir !== pts[(k - 1 + len) % len].dir) corners.push(pts[k])
            }
            if (corners.length < 4) continue
            out += 'M' + fmt((corners[0].x - originX) * step) + ' ' + fmt((corners[0].y - originY) * step)
            var cx = corners[0].x, cy = corners[0].y
            for (var m = 1; m < corners.length; ++m) {
                var nx = corners[m].x, ny = corners[m].y
                if (nx !== cx) { out += 'H' + fmt((nx - originX) * step); cx = nx }
                if (ny !== cy) { out += 'V' + fmt((ny - originY) * step); cy = ny }
            }
            out += 'Z'
        }
    }
    return out
}

function bakePixelParts(style) {
    if (style._parts) return style._parts
    var step = style.pixelStep
    // 1) Bake 12x12 static round pixel palm
    var pattern = style.palmPattern || defaultPalmPattern
    var h = pattern.length, w = pattern[0].length
    var pStep = step * (style.palmScale || 1)
    var mInk = new Uint8Array(w * h), mBase = new Uint8Array(w * h)
    var mLight = new Uint8Array(w * h), mShade = new Uint8Array(w * h)
    for (var y = 0; y < h; ++y) {
        var row = pattern[y]
        for (var x = 0; x < w; ++x) {
            var ch = row[x], idx = y * w + x
            if (ch === '.') continue
            mInk[idx] = 1
            if (ch !== '#') mBase[idx] = 1
            if (ch === 'H') mLight[idx] = 1
            if (ch === 'S') mShade[idx] = 1
        }
    }
    var ox = w * .5, oy = h * .5
    var palm = {
        radius: Math.min(ox, oy) * pStep,
        ink: tracePixelMask(mInk, w, h, ox, oy, pStep),
        base: tracePixelMask(mBase, w, h, ox, oy, pStep),
        light: tracePixelMask(mLight, w, h, ox, oy, pStep),
        shade: tracePixelMask(mShade, w, h, ox, oy, pStep)
    }
    // 2) Bake static rounded 5x5 arm base + independent 5x5 side-edge ink stamps + shading pips
    function bakeMask(rows, charMatch) {
        var mh = rows.length, mw = rows[0].length
        var m = new Uint8Array(mw * mh)
        for (var my = 0; my < mh; ++my) {
            var r = rows[my]
            for (var mx = 0; mx < mw; ++mx) {
                if (r[mx] === charMatch) m[my * mw + mx] = 1
            }
        }
        return tracePixelMask(m, mw, mh, mw * .5, mh * .5, step)
    }
    var pip = fmt(step * 1.15)
    var pipPath = 'M' + (-pip) + ' ' + (-pip) + 'H' + pip + 'V' + pip + 'H' + (-pip) + 'Z'
    var blob = {
        edge: bakeMask(style.edgeInkPattern || defaultEdgeInkPattern, '#'),
        base: bakeMask(style.armBasePattern || defaultArmBasePattern, 'B'),
        edgeOffset: step * 1.9,
        pip: pipPath,
        pipOffset: step * .92
    }
    style._parts = { palm: palm, blob: blob }
    return style._parts
}

// 从肩点或抬起的袖口到掌心画一条圆弧。肘点只改变弧度，手掌和握点保持在求解后的位置。
function pixelRigArm(dx, dy, side, squash, style, elbow) {
    var parts = bakePixelParts(style)
    var palm = parts.palm, blob = parts.blob
    var rawLen = Math.hypot(dx, dy)
    var ux = rawLen > 1e-4 ? dx / rawLen : 0
    var uy = rawLen > 1e-4 ? dy / rawLen : 1
    var nx = -uy, ny = ux
    var wristDist = Math.max(0, rawLen - palm.radius * .35)
    var wx = ux * wristDist, wy = uy * wristDist
    var hasArm = wristDist > 2
    var bend = style.armCurve * Math.min(1, rawLen / (style.armShoulderR * 2.4))
    var midX = wx * .5 + side * bend
    var midY = wy * .5 - bend * .42
    var lightSide = (-nx * .42 - ny * .91) >= 0 ? 1 : -1
    var lox = n(nx * lightSide * blob.pipOffset)
    var loy = n(ny * lightSide * blob.pipOffset)

    if (elbow) {
        // 只取肘点垂直于肩腕连线的偏移。靠近肩膀时同步收弧，避免短翅鼓出尖角。
        var limit = Math.min(style.pixelStep * 2.5, wristDist * .18)
        var bow = Rig.clamp((elbow.x * nx + elbow.y * ny) * .16, -limit, limit)
        midX += nx * bow
        midY += ny * bow
    }
    var count = elbow ? 17 : armJointCount
    var joints = new Array(count)
    var edges = new Array((count - 1) * 2)
    var eo = blob.edgeOffset
    for (var i = 0; i < count; ++i) {
        var t = i / (count - 1), u = 1 - t
        var jx = n(2 * u * t * midX + t * t * wx)
        var jy = n(2 * u * t * midY + t * t * wy)
        var dtx = 2 * u * midX + 2 * t * (wx - midX)
        var dty = 2 * u * midY + 2 * t * (wy - midY)
        joints[i] = [jx, jy]
        if (i === 0) continue
        var tlen = Math.hypot(dtx, dty)
        var lnx = tlen > 1e-4 ? -dty / tlen : nx
        var lny = tlen > 1e-4 ? dtx / tlen : ny
        var ei = (i - 1) * 2
        edges[ei] = [n(jx + lnx * eo), n(jy + lny * eo)]
        edges[ei + 1] = [n(jx - lnx * eo), n(jy - lny * eo)]
    }

    return {
        chubby: true,
        dx: dx, dy: dy, sq: squash,
        hasArm: hasArm,
        joints: joints,
        edges: edges,
        lightOffset: [lox, loy],
        blob: blob,
        palm: palm,
        palmX: dx,
        palmY: dy,
        palmSx: n(1 + squash * .15),
        palmSy: n(1 - squash * .12)
    }
}
