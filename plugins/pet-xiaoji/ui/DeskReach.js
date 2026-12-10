.pragma library
.import "KeyboardLayout.js" as Board
.import "PetRig.js" as Rig

// BigFish's 108-key layout: the body travels to the mouse, each hand works
// close to its shoulder, and the keyboard itself identifies the exact key.
var mouseWindow = .9
var tapWindow = .36
var tapContact = .085
var mouseShift = -76
var typingShift = 22
var paint = { ink: '#352a20', top: '#c7eafa', middle: '#bbe2f4', underside: '#9acbe2' }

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

function bias(point) {
    return Rig.clamp((point.x - Board.deck.centerX) / (Board.deck.width * .46), -1, 1)
}
function typingPoint(point, shoulder, side) {
    var x = Rig.clamp(point.x, shoulder.x - 38, shoulder.x + 38)
    if (side) x = shoulder.x + side * Rig.clamp(side * (x - shoulder.x), -12, 16)
    var edge = Board.rearY(x, 0)
    return { x: x, y: Rig.clamp(point.y, edge + 7, edge + 13) }
}

// KuroCat BigFish-style comfortable reach for chubby arms: land cleanly on the
// upper/middle key rows around each shoulder without over-stretching into a stick.
function chubbyTypingPoint(point, shoulder, side, bounce) {
    var inner = 58, outer = 48
    var minX = shoulder.x - (side < 0 ? outer : inner)
    var maxX = shoulder.x + (side < 0 ? inner : outer)
    var x = Rig.clamp(point.x, minX, maxX)
    var edge = Board.rearY(x, bounce || 0)
    return { x: x, y: Rig.clamp(point.y + (bounce || 0), edge + 6, edge + 22) }
}

function paintedContact(point, shoulder, span, bounce) {
    // Aim at the input while keeping the palm over the desk and close to vertical.
    var tilt = Board.deck.tilt * Math.PI / 180
    var key = Rig.rotate(point.x - shoulder.x, point.y + bounce - shoulder.y, -tilt)
    var nearRow = (Board.rearY(shoulder.x, bounce) - shoulder.y) * Math.cos(tilt) + 8
    var swing = Math.min(Math.PI / 6, Math.acos(Rig.clamp(nearRow / span, 0, 1)))
    var aim = Rig.clamp(Math.atan2(key.x, key.y), -swing, swing)
    var tip = Rig.rotate(span * Math.sin(aim), span * Math.cos(aim), tilt)
    return { x: shoulder.x + tip.x, y: shoulder.y + tip.y }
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

function Hand(part, side, axis) {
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

Hand.prototype.solve = function(pose, shoulder, target, lift, pressure, engaged, dt, motion, tuck, dock, front, maxReach) {
    var skin = pose.art.handParts[this.part]
    var chubby = pose.art.chubbyArm
    var follow = motion ? 1 - Math.exp(-(skin ? 37 : 26) * dt) : 1
    var root = Rig.local(pose, shoulder.x, shoulder.y)
    if (chubby) {
        this.dx += ((target.x - shoulder.x) / pose.art.scale - this.dx) * follow
        this.dy += ((target.y - shoulder.y - lift) / pose.art.scale - this.dy) * follow
        this.pressure += (pressure - this.pressure) * (motion ? 1 - Math.exp(-44 * dt) : 1)
        this.squash = motion ? this.squash * Math.exp(-14 * dt) : (pressure > .2 ? .55 : 0)
        var maxLen = maxReach || pose.art.reach || (this.restSpan * 1.65)
        var localVec = Rig.rotate(this.dx, this.dy, -pose.plate.angle)
        var rawLen = Math.hypot(localVec.x, localVec.y)
        var clampedLen = Math.min(rawLen, maxLen)
        var scaleLen = rawLen > 1e-4 ? clampedLen / rawLen : 1
        var dx = n(localVec.x * scaleLen)
        var dy = n(localVec.y * scaleLen)
        var sq = Math.round(Rig.clamp(Math.max(this.squash, this.pressure * .55, pose.privacy ? .26 : 0), 0, 1) * 40) / 40
        if (!this.drawing || this.drawing.dx !== dx || this.drawing.dy !== dy || this.drawing.sq !== sq) {
            this.drawing = pixelRigArm(dx, dy, this.side, sq, chubby)
        }
        pose.hands[this.part] = {
            part: this.part,
            x: root.x,
            y: root.y,
            angle: pose.plate.angle * 180 / Math.PI,
            side: this.side,
            // Behind collar/beads/cape during normal use; lifts over them during privacy eye-cover.
            front: !!front,
            art: this.drawing
        }
        return
    }
    if (skin) {
        var rest = skin.restAngle + pose.plate.angle
        var toward = Math.atan2(target.y - lift - shoulder.y, target.x - shoulder.x) - rest - this.turn
        this.turn += Math.atan2(Math.sin(toward), Math.cos(toward)) * follow
        var direction = rest + this.turn
        pose.hands[this.part] = {
            part: this.part, x: root.x, y: root.y,
            angle: (direction - Math.PI / 2) * 180 / Math.PI,
            side: this.side, front: front || pose.privacy && Math.sin(direction) < 0
        }
        return
    }
    this.dx += ((target.x - shoulder.x) / pose.art.scale - this.dx) * follow
    this.dy += ((target.y - shoulder.y - lift) / pose.art.scale - this.dy) * follow
    var dx = this.dx, dy = this.dy
    if (dock) {
        dx += ((dock.x - shoulder.x) / pose.art.scale - dx) * dock.weight
        dy += ((dock.y - shoulder.y) / pose.art.scale - dy) * dock.weight
        pressure *= 1 - dock.weight
    }
    var angle = Math.atan2(-dx, dy), distance = Math.hypot(dx, dy)
    if (tuck) {
        var turn = pose.plate.angle - angle
        angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * tuck
    }
    var hand = { part: this.part, x: root.x, y: root.y, angle: angle * 180 / Math.PI,
        side: this.side, front: dy < 0 && tuck < .5 }
    this.pressure += (pressure - this.pressure) * (motion ? 1 - Math.exp(-44 * dt) : 1)
    this.limit += ((engaged ? pose.art.reach : this.restSpan) - this.limit) * follow
    var style = pose.art.handShape
    var span = Rig.clamp(distance, 34, this.limit)
    if (dock) span += (distance + style.width * .09 - span) * dock.weight
    span = Math.round(span * 4) / 4
    var press = Math.round(this.pressure * 28) / 28
    var fold = Math.round((1 - Rig.smooth(this.restSpan + 4, this.restSpan + 28, span)) * 24) / 24
    var shapeTuck = Math.round(tuck * 40) / 40
    if (!this.drawing || this.drawing.span !== span || this.drawing.pressure !== press
        || this.drawing.fold !== fold || this.drawing.tuck !== shapeTuck)
        this.drawing = style ? pixelPalm(span, press, fold, style, shapeTuck, this.side < 0)
            : featherPalm(span, press, fold)
    hand.art = this.drawing
    if (dock) {
        var tip = hand.art.palm
        var palm = Rig.rotate(this.side * tip.x, tip.y, angle)
        hand.grip = { x: root.x + palm.x, y: root.y + palm.y,
            // Blend the occluded part as the grip slips back under the scarf.
            overlap: hand.front ? 0 : Rig.smooth(.51, .75, tuck) }
    }
    pose.hands[this.part] = hand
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

// Rigid-part pixel-art rig with open shoulder root & seamless wrist fusion:
// - Pass 1 renders side-edge ink stamps for joints i=1..N-1 (root i=0 stays open
//   without a dark end-cap) plus palm.ink; Pass 2 renders arm base/shading; Pass 3
//   renders palm base/shading, fusing wrist and palm seamlessly with zero cutoff line.
// - No approximate runtime occlusion polygons or angle thresholds: collar.png itself
//   provides pixel-exact occlusion behind collars/beads/capes, guaranteeing 0% flicker.
function pixelRigArm(dx, dy, side, squash, style) {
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

    var joints = new Array(armJointCount)
    var edges = new Array((armJointCount - 1) * 2)
    var eo = blob.edgeOffset
    for (var i = 0; i < armJointCount; ++i) {
        var t = i / (armJointCount - 1)
        var u = 1 - t
        var jx = n(2 * u * t * midX + t * t * wx)
        var jy = n(2 * u * t * midY + t * t * wy)
        joints[i] = [jx, jy]
        if (i === 0) continue
        var dtx = 2 * u * midX + 2 * t * (wx - midX)
        var dty = 2 * u * midY + 2 * t * (wy - midY)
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

// Two shallow clefts make three rounded fingertips on one contact surface.
function featherPalm(h, pressure, fold) {
    var w = 1 - fold * .06 + pressure * .055
    var root = 12
    var x = function(v, along) {
        var curve = Math.sin(Math.PI * along)
        return n(v*w + fold * 5.5 * curve * curve)
    }
    var y = function(offset) { return n(h - offset * (1 - pressure * .13)) }
    var curves = [
        ['M', -root, -4],
        ['C', -root-2, 6, x(-13,.32), n(h*.32), x(-15,.65), n(h*.65)],
        ['C', x(-16,.79), n(h*.79), x(-17,1), y(8), x(-13,1), y(4)],
        ['Q', x(-10,1), y(.8), x(-5.4,1), y(.8)],
        ['Q', x(-2.7,1), y(.7), x(-4.7,1), y(5)],
        ['C', x(-3.3,1), y(3.5), x(-1.8,1), h, x(2.9,1), h],
        ['Q', x(10.5,1), h, x(7.6,1), y(5.8)],
        ['Q', x(11,1), y(1.2), x(14.4,1), y(3.5)],
        ['C', x(19.8,1), y(6.6), x(20.8,.92), y(13), x(20.3,.75), n(h*.75)],
        ['C', x(21,.51), n(h*.51), x(18,.23), n(h*.23), root, -3],
        ['Q', 1, -9, -root, -4]
    ]
    var shape = curves.map(function(c) { return c[0] + c.slice(1).join(' ') }).join('') + 'Z'
    return { span: h, shadeSpan: h, pressure: pressure, fold: fold, tuck: 0, shape: shape }
}

// Follow the spread reference's shallow upper edge and curved lower edge.
function pixelPalm(h, pressure, fold, style, tuck, left) {
    var w = style.width * (1 + pressure * .04)
    var tip = h - pressure * 2
    var curves = [
        ['M', -.16*w, -3],
        ['C', -.29*w, tip*.04, -.32*w, tip*.13, -.28*w, tip*.23],
        ['C', -.24*w, tip*.49, -.17*w, tip*.77, -.10*w, tip*.91],
        ['C', -.07*w, tip*.97, -.035*w, tip, 0, tip],
        ['C', .065*w, tip, .14*w, tip*.98, .163*w, tip*.89],
        ['C', .188*w, tip*.70, .195*w, tip*.50, .207*w, tip*.32],
        ['C', .22*w, tip*.16, .225*w, tip*.05, .15*w, -2],
        ['Q', 0, -8, -.16*w, -3]
    ]
    var palm = { x: 0, y: h - style.width * .09 }
    if (tuck) {
        var folded = left ? style.hold.curves : style.foldedRight
        for (var i = 0; i < curves.length; ++i) {
            for (var j = 1; j < curves[i].length; ++j)
                curves[i][j] += (folded[i][j] - curves[i][j]) * tuck
        }
        if (left) {
            palm.x += (style.hold.palm[0] - palm.x) * tuck
            palm.y += (style.hold.palm[1] - palm.y) * tuck
        }
    }
    return { span: h, shadeSpan: h, pressure: pressure, fold: fold, tuck: tuck, palm: palm,
        shape: steppedPalm(curves, style.pixelStep) }
}

// Sample the same contour at fine square-pixel intervals matching the body's
// painted edges. Keep hard corners and the source artwork's shading detail.
function steppedPalm(curves, step) {
    var startX = curves[0][1], startY = curves[0][2]
    var x = Math.round(startX / step) * step, y = Math.round(startY / step) * step
    var path = 'M' + x + ' ' + y
    for (var i = 1; i < curves.length; ++i) {
        var c = curves[i], cubic = c[0] === 'C'
        for (var j = 1; j <= 32; ++j) {
            var t = j / 32, u = 1 - t
            var px = cubic ? u*u*u*startX + 3*u*u*t*c[1] + 3*u*t*t*c[3] + t*t*t*c[5]
                : u*u*startX + 2*u*t*c[1] + t*t*c[3]
            var py = cubic ? u*u*u*startY + 3*u*u*t*c[2] + 3*u*t*t*c[4] + t*t*t*c[6]
                : u*u*startY + 2*u*t*c[2] + t*t*c[4]
            var nextX = Math.round(px / step) * step, nextY = Math.round(py / step) * step
            if (nextX !== x) { path += 'H' + nextX; x = nextX }
            if (nextY !== y) { path += 'V' + nextY; y = nextY }
        }
        startX = c[c.length - 2]; startY = c[c.length - 1]
    }
    return path + 'Z'
}
