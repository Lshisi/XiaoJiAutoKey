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
function typingPoint(point, shoulder) {
    var x = Rig.clamp(point.x, shoulder.x - 38, shoulder.x + 38)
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

// One continuous silhouette from the covered shoulder to a round palm. Width
// and palm radius stay tied to the illustration, independent of key distance.
Hand.prototype.solve = function(pose, shoulder, target, lift, pressure, engaged, dt, motion) {
    var root = Rig.local(pose, shoulder.x, shoulder.y)
    var follow = motion ? 1 - Math.exp(-26 * dt) : 1
    this.dx += ((target.x - shoulder.x) / pose.art.scale - this.dx) * follow
    this.dy += ((target.y - shoulder.y - lift) / pose.art.scale - this.dy) * follow
    this.pressure += (pressure - this.pressure) * (motion ? 1 - Math.exp(-44 * dt) : 1)
    this.limit += ((engaged ? pose.art.reach : this.restSpan) - this.limit) * follow
    var angle = Math.atan2(-this.dx, this.dy), span = Math.round(Rig.clamp(Math.hypot(this.dx, this.dy), 34, this.limit) * 4) / 4
    var press = Math.round(this.pressure * 28) / 28
    var fold = Math.round((1 - Rig.smooth(this.restSpan + 4, this.restSpan + 28, span)) * 24) / 24
    var skin = pose.art.handParts[this.part]
    var hand = { x: root.x, y: root.y, angle: angle * 180 / Math.PI,
        side: this.side, front: this.dy < 0 }
    if (skin) {
        hand.paint = handMatrix(skin)
    } else {
        if (!this.drawing || this.drawing.span !== span || this.drawing.pressure !== press || this.drawing.fold !== fold)
            this.drawing = featherPalm(span, press, fold)
        hand.art = this.drawing
    }
    pose.hands[this.part] = hand
}

// Align the complete painted hand's root and contact point with the shared reach.
function handMatrix(skin) {
    var dx = skin.tip[0] - skin.root[0], dy = skin.tip[1] - skin.root[1]
    var length = Math.hypot(dx, dy)
    var a = dy / length, b = dx / length, c = -dx / length, d = dy / length
    return [a, b, c, d, -a*skin.root[0]-c*skin.root[1], -b*skin.root[0]-d*skin.root[1]]
}

// Two shallow clefts make three rounded fingertips on one contact surface.
function featherPalm(h, pressure, fold) {
    var w = 1 - fold * .06 + pressure * .055
    var x = function(v, along) {
        var curve = Math.sin(Math.PI * along)
        return n(v*w + fold * 5.5 * curve * curve)
    }
    var y = function(offset) { return n(h - offset * (1 - pressure * .13)) }
    var shape = 'M-12 -4C-14 6 '+x(-13,.32)+' '+n(h*.32)+' '+x(-15,.65)+' '+n(h*.65)
      +'C'+x(-16,.79)+' '+n(h*.79)+' '+x(-17,1)+' '+y(8)+' '+x(-13,1)+' '+y(4)
      +'Q'+x(-10,1)+' '+y(.8)+' '+x(-5.4,1)+' '+y(.8)
      +'Q'+x(-2.7,1)+' '+y(.7)+' '+x(-4.7,1)+' '+y(5)
      +'C'+x(-3.3,1)+' '+y(3.5)+' '+x(-1.8,1)+' '+h+' '+x(2.9,1)+' '+h
      +'Q'+x(10.5,1)+' '+h+' '+x(7.6,1)+' '+y(5.8)
      +'Q'+x(11,1)+' '+y(1.2)+' '+x(14.4,1)+' '+y(3.5)
      +'C'+x(19.8,1)+' '+y(6.6)+' '+x(20.8,.92)+' '+y(13)+' '+x(20.3,.75)+' '+n(h*.75)
      +'C'+x(21,.51)+' '+n(h*.51)+' '+x(18,.23)+' '+n(h*.23)+' 12 -3Q1 -9 -12 -4Z'
    return { span: h, pressure: pressure, fold: fold, shape: shape }
}
