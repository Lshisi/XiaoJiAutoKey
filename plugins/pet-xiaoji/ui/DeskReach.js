.pragma library
.import "KeyboardLayout.js" as Board
.import "PetRig.js" as Rig

// BigFish's 108-key layout: the body travels to the mouse, each hand works
// close to its shoulder, and the keyboard itself identifies the exact key.
var mouseWindow = .9
var tapWindow = .36
var mouseShift = -76
var typingShift = 22
var paint = { ink: '#352a20', top: '#c7eafa', middle: '#bbe2f4', underside: '#9acbe2' }

function bias(point) {
    return Rig.clamp((point.x - Board.deck.centerX) / (Board.deck.width * .46), -1, 1)
}
function typingPoint(point, shoulder, side) {
    var x = Rig.clamp(point.x, shoulder.x - 38, shoulder.x + 38)
    if (side) x = shoulder.x + side * Rig.clamp(side * (x - shoulder.x), -12, 16)
    var edge = Board.rearY(x, 0)
    return { x: x, y: Rig.clamp(point.y, edge + 7, edge + 13) }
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
    var lift = 12 * (1 - Rig.smooth(.026, .085, age))
    var pressure = Rig.smooth(.035, .085, age) * (1 - Rig.smooth(.098, .165, age))
    return { lift: lift + (held ? 0 : 8 * Rig.smooth(.105, .175, age)),
        pressure: Math.max(pressure, held ? .46 * Rig.smooth(.085, .14, age) : 0) }
}

function Hand(part, side, axis) {
    this.part = part
    this.side = side
    this.axis = axis
    this.held = null
    this.lastPoint = null
    this.hitAt = -10
    this.automatic = false
    this.dx = this.axis[2] - this.axis[0]
    this.dy = this.axis[3] - this.axis[1]
    this.pressure = 0
    this.restSpan = Math.hypot(this.dx, this.dy)
    this.limit = this.restSpan
    this.drawing = null
}
function n(value) { return Math.round(value * 20) / 20 }

Hand.prototype.keyPoint = function(time, motion) {
    var age = time - this.hitAt
    if (age >= tapWindow) this.lastPoint = null
    return motion && this.automatic && age < repeatBeat && this.lastPoint ? this.lastPoint
        : this.held || (motion ? this.lastPoint : null)
}

// Keep the painted wing's proportions and use the round palm curve for the
// smooth illustrations. In both cases the wing follows its own contact point.
Hand.prototype.solve = function(pose, shoulder, target, lift, pressure, engaged, dt, motion, grip) {
    var root = Rig.local(pose, shoulder.x, shoulder.y)
    var skin = pose.art.handParts[this.part]
    var follow = motion ? 1 - Math.exp(-26 * dt) : 1
    if (skin && !pose.privacy && this.dy < 0 && target.y >= shoulder.y) {
        this.dx = this.axis[2] - this.axis[0]
        this.dy = this.axis[3] - this.axis[1]
    }
    this.dx += ((target.x - shoulder.x) / pose.art.scale - this.dx) * follow
    this.dy += ((target.y - shoulder.y - lift) / pose.art.scale - this.dy) * follow
    var angle = Math.atan2(-this.dx, this.dy), distance = Math.hypot(this.dx, this.dy)
    var style = pose.art.handShape, hold = style && style.hold
    var amount = hold ? Math.round((grip || 0) * 40) / 40 : 0
    if (amount) angle += Math.atan2(Math.sin(pose.plate.angle-angle), Math.cos(pose.plate.angle-angle)) * amount
    var hand = { part: this.part, x: root.x, y: root.y, angle: angle * 180 / Math.PI,
        side: this.side, front: this.dy < 0 && amount < .2 }
    if (skin) {
        var length = Math.hypot(skin.tip[0] - skin.root[0], skin.tip[1] - skin.root[1])
        // A short glide over the breast provides the upstroke and key contact
        // while the broad wing root still overlaps the body.
        var maxSlide = pose.privacy ? length * .72 : Math.max(0, pose.art.reach - length)
        var slide = Rig.clamp(distance - length, -length * .28, maxSlide)
        hand.x -= Math.sin(angle) * slide
        hand.y += Math.cos(angle) * slide
        hand.paint = handMatrix(skin)
    } else {
        this.pressure += (pressure - this.pressure) * (motion ? 1 - Math.exp(-44 * dt) : 1)
        this.limit += ((engaged ? pose.art.reach : this.restSpan) - this.limit) * follow
        var span = Math.round(Rig.clamp(distance, 34, this.limit) * 4) / 4
        var press = Math.round(this.pressure * 28) / 28
        var fold = Math.round((1 - Rig.smooth(this.restSpan + 4, this.restSpan + 28, span)) * 24) / 24
        if (!this.drawing || this.drawing.span !== span || this.drawing.pressure !== press
            || this.drawing.fold !== fold || this.drawing.grip !== amount)
            this.drawing = featherPalm(span, press, fold, style, amount)
        hand.art = this.drawing
        if (hold && this.side < 0) {
            var palm = Rig.rotate(this.side * (12 + (hold.palm[0]-12)*amount),
                span-12 + (hold.palm[1]-span+12)*amount, angle)
            hand.grip = { x: root.x + palm.x, y: root.y + palm.y, amount: amount }
        }
    }
    pose.hands[this.part] = hand
}

// Align the complete painted hand's root and contact point with the shared reach.
function handMatrix(skin) {
    var dx = skin.tip[0] - skin.root[0], dy = skin.tip[1] - skin.root[1]
    var length = Math.hypot(dx, dy)
    var mirror = skin.mirror ? -1 : 1
    var a = mirror * dy / length, b = dx / length, c = -mirror * dx / length, d = dy / length
    return [a, b, c, d, -a*skin.root[0]-c*skin.root[1], -b*skin.root[0]-d*skin.root[1]]
}

// Two shallow clefts make three rounded fingertips on one contact surface.
function featherPalm(h, pressure, fold, style, grip) {
    var w = (style ? style.width : 1) * (1 - fold * .06 + pressure * .055)
    var root = style ? style.rootWidth : 12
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
    var shadeSpan = h
    if (grip && style.hold) {
        var held = style.hold.curves
        for (var i = 0; i < curves.length; ++i) {
            for (var j = 1; j < curves[i].length; ++j)
                curves[i][j] += (held[i][j] - curves[i][j]) * grip
        }
        shadeSpan += (style.hold.span - h) * grip
    }
    var shape = style && style.pixelStep ? steppedPalm(curves, style.pixelStep)
        : curves.map(function(c) { return c[0] + c.slice(1).join(' ') }).join('') + 'Z'
    return { span: h, shadeSpan: shadeSpan, pressure: pressure, fold: fold, grip: grip || 0, shape: shape }
}

// Follow the same feather curve on a small pixel grid, leaving the gradient
// and rounded contact surface consistent with the painted body.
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
