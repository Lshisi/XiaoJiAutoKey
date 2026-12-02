.pragma library
.import "KeyboardLayout.js" as Board
.import "ChunyangData.js" as Art
.import "PetRig.js" as Rig
.import "PetSword.js" as Sword
.import "KeyBubbles.js" as Feedback
.import "DeskReach.js" as Desk
.import "PetExpression.js" as Face

// Motion adapted from KuroCat v5.1.8, MIT. Copyright (c) 2026 KuroCat Contributors.
// See ../third_party/kurocat/LICENSE and NOTICE.md.
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)) }
function approach(rate, dt) { return 1 - Math.exp(-rate * dt) }
function Spring(x, hz, damping) { this.x = x; this.v = 0; this.hz = hz; this.damping = damping }
Spring.prototype.step = function(target, dt) {
    var w = 2 * Math.PI * this.hz
    var n = Math.max(1, Math.ceil(dt * 240)), h = dt / n
    for (var i = 0; i < n; ++i) {
        this.v += (w * w * (target - this.x) - 2 * this.damping * w * this.v) * h
        this.x += this.v * h
    }
    return this.x
}

var durations = { finish: 0.9, pet: 1.3, land: 0.8, wake: 1.2,
    look: 1.3, listen: 1.3, ruffle: 0.9, stretch: 1.4, yawn: 1.7,
    hop: 0.84, waving: 1.2, blink: 0.4 }
function Simulation() {
    this.time = 0
    this.action = "idle"
    this.serial = 0
    this.actionTime = 0
    this.finished = false
    this.lastInput = -10
    this.lastMouse = -10
    this.lastCursor = null
    this.cursorVelocity = 0
    this.privacy = false
    this.energy = 0
    this.heat = 0
    // BigFish's 108-key body springs: k=160, drag=18 for travel; k=180, drag=17 for roll.
    this.travel = new Spring(0, 2.013, .712)
    this.roll = new Spring(0, 2.135, .634)
    this.dive = 0
    this.bob = 0
    this.lastKeyPoint = null
    this.lastOwner = ''
    this.lastMouseClick = -10
    this.mouseOffsetX = 0
    this.mouseOffsetY = 0
    this.mouseAimX = 0
    this.mouseAimY = 0
    this.groovePhase = 0
    this.breathPhase = 0
    this.blinkAt = -10
    this.nextBlink = 3.6 + Math.random() * 2.6
    this.eyeRest = 0
    this.expression = new Face.Expression()
    this.gestures = { pet: 0, stretch: 0, yawn: 0, finish: 0, look: 0, listen: 0, ruffle: 0, waving: 0, blink: 0, wake: 0 }
    this.mouseLeft = false
    this.mouseRight = false
    this.mouseMiddle = false
    this.mouseLeftGlow = 0
    this.mouseRightGlow = 0
    this.mouseMiddleGlow = 0
    this.keyboardBounce = 0
    this.wheel = 0
    this.downKeys = []
    this.pressOrder = 0
    this.previousInput = -10
    this.bubbles = new Feedback.Bubbles()
    this.lastBias = 0
    this.sword = new Sword.Motion()
    this.keys = Board.keys.map(function() { return { down: false, depth: 0, glow: 0, side: '', order: 0 } })
    this.left = new Desk.Hand('leftHand', -1)
    this.right = new Desk.Hand('rightHand', 1)
    this.head = new Spring(0, 2.6, 0.62)
    this.spine = new Spring(0, 1.9, 0.72)
    this.hunch = new Spring(0, 2, 0.68)
    this.squash = new Spring(0, 2.6, 0.54)
    this.gaze = new Spring(0, 9.5, 0.96)
    this.gazeY = new Spring(0, 9.5, 0.96)
    this.ribbon = new Spring(0, 3.1, 0.38)
    this.scruff = new Spring(0, 5, 0.72)
    this.swing = new Spring(0, 2.9, 0.24)
    this.hop = new Spring(0, 5, 0.72)
    this.sleep = 0
}

Simulation.prototype.select = function(action, serial) {
    if (action === this.action && serial === this.serial) return
    this.action = action
    this.serial = serial
    this.actionTime = 0
    this.finished = false
    if (action === "land") this.squash.v += 1.7
    if (action === "blink") {
        this.blinkAt = -10
        this.nextBlink = this.time + 4.5 + Math.random() * 2.7
    }
}

Simulation.prototype.releaseMouseForKeycap = function() {
    this.lastMouse = -10
    this.mouseLeft = false
    this.mouseRight = false
    this.mouseMiddle = false
}

Simulation.prototype.usingMouse = function() {
    return this.mouseLeft || this.mouseRight || this.mouseMiddle || this.time - this.lastMouse < Desk.mouseWindow
}

Simulation.prototype.owner = function(spec) {
    var rightBusy = this.time - this.right.hitAt < .135, held = 0
    for (var i = 0; i < this.keys.length; ++i) {
        var key = this.keys[i]
        if (i === spec.index || !key.down || !key.side || key.side === "sword") continue
        ++held
        if (key.side === "right") rightBusy = true
    }
    var mousing = this.usingMouse()
    var burst = this.energy > .24 || (this.time - this.lastInput < .45 && this.time - this.previousInput < .45)
    if (held >= 2 || (mousing && rightBusy) || ((spec.id === 'enter' || spec.id === 'np_ent') && burst)) return 'sword'
    if (mousing) return 'right'
    return Board.center(spec).x < Board.deck.centerX - 2 ? 'left' : 'right'
}

Simulation.prototype.hit = function(spec, count, owner) {
    var key = this.keys[spec.index]
    var side = owner || this.owner(spec), left = side === "left"
    var point = Board.center(spec)
    var hand = left ? this.left : this.right
    key.side = side
    key.depth = 1
    key.glow = 1
    this.keyboardBounce = Math.min(1, this.keyboardBounce + 0.45)
    if (side === "sword") this.sword.hit(spec, Board.contact(point), this.time)
    else {
        hand.lastPoint = point
        hand.hitAt = this.time
    }
    this.bubbles.press(spec, point.x, this.time)
    this.groovePhase += 1.22
    this.previousInput = this.lastInput
    this.lastInput = this.time
    this.lastKeyPoint = point
    this.lastOwner = side
    this.lastBias = Desk.bias(point)
    this.bob = Math.min(1.1, this.bob + .72)
    this.expression.press(this.time, count)
    this.heat = Math.min(1.2, this.heat + Math.min(count, 4) * 0.18)
    this.head.v += (left ? -1 : 1) * 0.42
    this.squash.v += 0.65
}

Simulation.prototype.clearInput = function() {
    this.bubbles.clear()
    this.previousInput = -10
    this.downKeys = []
    this.mouseLeft = false
    this.mouseRight = false
    this.mouseMiddle = false
    this.mouseLeftGlow = 0
    this.mouseRightGlow = 0
    this.mouseMiddleGlow = 0
    this.keyboardBounce = 0
    this.wheel = 0
    this.lastInput = -10
    this.lastMouse = -10
    this.lastCursor = null
    this.lastMouseClick = -10
    this.lastKeyPoint = null
    this.lastBias = 0
    this.mouseAimX = this.mouseAimY = 0
    this.bob = 0
    this.expression.clear()
    this.heat = 0
    this.energy = 0
    this.left.held = null
    this.right.held = null
    this.left.hitAt = -10
    this.right.hitAt = -10
    this.left.lastPoint = this.right.lastPoint = null
    this.sword.clear()
    for (var i = 0; i < this.keys.length; ++i) {
        this.keys[i].down = false
        this.keys[i].depth = 0
        this.keys[i].glow = 0
    }
}

Simulation.prototype.consume = function(frame, physical, output, animate, pointerWidth, pointerHeight) {
    var wasPrivate = this.privacy
    this.privacy = frame.privacy === true
    if (this.privacy) {
        if (!wasPrivate) this.clearInput()
        return
    }
    if (!animate) {
        this.sword.clear()
        this.bubbles.clear()
        this.expression.clear()
        this.lastKeyPoint = null
        this.lastMouseClick = this.lastMouse = this.lastInput = -10
        this.left.hitAt = this.right.hitAt = -10
    }
    if (physical && Number.isFinite(frame.cursorX) && Number.isFinite(frame.cursorY)) {
        if (this.lastCursor && animate) {
            var dx = frame.cursorX - this.lastCursor.x, dy = frame.cursorY - this.lastCursor.y
            var travel = Math.hypot(dx / pointerWidth, dy / pointerHeight)
            var typingNow = this.time - this.lastInput < .5 || this.downKeys.length > 0
            if (travel >= (this.sleep > .35 ? .006 : .0028)) {
                this.lastCursor = { x: frame.cursorX, y: frame.cursorY }
                this.cursorVelocity = clamp(dx * .014, -1.2, 1.2)
                if (!typingNow || travel >= .015) this.lastMouse = this.time
            }
        } else this.lastCursor = { x: frame.cursorX, y: frame.cursorY }
    }
    if (frame.wheel && (physical || output) && animate) {
        this.wheel = 1; this.lastMouse = this.lastMouseClick = this.time
    }
    if (frame.pointerMoved && output && animate) this.lastMouse = this.time
    this.downKeys = []
    this.mouseLeft = false
    this.mouseRight = false
    this.mouseMiddle = false
    this.left.held = null
    this.right.held = null
    this.sword.held = null
    var previous = this.keys.map(function(key) { return key.down })
    var pending = []
    for (var i = 0; i < this.keys.length; ++i) this.keys[i].down = false
    var records = frame.keys || []
    for (var m = 0; m < records.length; ++m) {
        var mouse = records[m]
        if (!mouse.mouse) continue
        var pressed = (physical && mouse.physicalDown) || (output && mouse.outputDown)
        if (mouse.code === 1) this.mouseLeft = pressed
        if (mouse.code === 2) this.mouseRight = pressed
        if (mouse.code === 4) this.mouseMiddle = pressed
    }
    for (var j = 0; j < records.length; ++j) {
        var record = records[j]
        var down = (physical && record.physicalDown) || (output && record.outputDown)
        var hits = Math.max(physical ? record.physicalHits : 0, output ? record.outputHits : 0)
        if (record.mouse) {
            if (record.code === 1) this.mouseLeft = down
            if (record.code === 2) this.mouseRight = down
            if (record.code === 4) this.mouseMiddle = down
            if (animate && (down || hits > 0)) {
                this.lastMouse = this.time
                if (record.code === 1) this.mouseLeftGlow = 1
                if (record.code === 2) this.mouseRightGlow = 1
                if (record.code === 4) this.mouseMiddleGlow = 1
                if (hits > 0) {
                    this.squash.v += 0.35; this.lastMouseClick = this.time
                    this.bubbles.mouse(record.code, Board.mouse.centerX + this.mouseOffsetX, Board.mouse.centerY + this.mouseOffsetY, this.time)
                }
            }
            continue
        }
        var spec = Board.byCode[record.code]
        if (!spec) continue
        var state = this.keys[spec.index]
        state.down = state.down || down
        if (down || hits > 0) pending.push({ spec: spec, hits: hits })
    }
    // Retain owners for held keys; assign new keys against the whole input frame.
    for (var n = 0; n < pending.length; ++n) {
        var entry = pending[n], state = this.keys[entry.spec.index]
        if (!previous[entry.spec.index]) state.side = ""
    }
    for (var n = 0; n < pending.length; ++n) {
        var entry = pending[n], state = this.keys[entry.spec.index]
        if (!state.side) {
            state.side = this.owner(entry.spec)
            state.order = ++this.pressOrder
        }
        if (animate && entry.hits > 0) this.hit(entry.spec, entry.hits, state.side)
    }
    for (var k = 0; k < Board.keys.length; ++k) {
        if (this.keys[k].down) this.downKeys.push(Board.keys[k])
        else { this.keys[k].side = ''; this.keys[k].order = 0 }
    }
    var latest = { left: -1, right: -1, sword: -1 }
    for (var k = 0; k < this.downKeys.length; ++k) {
        var held = this.downKeys[k], state = this.keys[held.index], side = state.side
        if (state.order > latest[side]) {
            latest[side] = state.order
            var point = Board.center(held)
            this[side].held = side === 'sword' ? Board.contact(point) : point
        }
    }
}

Simulation.prototype.step = function(dt, gazeX, gazeY, motion) {
    dt = Math.min(0.05, dt)
    this.time += dt
    this.actionTime += dt
    var duration = durations[this.action]
    var env = duration ? Math.sin(Math.PI * clamp(this.actionTime / duration, 0, 1)) : 0
    for (var name in this.gestures)
        this.gestures[name] += ((this.action === name ? env : 0) - this.gestures[name]) * approach(12, dt)
    if (duration && this.actionTime >= duration) this.finished = true
    var holding = this.downKeys.length > 0
    var typing = !this.privacy && (holding || (motion && this.time - this.lastInput < .55))
    var drag = this.action === 'drag'
    var petting = this.action === 'pet' && this.lastInput <= this.time - this.actionTime
    var atDesk = !this.privacy && !drag && this.action !== 'sleep' && !petting
    var mousing = atDesk && (motion ? this.usingMouse() : this.mouseLeft || this.mouseRight || this.mouseMiddle)
    this.heat *= Math.exp(-3.2 * dt)
    this.energy += ((typing ? Math.max(0.2, this.heat) : 0) - this.energy) * approach(9, dt)
    this.sleep += ((this.action === "sleep" ? 1 : 0) - this.sleep) * approach(4, dt)
    var look = Math.sin(this.time * 3.2) * this.gestures.look
    var listen = this.gestures.listen * 0.2
    var pet = petting ? this.gestures.pet : 0
    var ruffle = Math.sin(this.time * 34) * this.gestures.ruffle
    var stretch = this.gestures.stretch
    var yawn = this.gestures.yawn
    var finish = this.gestures.finish
    var waiting = this.action === "waiting" && !typing && !mousing
    var resting = this.action === "rest" && !typing && !mousing
    if (mousing && motion) {
        this.mouseAimX = clamp(gazeX, -1, 1) * 7
        this.mouseAimY = clamp(gazeY, -1, 1) * 5.5
    }
    var mouseFollow = approach(28, dt)
    this.mouseOffsetX += (this.mouseAimX - this.mouseOffsetX) * mouseFollow
    this.mouseOffsetY += (this.mouseAimY - this.mouseOffsetY) * mouseFollow
    var mx = Board.mouse.centerX + (motion ? this.mouseOffsetX : 0)
    var my = Board.mouse.centerY + (motion ? this.mouseOffsetY : 0)
    var button = Board.mouseButton(mx, my, this.mouseLeft, this.mouseRight)
    if (!holding && this.time - this.lastInput >= .95) this.lastKeyPoint = null
    var lookAt = this.lastKeyPoint && this.lastInput >= this.lastMouseClick ? this.lastKeyPoint : mousing ? button : null
    var gx = lookAt ? (lookAt.x - Desk.bodyCenter - this.travel.x) / 105 : gazeX
    var gy = lookAt ? (lookAt.y - (Art.origin[1] + Art.axes.eyesOpen[1] * Art.scale)) / 145 : gazeY
    var gaze = this.gaze.step(atDesk ? clamp(gx, -1, 1) : 0, dt)
    var gazeVertical = this.gazeY.step(atDesk ? clamp(gy, -1, 1) : 0, dt)
    var hunch = this.hunch.step(typing ? 0.3 + this.energy * 0.5 : this.sleep * 0.4 + (resting ? 0.12 : 0), dt)
    var lean = this.spine.step(atDesk ? this.lastBias * this.energy * .13 : 0, dt)
    var deskX = 0, deskTilt = 0
    if (mousing) {
        deskX = Desk.mouseShift + clamp(gazeX, -1, 1) * 6
        deskTilt = -.10
    } else if (atDesk && typing) {
        deskX = this.lastBias * Desk.typingShift
        deskTilt = this.lastBias * .095
        if (this.lastOwner === 'sword') {
            deskX = this.lastBias >= 0 ? -7 : 8
            deskTilt = this.lastBias >= 0 ? -.075 : .055
        }
    }
    var bodyShift = motion ? this.travel.step(deskX, dt) : deskX
    var bodyTilt = motion ? this.roll.step(deskTilt, dt) : deskTilt
    var approachDesk = atDesk ? (mousing ? 77 : typing ? 76 : 0) : 0
    this.dive += (approachDesk - this.dive) * approach(approachDesk > this.dive ? 18 : 10, dt)
    this.bob *= Math.exp(-12 * dt)
    this.groovePhase += dt * (4.8 + this.energy * 5.2)
    var groove = Math.sin(this.groovePhase) * this.energy
    var tilt = this.head.step(gaze * 0.055 + look * 0.13 + listen + ruffle * 0.045 + groove * 0.06 + pet * 0.08
        + (waiting ? Math.sin(this.time * 1.1) * 0.05 : 0), dt)
    var squash = this.squash.step(this.sleep * 0.12 + pet * 0.035 - stretch * 0.1 + hunch * 0.015, dt)
    var lift = this.scruff.step(drag ? 1 : 0, dt)
    var swing = this.swing.step(drag ? this.cursorVelocity : 0, dt)
    this.cursorVelocity *= Math.exp(-5 * dt)
    var ribbon = this.ribbon.step(tilt * 0.7 + lean * 0.07 + swing * 0.13 + groove * 0.025, dt)
    var hopTarget = this.action === "hop" ? Math.max(0, Math.sin(Math.PI * clamp(this.actionTime / 0.65, 0, 1))) * 42 : 0
    var hop = Math.max(0, this.hop.step(hopTarget, dt))
    this.breathPhase += dt * (2.7 - this.sleep * 0.5 - (resting ? 0.5 : 0))
    var breath = Math.sin(this.breathPhase) * (0.8 + this.sleep * 0.7)
    if (this.sleep >= 0.5) this.nextBlink = this.time + 4.5
    if (motion && this.sleep < 0.5 && this.time >= this.nextBlink) {
        this.blinkAt = this.time
        this.nextBlink = this.time + 4.5 + Math.random() * 2.7
    }
    var blinkTime = (this.time - this.blinkAt) / .135
    var blink = Rig.smooth(0, 0.35, blinkTime) * (1 - Rig.smooth(0.5, 1, blinkTime))
    if (this.action === "blink") {
        var blinkPhase = this.actionTime / durations.blink
        blink = Math.max(blink, Rig.smooth(0.04, 0.3, blinkPhase) * (1 - Rig.smooth(0.5, 0.92, blinkPhase)))
    }
    var blush = this.expression.step(this.time, dt, pet, this.privacy, motion)
    var attentive = typing || mousing || this.time - this.lastInput < 1.3 || this.time - this.lastMouse < 1.3
        || (this.action !== "idle" && this.action !== "rest" && this.action !== "sleep" && this.action !== "pet")
    var workingEyes = attentive ? (this.expression.tier === 2 ? .80 : typing || mousing ? .93 : 1) : 0
    var eyeTarget = (1 - this.sleep) * (1 - pet * .9) * (1 - yawn * .55) * workingEyes
    this.eyeRest = motion ? this.eyeRest + (eyeTarget - this.eyeRest) * approach(14, dt) : eyeTarget
    var eyeOpen = this.privacy ? 0 : clamp(this.eyeRest * (motion ? 1 - blink : 1), 0, 1)
    // The two beans fixate the same key or mouse button. Settle back onto the
    // painted lid before closing; the upper lid moves over the highlight.
    var eyeX = motion ? gaze * 4.3 + look * 2.1 : atDesk && lookAt ? clamp(gx, -1, 1) * 4.3 : 0
    var eyeY = motion ? gazeVertical * 3.1 : atDesk && lookAt ? clamp(gy, -1, 1) * 3.1 : 0
    var pose = {
        originX: Art.origin[0] + bodyShift,
        originY: Art.origin[1] + (motion ? this.dive + this.bob * 3.8 - lift * 24 - hop : approachDesk),
        spine: motion ? [lean * 58 + groove * 8 + ruffle * 2.3,
            hunch * 13 + this.sleep * 16.5 - yawn * 6.5 + finish * 8 - this.gestures.wake * 4,
            stretch, lift] : [0, 0, 0, 0],
        body: motion ? [breath, squash, swing, this.sleep * 0.045 + this.energy * 0.018 - lift * 0.05] : [0, 0, 0, 0],
        head: motion ? [tilt + ruffle * .045, gaze * 1.3, gazeVertical, bodyTilt] : [0, 0, 0, bodyTilt],
        parts: { body: [0, 0, 0, 0], collar: [0, 0, 0, bodyTilt],
            eyesOpen: [eyeOpen, eyeX * eyeOpen, eyeY * eyeOpen, 0], eyesClosed: [0, 0, 0, 0],
            sword: [0, 0, 0, motion ? lean * 0.065 + ribbon * 0.3 : 0],
            ribbon: [motion ? ribbon : 0, motion ? this.energy * 1.8 + Math.abs(swing) * 3 : 0, this.time * 6, bodyTilt],
            tassel: [motion ? -ribbon * .9 - tilt * .22 : 0, motion ? this.energy * .6 : 0, this.time * 7 - .7, bodyTilt] },
        hands: {}, yawn: motion ? yawn : 0, eyeOpen: eyeOpen, lidPath: Face.aperture(Art, eyeOpen), privacy: this.privacy,
        mouseX: mx, mouseY: my, blush: blush
    }
    pose.plate = Rig.bodyPlate(pose)
    pose.cloth = { ribbon: Rig.clothMatrix(pose, 'ribbon'), tassel: Rig.clothMatrix(pose, 'tassel') }
    pose.cheeks = blush > .08 ? Face.cheeks.map(function(p) { return Rig.point(pose, p[0], p[1]) }) : []
    for (var i = 0; i < 2; ++i) {
        var left = i === 0, hand = left ? this.left : this.right, axis = hand.axis, sign = hand.side
        var shoulder = Rig.scene(pose, axis[0], axis[1]), rest = Rig.scene(pose, axis[2], axis[3])
        var target = { x: rest.x, y: rest.y }, liftHand = 0, pressure = 0, engaged = false
        var age = this.time - hand.hitAt
        if (age >= Desk.tapWindow) hand.lastPoint = null
        var keyPoint = hand.held || (motion ? hand.lastPoint : null)
        if (this.privacy) {
            target = Rig.scene(pose, left ? 107 : 198, 145)
        } else if (motion && pet > .01) {
            target.x += (shoulder.x + sign * 38 - target.x) * pet
            target.y += (shoulder.y + 28 + sign * Math.sin(this.time * 16) * 5 - target.y) * pet
        } else if (left && mousing) {
            target = button
            var click = Desk.stroke(this.time - this.lastMouseClick, this.mouseLeft || this.mouseRight || this.mouseMiddle, motion)
            liftHand = this.mouseLeft || this.mouseRight || this.mouseMiddle || this.time - this.lastMouseClick < .15 ? click.lift * .58 : 4
            pressure = click.pressure; engaged = true
        } else if (atDesk && keyPoint) {
            var contact = Desk.typingPoint(keyPoint, shoulder, sign)
            var tap = Desk.stroke(age, !!hand.held, motion)
            var weight = hand.held ? 1 : 1 - Rig.smooth(.17, Desk.tapWindow, age)
            target.x += (contact.x - rest.x) * weight
            target.y += (contact.y + 2 + this.keyboardBounce * 1.1 - rest.y) * weight
            liftHand = tap.lift * weight; pressure = tap.pressure; engaged = true
        } else if (motion && (stretch || (!typing && left && this.gestures.waving > .01))) {
            var wave = left ? this.gestures.waving : 0, phase = Math.max(stretch, wave)
            target.x += (shoulder.x + sign * (64 + 7 * Math.sin(this.time * 15) * wave) - target.x) * phase
            target.y += (shoulder.y + 22 + 9 * Math.cos(this.time * 15) * wave - target.y) * phase
        } else if (motion && drag) {
            target.x += swing * 24; target.y += 18
        }
        hand.solve(pose, shoulder, target, liftHand, pressure, engaged, dt, motion)
    }
    pose.sword = this.sword.step(dt, this.time, pose, motion && !this.privacy && !drag && this.sleep < 0.5)
    if (pose.sword.impactIndex >= 0) {
        this.keys[pose.sword.impactIndex].depth = 1
        this.keyboardBounce = Math.min(1, this.keyboardBounce + 0.35)
    }
    var keyPoses = []
    for (var j = 0; j < this.keys.length; ++j) {
        var key = this.keys[j], down = key.down
        key.depth = down ? 1 : Math.max(0, key.depth - dt * 5)
        key.glow = key.depth
        keyPoses.push({ depth: motion ? key.depth : (down ? 1 : 0), glow: motion ? key.glow : (down ? 1 : 0) })
    }
    this.mouseLeftGlow += ((this.mouseLeft ? 1 : 0) - this.mouseLeftGlow) * approach(9, dt)
    this.mouseRightGlow += ((this.mouseRight ? 1 : 0) - this.mouseRightGlow) * approach(9, dt)
    this.mouseMiddleGlow += ((this.mouseMiddle ? 1 : 0) - this.mouseMiddleGlow) * approach(9, dt)
    this.keyboardBounce = Math.max(0, this.keyboardBounce - dt * 15)
    this.wheel *= Math.exp(-8 * dt)
    pose.mouseLeft = motion ? this.mouseLeftGlow : (this.mouseLeft ? 1 : 0)
    pose.mouseRight = motion ? this.mouseRightGlow : (this.mouseRight ? 1 : 0)
    pose.mouseMiddle = motion ? this.mouseMiddleGlow : (this.mouseMiddle ? 1 : 0)
    pose.keyboardBounce = motion ? this.keyboardBounce * 1.1 : 0
    pose.wheel = this.wheel
    pose.keys = keyPoses
    pose.bubbles = this.privacy ? [] : motion ? this.bubbles.step(dt, this.time) : Feedback.held(this.downKeys)
    return pose
}
