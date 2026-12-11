.pragma library
.import "KeyboardLayout.js" as Board
.import "PetAnatomy.js" as Anatomy
.import "PetCharacters.js" as Characters
.import "PetRig.js" as Rig
.import "PetAttacks.js" as Attacks
.import "KeyBubbles.js" as Feedback
.import "DeskReach.js" as Desk
.import "PetExpression.js" as Face
.import "PetNormal.js" as Normal

// Motion adapted from KuroCat v5.1.8, MIT. Copyright (c) 2026 KuroCat Contributors.
// See ../third_party/kurocat/LICENSE and NOTICE.md.
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)) }
function approach(rate, dt) { return 1 - Math.exp(-rate * dt) }
function Spring(x, hz, damping) { this.x = x; this.v = 0; this.hz = hz; this.damping = damping }
Spring.prototype.step = function(target, dt) {
    if (!dt || (target === this.x && this.v === 0)) return this.x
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
    hop: 0.84, waving: 1.2, blink: 0.4, dance: 1.65,
    pamper: Normal.durations.pamper, signature: Normal.durations.signature,
    dizzy: Normal.durations.dizzy,
    'walk-left': Normal.durations['walk-left'], 'walk-right': Normal.durations['walk-right'] }
var blinkDuration = .36
var wingOpenTime = .20
var wingFoldTime = .36
var brushWorkTime = .43
var brushReturnTime = .48
var brushDockAt = .29 / brushWorkTime
function nextBlinkDelay() { return 2.0 + Math.random() * 1.8 }
var releasedKey = { depth: 0, glow: 0 }
var restingKeyboard = Board.keys.map(function() { return releasedKey })
function Simulation(art, displayMode) {
    this.art = art || Characters.byId.chunyang.art
    this.displayMode = displayMode === 'normal' ? 'normal' : 'keyboard'
    this.normal = new Normal.State(this.art)
    this.time = 0
    this.action = "idle"
    this.serial = 0
    this.actionTime = 0
    this.finished = false
    this.lastInput = -10
    this.lastMouse = -10
    this.brushProgress = 0
    this.brushRestAfter = -10
    this.rightReady = 0
    this.lastCursor = null
    this.cursorVelocity = 0
    this.privacy = false
    this.privacyBlend = 0
    this.energy = 0
    this.heat = 0
    this.travel = new Spring(0, 2.01, .71)
    this.deskLean = new Spring(0, 2.9, 1)
    this.handLean = new Spring(0, 2.9, 1)
    this.roll = new Spring(0, 2.14, .63)
    this.lastAttackBeat = -10
    this.automaticStroke = false
    this.lastKeyPoint = null
    this.lastOwner = ''
    this.lastMouseClick = -10
    this.mouseStrokeAt = -10
    this.automaticClick = false
    this.mouseOffsetX = 0
    this.mouseOffsetY = 0
    this.mouseAimX = 0
    this.mouseAimY = 0
    this.groovePhase = 0
    this.breathPhase = 0
    this.blinkAt = -10
    this.nextBlink = .85 + Math.random() * .55
    this.secondBlink = false
    this.idleGlanceX = 0
    this.idleGlanceY = 0
    this.nextGlance = .65 + Math.random() * .6
    this.glancePop = 0
    this.keyPulse = 0
    this.lookSide = 1
    this.eyeRest = 1
    this.expression = new Face.Expression()
    this.gestures = { pet: 0, pamper: 0, signature: 0, dizzy: 0, stretch: 0, yawn: 0, finish: 0, look: 0, listen: 0, ruffle: 0, waving: 0, blink: 0, wake: 0 }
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
    this.bubbles = new Feedback.Bubbles()
    this.lastBias = 0
    this.attack = Attacks.create(this.art.attack, this.art)
    this.keys = Board.keys.map(function() { return { down: false, depth: 0, side: '', order: 0 } })
    this.movingKeys = new Set()
    this.keyPoses = restingKeyboard
    this.pressedKeys = []
    this.left = new Desk.Hand('leftHand', -1, this.art.axes.leftHand)
    this.right = new Desk.Hand('rightHand', 1, this.art.axes.rightHand)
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

Simulation.prototype.setDisplayMode = function(mode) {
    var next = mode === 'normal' ? 'normal' : 'keyboard'
    if (next === this.displayMode) return
    this.displayMode = next
    this.clearInput()
    this.normal.reset()
}

Simulation.prototype.select = function(action, serial) {
    if (action === this.action && serial === this.serial) return
    this.action = action
    this.serial = serial
    this.actionTime = 0
    this.finished = false
    if (action === "land" || action === "dizzy") this.squash.v += 1.7
    if (action === "look") this.lookSide = -this.lookSide
    if (action === "blink") {
        this.blinkAt = -10
        this.secondBlink = false
        this.nextBlink = this.time + nextBlinkDelay()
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

Simulation.prototype.frameInterval = function() {
    if (this.displayMode === 'normal') {
        if (this.action === 'signature' || this.action === 'pamper' || this.action === 'dizzy'
            || this.action === 'walk-left' || this.action === 'walk-right' || this.action === 'hop'
            || this.action === 'practice') return 22
        if (this.sleep < .5 && (this.action === 'blink' || this.nextBlink - this.time <= .16
            || this.time - this.blinkAt < blinkDuration * 1.35)) return 22
        if (this.art.pixelEyes && (Math.abs(this.gaze.v) > .05 || Math.abs(this.gazeY.v) > .05 || this.glancePop > .02)) return 22
        if (this.action === 'drag' || (durations[this.action] && !this.finished)
            || this.normal.particles.length > 0 || this.time - this.normal.bubbleAt < this.normal.bubbleDuration) return 33
        if (this.action === 'sleep' && this.sleep > .95) return 100
        if (this.art.normalKit || this.action === 'sleep') return 44
        return 66
    }
    if (this.sleep < .5 && (this.action === 'blink' || this.nextBlink - this.time <= .16
        || this.time - this.blinkAt < blinkDuration * 1.35)) return 22
    if (this.art.pixelEyes && (Math.abs(this.gaze.v) > .05 || Math.abs(this.gazeY.v) > .05 || this.glancePop > .02)) return 22
    if (this.art.axes.brushGrip && ((this.brushProgress > 0 && this.brushProgress < 1)
        || (this.rightReady > 0 && this.rightReady < 1)
        || (this.brushProgress < 1 && (this.left.held || this.left.lastPoint || this.usingMouse()))
        || (this.rightReady < 1 && (this.right.held || this.right.lastPoint)))) return 22
    if ((this.art.handParts.leftHand || this.art.chubbyArm) && (this.time - this.lastInput < Desk.tapWindow
        || this.time - this.lastMouseClick < Desk.tapWindow || this.usingMouse())) return 22
    if (this.action === 'drag' || (durations[this.action] && !this.finished)
        || Attacks.busy(this.attack) || this.downKeys.length
        || this.bubbles.items.length || this.bubbles.buttons.length
        || this.time - this.lastInput < Desk.tapWindow || this.time - this.lastMouseClick < Desk.tapWindow
        || (this.art.axes.brushGrip && this.time - Math.max(this.left.strokeAt, this.right.strokeAt) < Desk.tapWindow)
        || this.mouseLeft || this.mouseRight || this.mouseMiddle) return 33
    if (this.action === 'sleep' && this.sleep > .95) return 100
    if (this.time - this.lastMouse < Desk.mouseWindow + .35 || this.action === 'sleep') return 44
    return 66
}

Simulation.prototype.owner = function(spec) {
    var side = Board.handSide(Board.center(spec))
    if (this.attack === null) return side === 'left' && this.usingMouse() ? 'right' : side
    if (side === 'left' && this.usingMouse()) return 'attack'
    for (var i = 0; i < this.keys.length; ++i) {
        var key = this.keys[i]
        if (i !== spec.index && key.down && key.side === side) return 'attack'
    }
    return side
}

Simulation.prototype.strokeTime = function(hand) {
    if (!this.art.axes.brushGrip) return this.time
    // Feedback is immediate. A brief tap stays queued until its own wing can land.
    var travel = hand === this.left ? (1 - this.brushProgress) * brushWorkTime
        : (1 - this.rightReady) * wingOpenTime
    return this.time + Math.max(0, travel - Desk.tapContact)
}

Simulation.prototype.hit = function(spec, count, owner, automatic) {
    var key = this.keys[spec.index]
    var side = owner || this.owner(spec), left = side === "left"
    var point = Board.center(spec)
    var hand = left ? this.left : this.right
    key.side = side
    key.depth = 1
    this.movingKeys.add(spec.index)
    this.lastInput = this.time
    this.expression.press(this.time, count)
    this.heat = Math.min(1.2, this.heat + Math.min(count, 4) * 0.18)
    if (side === "attack") this.attack.hit(spec, point, this.time, automatic)
    var lastBeat = side === "attack" ? this.lastAttackBeat : hand.hitAt
    if (automatic && this.time - lastBeat < Desk.repeatBeat) return
    if (side === "attack") this.lastAttackBeat = this.time
    this.automaticStroke = !!automatic
    this.keyboardBounce = Math.min(1, this.keyboardBounce + (automatic ? .14 : .45))
    if (side !== "attack") {
        hand.lastPoint = point
        hand.hitAt = this.time
        hand.strokeAt = this.strokeTime(hand)
        hand.automatic = !!automatic
        hand.squash = automatic ? .72 : 1
    }
    this.bubbles.press(spec, point.x, this.time, automatic)
    this.lastKeyPoint = point
    this.lastOwner = side
    this.lastBias = Desk.bias(point)
    if (!automatic) {
        this.groovePhase += .65
        this.head.v += (left ? -1 : 1) * .32
        this.squash.v += .45
        this.keyPulse = 1
    }
}

Simulation.prototype.clearInput = function() {
    this.bubbles.clear()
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
    this.mouseStrokeAt = -10
    this.lastKeyPoint = null
    this.lastBias = 0
    this.mouseAimX = this.mouseAimY = 0
    this.lastAttackBeat = -10
    this.automaticStroke = this.automaticClick = false
    this.expression.clear()
    this.heat = 0
    this.energy = 0
    this.left.held = null
    this.right.held = null
    this.left.hitAt = -10
    this.right.hitAt = -10
    this.left.strokeAt = this.right.strokeAt = -10
    this.left.automatic = this.right.automatic = false
    this.left.squash = this.right.squash = 0
    this.left.lastPoint = this.right.lastPoint = null
    if (this.attack !== null) this.attack.clear()
    this.movingKeys.clear()
    this.keyPoses = restingKeyboard
    this.pressedKeys = []
    for (var i = 0; i < this.keys.length; ++i) {
        this.keys[i].down = false
        this.keys[i].depth = 0
        this.keys[i].side = ''
        this.keys[i].order = 0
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
        if (this.attack !== null) this.attack.clear()
        this.bubbles.clear()
        this.expression.clear()
        this.lastKeyPoint = null
        this.lastMouseClick = this.lastMouse = this.lastInput = -10
        this.mouseStrokeAt = -10
        this.left.hitAt = this.right.hitAt = -10
        this.left.strokeAt = this.right.strokeAt = -10
        this.lastAttackBeat = -10
        this.left.automatic = this.right.automatic = false
        this.automaticStroke = this.automaticClick = false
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
    if (this.displayMode === 'normal') {
        var nRecords = frame.keys || []
        if (output && animate) {
            var outHits = 0
            for (var ni = 0; ni < nRecords.length; ++ni) outHits += (nRecords[ni].outputHits || 0)
            if (outHits > 0) {
                this.heat = Math.min(1.2, this.heat + Math.min(outHits, 4) * 0.16)
                this.keyPulse = 1
                this.normal.pulseOutput(this.time)
            }
        }
        return
    }
    if (frame.wheel && (physical || output) && animate) {
        this.wheel = 1; this.lastMouse = this.lastMouseClick = this.time
        this.mouseStrokeAt = this.strokeTime(this.left)
    }
    if (frame.pointerMoved && output && animate) this.lastMouse = this.time
    this.mouseLeft = false
    this.mouseRight = false
    this.mouseMiddle = false
    this.left.held = null
    this.right.held = null
    if (this.attack !== null) this.attack.held = null
    var records = frame.keys || []
    if (!records.length && !this.downKeys.length) return
    this.downKeys = []
    var previous = this.keys.map(function(key) { return key.down })
    var pending = []
    for (var i = 0; i < this.keys.length; ++i) this.keys[i].down = false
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
        var automatic = output && record.outputHits > 0 && !(physical && record.physicalHits > 0)
        if (record.mouse) {
            if (record.code === 1) this.mouseLeft = down
            if (record.code === 2) this.mouseRight = down
            if (record.code === 4) this.mouseMiddle = down
            if (animate && (down || hits > 0)) {
                this.lastMouse = this.time
                if (record.code === 1) this.mouseLeftGlow = 1
                if (record.code === 2) this.mouseRightGlow = 1
                if (record.code === 4) this.mouseMiddleGlow = 1
                if (hits > 0 && (!automatic || this.time - this.lastMouseClick >= Desk.repeatBeat)) {
                    this.automaticClick = automatic
                    if (!automatic) this.squash.v += .35
                    this.lastMouseClick = this.time
                    this.mouseStrokeAt = this.strokeTime(this.left)
                    this.left.squash = automatic ? .72 : 1
                    this.bubbles.mouse(record.code, Board.mouse.centerX + this.mouseOffsetX, Board.mouse.centerY + this.mouseOffsetY, this.time)
                }
            }
            continue
        }
        var spec = Board.byCode[record.code]
        if (!spec) continue
        var state = this.keys[spec.index]
        state.down = state.down || down
        if (down || hits > 0) pending.push({ spec: spec, hits: hits, automatic: automatic })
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
        if (animate && entry.hits > 0) this.hit(entry.spec, entry.hits, state.side, entry.automatic)
    }
    for (var k = 0; k < Board.keys.length; ++k) {
        if (this.keys[k].down) {
            this.downKeys.push(Board.keys[k])
            this.movingKeys.add(k)
        }
        else { this.keys[k].side = ''; this.keys[k].order = 0 }
    }
    var latest = { left: -1, right: -1, attack: -1 }
    for (var k = 0; k < this.downKeys.length; ++k) {
        var held = this.downKeys[k], state = this.keys[held.index], side = state.side
        if (state.order > latest[side]) {
            latest[side] = state.order
            var point = Board.center(held)
            this[side].held = point
        }
    }
}

Simulation.prototype.updateKeyPoses = function(dt, motion) {
    if (!this.movingKeys.size) return
    var poses = this.keyPoses
    for (var index of this.movingKeys) {
        var key = this.keys[index]
        key.depth = key.down ? 1 : motion ? Math.max(0, key.depth - dt * 5) : 0
        if (!key.depth) this.movingKeys.delete(index)
        if (poses[index].depth === key.depth) continue
        // Older poses are also used as stills by the artwork exporters.
        if (poses === this.keyPoses) poses = poses.slice()
        poses[index] = key.depth ? { index: index, depth: key.depth, glow: key.depth } : releasedKey
    }
    if (poses === this.keyPoses) return
    this.keyPoses = poses
    this.pressedKeys = []
    for (var index of this.movingKeys) this.pressedKeys.push(poses[index])
}

Simulation.prototype.step = function(dt, gazeX, gazeY, motion) {
    // Deep sleep frames are 100 ms apart. Keep their real duration while bounding a stall.
    dt = clamp(dt, 0, .125)
    this.time += dt
    this.actionTime += dt
    var duration = durations[this.action]
    var env = duration ? Math.sin(Math.PI * clamp(this.actionTime / duration, 0, 1)) : 0
    var art = this.art
    var normalMode = this.displayMode === 'normal'
    var compactHands = !normalMode && !!art.axes.brushGrip
    var anchoredHands = !normalMode && !!art.handParts.leftHand
    var chubbyHands = !!art.chubbyArm
    var shortHands = compactHands || anchoredHands
    for (var name in this.gestures)
        this.gestures[name] += ((this.action === name ? env : 0) - this.gestures[name]) * approach(12, dt)
    if (duration && this.actionTime >= duration) this.finished = true
    var holding = !normalMode && this.downKeys.length > 0
    var lastStroke = Math.max(this.left.strokeAt, this.right.strokeAt)
    var typing = !normalMode && !this.privacy && (holding || (motion && (this.time - this.lastInput < .55
        || (compactHands && this.time - lastStroke < Desk.tapWindow))))
    var drag = this.action === 'drag'
    var petting = (this.action === 'pet' || this.action === 'pamper') && this.lastInput <= this.time - this.actionTime
    var dizzy = this.action === 'dizzy'
    var atDesk = !normalMode && !this.privacy && !drag && this.action !== 'sleep' && !petting && !dizzy
    var canGaze = !this.privacy && !drag && this.action !== 'sleep' && !petting && !dizzy
    var mousing = atDesk && (motion ? this.usingMouse() : this.mouseLeft || this.mouseRight || this.mouseMiddle)
    var hands = [this.left, this.right]
    var keyPoints = normalMode ? [null, null] : [this.left.keyPoint(this.time, motion), this.right.keyPoint(this.time, motion)]
    var leftWorking = mousing || (atDesk && !!keyPoints[0])
    var rightWorking = atDesk && !!keyPoints[1]
    var dance = motion && Characters.byId[art.id].ambient.indexOf('dance') >= 0 && this.action === 'dance' && !this.privacy && !typing && !mousing
        ? env * Math.sin(2 * Math.PI * clamp(this.actionTime / duration, 0, 1)) : 0
    var kin = normalMode ? Normal.bodyKinematics(this.action, this.actionTime, this.time, duration, motion, art) : null
    this.heat *= Math.exp(-3.2 * dt)
    this.energy += ((typing ? Math.max(0.2, this.heat) : (normalMode && this.action === 'practice' ? Math.max(0.35, this.heat) : 0)) - this.energy) * approach(9, dt)
    var sleepTarget = this.action === "sleep" ? 1 : 0
    this.sleep = motion ? this.sleep + (sleepTarget - this.sleep) * approach(4, dt) : sleepTarget
    var look = this.lookSide * this.gestures.look
    var listen = this.gestures.listen * 0.2
    var pet = petting ? Math.max(this.gestures.pet, this.gestures.pamper) : 0
    var ruffle = Math.sin(this.time * 34) * this.gestures.ruffle
    var stretch = this.gestures.stretch
    var yawn = this.gestures.yawn
    var finish = this.gestures.finish
    var dock = null, placed = 0, leftReach = 1, rightReach = 1
    if (compactHands) {
        var leftBusy = leftWorking || this.privacy || drag || petting || this.action === 'sleep'
            || (motion && (stretch > .01 || this.gestures.ruffle > .01))
        if (leftBusy) this.brushRestAfter = this.time + .13
        var needsFreeWing = leftBusy || (motion && this.time < this.brushRestAfter)
        // A single reversible path keeps the brush in the same place at release and pickup.
        this.brushProgress = motion && !this.privacy
            ? clamp(this.brushProgress + (needsFreeWing ? dt/brushWorkTime : -dt/brushReturnTime), 0, 1)
            : leftBusy ? 1 : 0
        placed = Rig.smooth(0, brushDockAt, this.brushProgress)
        leftReach = Rig.smooth(brushDockAt, 1, this.brushProgress)
        dock = { x: art.brushDock[0], y: art.brushDock[1] - 11 * Math.sin(Math.PI * placed),
            weight: placed * (1 - leftReach) }
        this.rightReady = motion
            ? clamp(this.rightReady + (rightWorking ? dt/wingOpenTime : -dt/wingFoldTime), 0, 1)
            : rightWorking ? 1 : 0
        rightReach = Rig.smooth(0, 1, this.rightReady)
    }
    var waiting = this.action === "waiting" && !typing && !mousing
    var resting = this.action === "rest" && !typing && !mousing
    this.mouseAimX = mousing && motion ? clamp(gazeX, -1, 1) * 3.5 : 0
    this.mouseAimY = mousing && motion ? clamp(gazeY, -1, 1) * 2.5 : 0
    var mouseFollow = approach(14, dt)
    this.mouseOffsetX += (this.mouseAimX - this.mouseOffsetX) * mouseFollow
    this.mouseOffsetY += (this.mouseAimY - this.mouseOffsetY) * mouseFollow
    var mx = Board.mouse.centerX + (motion ? this.mouseOffsetX : 0)
    var my = Board.mouse.centerY + (motion ? this.mouseOffsetY : 0)
    var button = Board.mouseButton(mx, my, this.mouseLeft, this.mouseRight)
    var mouseContact = anchoredHands ? { x: button.x + 2, y: button.y - 4 } : button
    if (!holding && this.time - this.lastInput >= .95) this.lastKeyPoint = null
    var mouseClickedRecently = this.mouseLeft || this.mouseRight || this.mouseMiddle || this.time - this.lastMouseClick < .65
    var cursorHover = mousing && !mouseClickedRecently && (Math.abs(gazeX) > .02 || Math.abs(gazeY) > .02)
    var lookAt = this.lastKeyPoint && this.lastInput >= this.lastMouseClick ? this.lastKeyPoint
        : (mousing && !cursorHover) ? button : null
    if (typing || mousing || this.privacy || this.sleep >= .5 || this.action !== 'idle') {
        this.idleGlanceX = 0; this.idleGlanceY = 0
        this.nextGlance = this.time + 1.2 + Math.random() * 1.1
    } else if (motion && this.time >= this.nextGlance) {
        var r = Math.random()
        var prevX = this.idleGlanceX
        this.idleGlanceX = r < .24 ? 0 : (r < .62 ? -1 : 1) * (.62 + Math.random() * .35)
        this.idleGlanceY = this.idleGlanceX === 0 ? 0 : (Math.random() - .55) * .65
        if (Math.abs(this.idleGlanceX - prevX) > .25) this.glancePop = 1
        this.nextGlance = this.time + (this.idleGlanceX === 0 ? 1.1 + Math.random() * 1.1 : .9 + Math.random() * 1.1)
    }
    this.glancePop *= Math.exp(-8.5 * dt)
    this.keyPulse *= Math.exp(-14 * dt)
    var gx = gazeX + this.idleGlanceX, gy = gazeY + this.idleGlanceY
    var wanhuaGaze = normalMode && !this.privacy && art.normalKit && art.normalKit.id === 'wanhua-hanmo'
        && this.action === 'practice' && this.normal.wanhuaWrite && this.normal.wanhuaWrite.active && !this.normal.wanhuaWrite.admiring
    if (normalMode && kin.walkDir !== 0) {
        gx = kin.walkDir * .88
        gy = .10
    } else if (wanhuaGaze) {
        gx = clamp((this.normal.wanhuaWrite.x - 248) / 86, -0.92, 0.92)
        gy = 0.78
    } else if (lookAt) {
        var eye = art.axes.eyesOpen
        var local = Rig.rotate(lookAt.x - art.origin[0] - eye[0]*art.scale - this.travel.x,
            lookAt.y - art.origin[1] - eye[1]*art.scale, -this.roll.x)
        gx = local.x / 150
        gy = clamp((local.y - 45) / 145, -.25, .82)
    } else if (this.action === 'look') gx += look
    var gaze = motion ? this.gaze.step(canGaze ? clamp(gx, -1, 1) : 0, dt) : canGaze ? clamp(gx, -1, 1) : 0
    var gazeVertical = motion ? this.gazeY.step(canGaze ? clamp(gy, -1, 1) : 0, dt) : canGaze ? clamp(gy, -1, 1) : 0
    var hunch = this.hunch.step(typing ? 0.3 + this.energy * 0.5 : this.sleep * 0.4 + (resting ? 0.12 : 0), dt)
    var lean = this.spine.step(atDesk ? this.lastBias * this.energy * .13 : 0, dt)
    var deskX = 0, deskTilt = 0
    if (normalMode) {
        deskX = kin.shiftX
        deskTilt = kin.tilt
    } else if (mousing) {
        deskX = Desk.mouseShift
        if (shortHands || chubbyHands) {
            var leftAxis = art.axes.leftHand
            var shoulderX = art.origin[0] + leftAxis[0] * art.scale
            var targetShoulderX = chubbyHands ? mx + 48 : mx + 16
            if (anchoredHands) {
                var armLength = art.handParts.leftHand.span * art.scale
                targetShoulderX = mouseContact.x + armLength * .48
            }
            deskX = targetShoulderX - shoulderX
        }
        deskX += clamp(gazeX, -1, 1) * 2
        var mouseTravel = compactHands ? Rig.smooth(.16, .85, this.brushProgress) : 1
        deskX *= mouseTravel
        deskTilt = (chubbyHands ? -.055 : -.045) * mouseTravel
    } else if (atDesk && typing) {
        deskX = this.lastBias * (shortHands ? 12 : chubbyHands ? 18 : Desk.typingShift)
        deskTilt = this.lastBias * (shortHands ? .035 : chubbyHands ? .065 : .095)
        if (this.lastOwner === 'attack') {
            deskX = this.lastBias >= 0 ? -7 : 8
            deskTilt = this.lastBias >= 0 ? -.075 : .055
        }
        if (this.automaticStroke) { deskX *= .28; deskTilt *= .28 }
    }
    var bodyShift = motion ? (normalMode && (this.action === 'signature' || kin.walkDir !== 0) ? deskX : this.travel.step(deskX + dance * 16, dt)) : deskX
    var bodyTilt = motion ? (normalMode && (this.action === 'signature' || this.action === 'dizzy' || kin.walkDir !== 0) ? deskTilt : this.roll.step(deskTilt + dance * .11, dt)) : deskTilt
    // Bring the hands over the rear row with a slight bow.
    var deskDrop = 0
    if (atDesk && (typing || mousing)) deskDrop = anchoredHands ? 12 : chubbyHands ? 13 : shortHands ? 4 : 9
    var deskLean = normalMode ? 0 : (motion ? this.deskLean.step(deskDrop, dt) : (anchoredHands || chubbyHands) ? deskDrop : 0)
    this.groovePhase += dt * (4.8 + this.energy * 5.2)
    var groove = Math.sin(this.groovePhase) * this.energy
    var breathingTilt = art.pixelArt ? 0 : Math.sin(this.breathPhase * .5) * .014 * (1 - this.sleep) * (1 - this.energy)
    var tilt = this.head.step(gaze * .045 + look * .095 + listen + ruffle * .045 + groove * .032 + pet * .08 + breathingTilt
        + (waiting ? Math.sin(this.time * 1.1) * 0.05 : 0), dt)
    var squash = this.squash.step(this.sleep * 0.12 + pet * 0.035 - stretch * 0.1 + hunch * 0.015 + (normalMode ? kin.squash : 0), dt)
    var lift = this.scruff.step(drag ? 1 : 0, dt)
    var swing = this.swing.step(drag ? this.cursorVelocity : 0, dt)
    this.cursorVelocity *= Math.exp(-5 * dt)
    var ribbon = this.ribbon.step(tilt * 0.7 + lean * 0.07 + swing * 0.13 + groove * 0.025 - dance * .23, dt)
    var hopTarget = this.action === "hop" ? Math.max(0, Math.sin(Math.PI * clamp(this.actionTime / 0.65, 0, 1))) * 42 : 0
    var hop = Math.max(0, this.hop.step(hopTarget + Math.abs(dance)*11, dt))
    this.breathPhase += dt * (2.7 - this.sleep * 0.5 - (resting ? 0.5 : 0))
    var breath = art.pixelArt ? 0 : Math.sin(this.breathPhase) * (2.3 - this.sleep * .6)
    if (this.sleep >= .5 || resting || waiting || this.privacy) {
        this.secondBlink = false
        this.nextBlink = this.time + 1.4
    } else if (motion && this.time >= this.nextBlink) {
        this.blinkAt = this.time
        this.secondBlink = !this.secondBlink && Math.random() < .28
        this.nextBlink = this.time + (this.secondBlink ? .48 : nextBlinkDelay())
    }
    var blinkTime = (this.time - this.blinkAt) / blinkDuration
    var blink = Rig.smooth(0, .42, blinkTime) * (1 - Rig.smooth(.52, 1, blinkTime))
    var blinkRebound = motion && blinkTime > .82 && blinkTime < 1.32
        ? Math.sin(Math.PI * (blinkTime - .82) / .50) * .08 : 0
    if (this.action === "blink") {
        var blinkPhase = this.actionTime / durations.blink
        blink = Math.max(blink, Rig.smooth(0.04, 0.34, blinkPhase) * (1 - Rig.smooth(0.5, 0.92, blinkPhase)))
    }
    var blush = this.expression.step(this.time, dt, Math.max(pet, this.gestures.pamper * 1.4), this.privacy, motion)
    var wCycEye = (this.actionTime % 5.6) / 5.6
    var qixiuDancing = normalMode && !this.privacy && art.normalKit && (
        (art.normalKit.id === 'chunyang-xianling' && ((this.action === 'signature' && kin.dancePhase >= 0.54 && kin.dancePhase < 0.86) || (this.action === 'practice' && kin.dancePhase >= 0.68 && kin.dancePhase < 0.94)))
        || (art.normalKit.id === 'qixiu-chaidie' && (this.action === 'practice' || (this.action === 'signature' && kin.dancePhase >= 0.14 && kin.dancePhase < 0.86)))
        || (art.normalKit.id === 'wanhua-hanmo' && ((this.action === 'practice' && wCycEye >= 0.76 && wCycEye < 0.94) || (this.action === 'signature' && kin.dancePhase >= 0.18 && kin.dancePhase < 0.78)))
        || (art.normalKit.id === 'shaolin-chanzhang' && ((this.action === 'signature' && kin.dancePhase >= 0.56 && kin.dancePhase < 0.84) || (this.action === 'practice' && kin.dancePhase >= 0.72 && kin.dancePhase < 0.94)))
        || (art.normalKit.id === 'cangjian-shuangjian' && ((this.action === 'practice' && kin.dancePhase >= 0.36 && kin.dancePhase < 0.88) || (this.action === 'signature' && kin.dancePhase >= 0.22 && kin.dancePhase < 0.84)))
        || (art.normalKit.id === 'tiance-changqiang' && ((this.action === 'signature' && kin.dancePhase >= 0.62 && kin.dancePhase < 0.84) || (this.action === 'practice' && kin.dancePhase >= 0.76 && kin.dancePhase < 0.94)))
        || (art.normalKit.id === 'changge-guqin' && ((this.action === 'signature' && kin.dancePhase >= 0.18 && kin.dancePhase < 0.84) || (this.action === 'practice' && kin.dancePhase >= 0.36 && kin.dancePhase < 0.88)))
        || (art.normalKit.id === 'wudu-chongdi' && ((this.action === 'signature' && kin.dancePhase >= 0.56 && kin.dancePhase < 0.84) || (this.action === 'practice' && kin.dancePhase >= 0.70 && kin.dancePhase < 0.94)))
        || (art.normalKit.id === 'tangmen-qianjinu' && ((this.action === 'signature' && kin.dancePhase >= 0.64 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.48 && kin.dancePhase < 0.65) || (kin.dancePhase >= 0.80 && kin.dancePhase < 0.93)))))
        || (art.normalKit.id === 'mingjiao-wandao' && ((this.action === 'signature' && kin.dancePhase >= 0.54 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.46 && kin.dancePhase < 0.64) || (kin.dancePhase >= 0.78 && kin.dancePhase < 0.93)))))
        || (art.normalKit.id === 'gaibang-dagoubang' && ((this.action === 'signature' && kin.dancePhase >= 0.58 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.48 && kin.dancePhase < 0.64) || (kin.dancePhase >= 0.80 && kin.dancePhase < 0.93)))))
        || (art.normalKit.id === 'lingxuege-lianren' && ((this.action === 'signature' && kin.dancePhase >= 0.54 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.46 && kin.dancePhase < 0.64) || (kin.dancePhase >= 0.78 && kin.dancePhase < 0.93)))))
        || (art.normalKit.id === 'cangyun-dundao' && ((this.action === 'signature' && kin.dancePhase >= 0.58 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.48 && kin.dancePhase < 0.66) || (kin.dancePhase >= 0.82 && kin.dancePhase < 0.94)))))
        || (art.normalKit.id === 'badao-shuangdao' && ((this.action === 'signature' && kin.dancePhase >= 0.46 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.44 && kin.dancePhase < 0.66) || (kin.dancePhase >= 0.80 && kin.dancePhase < 0.94)))))
        || (art.normalKit.id === 'penglai-yusan' && ((this.action === 'signature' && kin.dancePhase >= 0.22 && kin.dancePhase < 0.82) || (this.action === 'practice' && kin.dancePhase >= 0.36 && kin.dancePhase < 0.88)))
        || (art.normalKit.id === 'yantianzong-hundeng' && ((this.action === 'signature' && kin.dancePhase >= 0.28 && kin.dancePhase < 0.82) || (this.action === 'practice' && kin.dancePhase >= 0.42 && kin.dancePhase < 0.90)))
        || (art.normalKit.id === 'yaozong-yaoxia' && ((this.action === 'signature' && kin.dancePhase >= 0.24 && kin.dancePhase < 0.84) || (this.action === 'practice' && kin.dancePhase >= 0.38 && kin.dancePhase < 0.92)))
        || (art.normalKit.id === 'daozong-hengdao' && ((this.action === 'signature' && kin.dancePhase >= 0.36 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.46 && kin.dancePhase < 0.66) || (kin.dancePhase >= 0.78 && kin.dancePhase < 0.94)))))
        || (art.normalKit.id === 'wanling-changgong' && ((this.action === 'signature' && kin.dancePhase >= 0.36 && kin.dancePhase < 0.84) || (this.action === 'practice' && ((kin.dancePhase >= 0.48 && kin.dancePhase < 0.66) || (kin.dancePhase >= 0.80 && kin.dancePhase < 0.94)))))
        || (art.normalKit.id === 'duanshi-zheshan' && ((this.action === 'signature' && kin.dancePhase >= 0.24 && kin.dancePhase < 0.84) || (this.action === 'practice' && kin.dancePhase >= 0.38 && kin.dancePhase < 0.92)))
        || (art.normalKit.id === 'wuxianglou-kuilei' && ((this.action === 'signature' && kin.dancePhase >= 0.24 && kin.dancePhase < 0.84) || (this.action === 'practice' && kin.dancePhase >= 0.38 && kin.dancePhase < 0.92)))
    )
    var workingEyes = resting || waiting || dizzy ? 0 : typing && this.expression.tier === 2 ? .86 : 1
    var eyeTarget = (1 - this.sleep) * (1 - pet * .97) * (1 - yawn * .68) * workingEyes
    this.eyeRest = motion ? this.eyeRest + (eyeTarget - this.eyeRest) * approach(14, dt) : eyeTarget
    var eyeOpen = this.privacy ? 0 : clamp(this.eyeRest * (motion ? 1 - blink : 1), 0, 1)
    var eyeX = gaze * 3.4 * eyeOpen, eyeY = gazeVertical * 1.6 * eyeOpen
    var baseOrigin = normalMode ? art.normalOrigin : art.origin
    var normalLift = normalMode && motion ? kin.liftY : 0
    var sigPop = normalMode && this.action === 'signature' && kin.sigRide > 0.25 ? 0.07 : 0
    var pose = {
        art: art, displayMode: this.displayMode,
        originX: baseOrigin[0] + bodyShift,
        originY: baseOrigin[1] + deskLean - (motion ? lift * 24 + hop + normalLift : 0),
        spine: motion ? [lean * 58 + groove * 8 + ruffle * 2.3,
            hunch * 13 + this.sleep * 16.5 - yawn * 6.5 + finish * 8 - this.gestures.wake * 4,
            stretch, lift] : [0, 0, 0, 0],
        body: motion ? [breath, squash, swing, this.sleep * 0.045 + this.energy * 0.018 - lift * 0.05] : [0, 0, 0, 0],
        head: motion ? [tilt + ruffle * .045, gaze * 1.3, gazeVertical, bodyTilt] : [0, 0, 0, bodyTilt],
        parts: {
            eyesOpen: [eyeOpen, eyeX, eyeY],
            ribbon: [motion ? ribbon : 0, motion ? this.energy * 1.8 + Math.abs(swing) * 3 : 0, this.time * 6, bodyTilt],
            tassel: [motion ? -ribbon * .9 - tilt * .22 : 0, motion ? this.energy * .6 : 0, this.time * 7 - .7, bodyTilt] },
        hands: {}, yawn: motion ? yawn : 0, eyeOpen: eyeOpen, lidPath: Face.aperture(art, eyeOpen),
        pixelEyes: art.pixelEyes ? Face.pixelEyePose(art, eyeOpen, blink, Math.max(pet, qixiuDancing ? .72 : 0), this.sleep,
            resting || waiting || dizzy, yawn, gaze, gazeVertical, motion, this.privacy,
            { pop: blinkRebound + this.glancePop * .07 - this.keyPulse * .04 + sigPop }) : null,
        privacy: this.privacy,
        flipX: normalMode && motion && kin.flipX !== undefined ? kin.flipX : 1,
        sleepTime: this.action === 'sleep' ? this.actionTime : 0,
        mouseX: mx, mouseY: my, blush: Math.max(blush, this.gestures.pamper * .85, qixiuDancing ? .55 : 0)
    }
    pose.plate = Rig.bodyPlate(pose)
    // Let the body lean slightly while the brush-holding character reaches the desk.
    var handDrop = 0
    if (compactHands && atDesk) {
        for (var i = 0; i < hands.length; ++i) {
            var arm = hands[i]
            var keyPoint = keyPoints[i]
            var shoulder = Rig.scene(pose, arm.axis[0], arm.axis[1]), contact = null
            if (arm === this.left && mousing)
                contact = { x: clamp(button.x, shoulder.x - 20, shoulder.x + 10), y: button.y }
            else if (keyPoint) {
                contact = Desk.typingPoint(keyPoint, shoulder, arm.side)
                contact.y += 2
            }
            if (!contact) continue
            var radius = art.reach * art.scale
            var distanceX = contact.x - shoulder.x
            var reach = i === 0 ? leftReach : rightReach
            if (Math.abs(distanceX) < radius)
                handDrop = Math.max(handDrop, (contact.y-shoulder.y-Math.sqrt(radius*radius-distanceX*distanceX)) * reach)
        }
    }
    handDrop = Math.min(handDrop, 8)
    pose.originY += motion ? this.handLean.step(handDrop, dt) : handDrop
    // Leave room for the two crown tips when stretching or being lifted.
    var crown = art.crownBounds
    var sceneTop = normalMode ? Anatomy.normalScene.top : Anatomy.scene.top
    var crownTop = Math.min(Rig.scene(pose, crown[0], crown[1]).y,
        Rig.scene(pose, crown[0] + crown[2], crown[1]).y)
    pose.originY += Math.max(0, sceneTop + 2 - crownTop)
    pose.cloth = {}
    for (var cloth of ['ribbon', 'tassel']) {
        if (art.rects[cloth]) pose.cloth[cloth] = Rig.clothMatrix(pose, cloth)
    }
    pose.cheeks = blush > .08 ? art.cheeks.map(function(p) { return Rig.point(pose, p[0], p[1]) }) : []
    this.privacyBlend = motion
        ? this.privacyBlend + ((this.privacy ? 1 : 0) - this.privacyBlend) * approach(16, dt)
        : (this.privacy ? 1 : 0)
    for (var i = 0; i < hands.length; ++i) {
        var left = i === 0, hand = hands[i], axis = hand.axis, sign = hand.side
        var flipDir = pose.flipX < 0 ? -1 : 1
        var vLeft = flipDir < 0 ? !left : left
        var vSign = vLeft ? -1 : 1
        var painted = art.handParts[hand.part]
        var reach = left ? 1 : rightReach
        var wave = (compactHands ? !left : left) ? this.gestures.waving : 0
        var anchorX = axis[0], anchorY = axis[1]
        if (chubbyHands && art.privacyShoulders && this.privacyBlend > .001) {
            var ps = art.privacyShoulders[i]
            anchorX += (ps[0] - anchorX) * this.privacyBlend
            anchorY += (ps[1] - anchorY) * this.privacyBlend
        }
        var shoulder = Rig.scene(pose, anchorX, anchorY), rest = Rig.scene(pose, axis[2], axis[3])
        if (normalMode && chubbyHands) {
            // Natural relaxed standing posture along the flanks in normal desktop pet mode.
            rest.x -= vSign * 4 * art.scale
            rest.y += 5 * art.scale
        }
        if (compactHands) {
            var ready = left ? (leftWorking ? leftReach : 0) : rightReach
            rest.y += (Board.rearY(rest.x, this.keyboardBounce * 1.1) - 2 - rest.y) * ready
        }
        var target = { x: rest.x, y: rest.y }, liftHand = 0, pressure = 0, engaged = false
        var age = this.time - hand.strokeAt
        var keyPoint = keyPoints[i]
        var maxReach = (chubbyHands && normalMode && (this.action === 'signature' || this.action === 'practice')) ? 44 : art.reach
        if (this.privacy) {
            var eyeCenter = art.eyeCenters[i]
            target = Rig.scene(pose, eyeCenter[0], eyeCenter[1])
            if (chubbyHands && motion) target.y += sign * Math.sin(this.time * 8) * 2
            if (chubbyHands) maxReach = Math.max(maxReach || 0, 46 * art.unit)
            engaged = true
        } else if (motion && normalMode && this.action === 'pamper') {
            var pam = this.gestures.pamper
            target.x += (shoulder.x + sign * 60 - target.x) * pam
            target.y += (shoulder.y - 6 + Math.sin(this.time * 21 + sign * 1.4) * 14 - target.y) * pam
            engaged = true
        } else if (motion && normalMode && this.action === 'signature') {
            if (art.normalKit && art.normalKit.id === 'chunyang-xianling') {
                // Pure Yang '万剑归宗': right arm draws & waves figure-8 blade -> spin orbit conduct -> both arms summon sky sword-rain!
                var cyp = clamp(this.actionTime / 2.6, 0, 1)
                var cyEnv = Rig.smooth(0.06, 0.16, cyp) * (1 - Rig.smooth(0.86, 0.98, cyp))
                if (cyp < 0.38) {
                    var swU = (cyp / 0.38) * Math.PI * 2
                    target.x += (shoulder.x + vSign * (vLeft ? 38 : (42 + Math.cos(swU) * 14)) - target.x) * cyEnv
                    target.y += (shoulder.y + (vLeft ? -6 : (-10 + Math.sin(swU * 2) * 14)) - target.y) * cyEnv
                } else if (cyp < 0.56) {
                    target.x += (shoulder.x + vSign * 54 - target.x) * cyEnv
                    target.y += (shoulder.y - 12 + Math.sin(this.time * 12 + vSign) * 10 - target.y) * cyEnv
                } else {
                    target.x += (shoulder.x + vSign * 56 - target.x) * cyEnv
                    target.y += (shoulder.y - 24 + Math.sin(this.time * 14 + vSign) * 6 - target.y) * cyEnv
                }
                engaged = cyEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'qixiu-chaidie') {
                // Qixiu '剑器浑脱·蝶光绽放': wide linked silk-sword sweeps -> high-speed spin wings -> jubilant apex cheer!
                var qp = kin.dancePhase
                var qEnv = Rig.smooth(0.08, 0.18, qp) * (1 - Rig.smooth(0.82, 0.94, qp))
                if (qp < 0.15) {
                    target.x += (shoulder.x + vSign * 46 - target.x) * qEnv
                    target.y += (shoulder.y - 4 - target.y) * qEnv
                } else if (qp < 0.52) {
                    var qCirc = ((qp - 0.15) / 0.37) * Math.PI * 2 + (vLeft ? Math.PI : 0)
                    target.x += (shoulder.x + vSign * (48 + Math.cos(qCirc) * 12) - target.x) * qEnv
                    target.y += (shoulder.y - 10 + Math.sin(qCirc) * 16 - target.y) * qEnv
                } else {
                    target.x += (shoulder.x + vSign * 54 - target.x) * qEnv
                    target.y += (shoulder.y - 20 + Math.sin(this.time * 16 + (vLeft ? 0 : Math.PI)) * 12 - target.y) * qEnv
                }
                engaged = qEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'wanhua-hanmo') {
                // Wanhua '墨韵生花': expressive conducting arcs matching the 360° ink circle & 3-beat blossom dabs!
                var wp = kin.dancePhase
                var wEnv = Rig.smooth(0.10, 0.20, wp) * (1 - Rig.smooth(0.78, 0.94, wp))
                if (wp >= 0.14 && wp < 0.54) {
                    var cPh = ((wp - 0.14) / 0.40) * Math.PI * 2 + (left ? Math.PI : 0)
                    target.x += (shoulder.x + sign * (42 + Math.cos(cPh) * 14) - target.x) * wEnv
                    target.y += (shoulder.y - 10 + Math.sin(cPh) * 18 - target.y) * wEnv
                } else {
                    target.x += (shoulder.x + sign * 50 - target.x) * wEnv
                    target.y += (shoulder.y - 16 + Math.sin(this.time * 16 + (left ? 0 : Math.PI)) * 14 - target.y) * wEnv
                }
                engaged = wEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'shaolin-chanzhang') {
                // Shaolin '金钟佛光': spinning overhead dharma wings -> bold double-hand slam anchor + Zen salute!
                var sp = kin.dancePhase
                var sEnv = Rig.smooth(0.08, 0.18, sp) * (1 - Rig.smooth(0.82, 0.94, sp))
                if (sp < 0.52) {
                    target.x += (shoulder.x + vSign * 46 - target.x) * sEnv
                    target.y += (shoulder.y - 12 + Math.sin(this.time * 8 + vSign) * 8 - target.y) * sEnv
                } else if (vLeft) {
                    target.x += (shoulder.x - 42 - target.x) * sEnv
                    target.y += (shoulder.y + 10 - target.y) * sEnv
                } else {
                    target.x += (shoulder.x + 34 - target.x) * sEnv
                    target.y += (shoulder.y - 18 - target.y) * sEnv
                }
                engaged = sEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'cangjian-shuangjian') {
                // Cangjian '鹤归孤山': left light-sword guard sweep + right heavy greatsword leap raise -> fiery heavy ground slam!
                var cp = kin.dancePhase
                var cEnv = Rig.smooth(0.08, 0.18, cp) * (1 - Rig.smooth(0.84, 0.94, cp))
                if (cp < 0.22) {
                    target.x += (shoulder.x + vSign * 44 - target.x) * cEnv
                    target.y += (shoulder.y + (vLeft ? 6 : -10) - target.y) * cEnv
                } else if (cp < 0.48) {
                    target.x += (shoulder.x + vSign * 48 - target.x) * cEnv
                    target.y += (shoulder.y + (vLeft ? -6 : -24) - target.y) * cEnv
                } else if (!vLeft) {
                    target.x += (shoulder.x + 42 - target.x) * cEnv
                    target.y += (shoulder.y + 12 - target.y) * cEnv
                } else {
                    target.x += (shoulder.x - 46 - target.x) * cEnv
                    target.y += (shoulder.y - 10 - target.y) * cEnv
                }
                engaged = cEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'tiance-changqiang') {
                // Tiance '龙牙破阵': dynamic left/right lance lunges -> spin transition -> heroic planted spear grip + salute!
                var tp = kin.dancePhase
                var tEnv = Rig.smooth(0.08, 0.18, tp) * (1 - Rig.smooth(0.84, 0.94, tp))
                if (tp < 0.31) {
                    target.x += (shoulder.x + (vLeft ? -52 : 36) - target.x) * tEnv
                    target.y += (shoulder.y + (vLeft ? -6 : 8) - target.y) * tEnv
                } else if (tp < 0.52) {
                    target.x += (shoulder.x + (vLeft ? -36 : 52) - target.x) * tEnv
                    target.y += (shoulder.y + (vLeft ? 6 : -14) - target.y) * tEnv
                } else {
                    target.x += (shoulder.x + (vLeft ? -40 : 38) - target.x) * tEnv
                    target.y += (shoulder.y + (vLeft ? 6 : -14) - target.y) * tEnv
                }
                engaged = tEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'changge-guqin') {
                // Changge '高山流水': draw guqin cleanly then cradle & pluck expressively across chest strings + crescendo raise!
                var gp = kin.dancePhase
                var gEnv = Rig.smooth(0.08, 0.18, gp) * (1 - Rig.smooth(0.84, 0.94, gp))
                if (gp >= 0.56) {
                    target.x += (shoulder.x + vSign * 44 - target.x) * gEnv
                    target.y += (shoulder.y - 14 + Math.sin(this.time * 10 + vSign) * 8 - target.y) * gEnv
                } else if (vLeft) {
                    target.x += (shoulder.x + 20 + Math.sin(this.time * 4.5) * 4 - target.x) * gEnv
                    target.y += (shoulder.y + 18 + Math.cos(this.time * 4.5) * 4 - target.y) * gEnv
                } else {
                    target.x += (shoulder.x - 20 - target.x) * gEnv
                    target.y += (shoulder.y + 10 + Math.sin(this.time * 10.5) * 9 - target.y) * gEnv
                }
                engaged = gEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'wudu-chongdi') {
                // Wudu '千蝶吐瑞': left flipper holds flute near beak, right flipper conducts wide spirit wings + bloom lift!
                var wp = kin.dancePhase
                var wEnv = Rig.smooth(0.08, 0.18, wp) * (1 - Rig.smooth(0.84, 0.94, wp))
                if (vLeft) {
                    target.x += (shoulder.x - 18 - target.x) * wEnv
                    target.y += (shoulder.y - 10 + Math.sin(this.time * 5) * 4 - target.y) * wEnv
                } else {
                    target.x += (shoulder.x + 48 + Math.cos(this.time * 5) * 8 - target.x) * wEnv
                    target.y += (shoulder.y - 12 + Math.sin(this.time * 7) * 10 - target.y) * wEnv
                }
                engaged = wEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'tangmen-qianjinu') {
                // Tangmen '暴雨梨花针': level crossbow aiming arms with alternating left/right recoil -> elevated fan aim!
                var mp = kin.dancePhase
                var mEnv = Rig.smooth(0.08, 0.18, mp) * (1 - Rig.smooth(0.84, 0.94, mp))
                if (mp < 0.32) {
                    target.x += (shoulder.x + (vLeft ? -48 : 34) - target.x) * mEnv
                    target.y += (shoulder.y + (vLeft ? -6 : 6) - target.y) * mEnv
                } else {
                    target.x += (shoulder.x + (vLeft ? -36 : 48) - target.x) * mEnv
                    target.y += (shoulder.y + (vLeft ? 6 : -14) - target.y) * mEnv
                }
                engaged = mEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'mingjiao-wandao') {
                // Mingjiao '净世破魔击': unsheathe -> alternating Sun-Right/Moon-Left slash swing -> overhead cross -> wide X-slash!
                var mjp = kin.dancePhase
                var mjEnv = Rig.smooth(0.08, 0.18, mjp) * (1 - Rig.smooth(0.84, 0.94, mjp))
                if (mjp < 0.33) {
                    var u1 = Rig.smooth(0.20, 0.33, mjp)
                    target.x += (shoulder.x + (vLeft ? -38 : 48) - target.x) * mjEnv
                    target.y += (shoulder.y + (vLeft ? 8 : (-18 + 30 * u1)) - target.y) * mjEnv
                } else if (mjp < 0.46) {
                    var u2 = Rig.smooth(0.33, 0.46, mjp)
                    target.x += (shoulder.x + (vLeft ? -48 : 38) - target.x) * mjEnv
                    target.y += (shoulder.y + (vLeft ? (-18 + 30 * u2) : 8) - target.y) * mjEnv
                } else if (mjp < 0.60) {
                    target.x += (shoulder.x + vSign * 40 - target.x) * mjEnv
                    target.y += (shoulder.y - 20 - target.y) * mjEnv
                } else {
                    target.x += (shoulder.x + vSign * 54 - target.x) * mjEnv
                    target.y += (shoulder.y + 8 - target.y) * mjEnv
                }
                engaged = mjEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'gaibang-dagoubang') {
                // Gaibang '亢龙有悔': unsheathe -> alternating sweeps -> overhead whirl -> forward dragon thrust!
                var gbp = kin.dancePhase
                var gbEnv = Rig.smooth(0.08, 0.18, gbp) * (1 - Rig.smooth(0.84, 0.94, gbp))
                if (gbp < 0.31) {
                    var gu1 = Rig.smooth(0.18, 0.31, gbp)
                    target.x += (shoulder.x + (left ? -36 : 46) - target.x) * gbEnv
                    target.y += (shoulder.y + (left ? 8 : (12 - 28 * gu1)) - target.y) * gbEnv
                } else if (gbp < 0.44) {
                    var gu2 = Rig.smooth(0.31, 0.44, gbp)
                    target.x += (shoulder.x + (left ? -46 : 36) - target.x) * gbEnv
                    target.y += (shoulder.y + (left ? (-14 + 26 * gu2) : 6) - target.y) * gbEnv
                } else if (gbp < 0.58) {
                    target.x += (shoulder.x + sign * 42 - target.x) * gbEnv
                    target.y += (shoulder.y - 18 - target.y) * gbEnv
                } else {
                    target.x += (shoulder.x + (left ? -40 : 50) - target.x) * gbEnv
                    target.y += (shoulder.y + (left ? 6 : 2) - target.y) * gbEnv
                }
                engaged = gbEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'lingxuege-lianren') {
                // Lingxuege '乱天狼': unsheathe -> alternating chain-whip flings -> overhead cross -> crimson X-slash!
                var lxp = kin.dancePhase
                var lxEnv = Rig.smooth(0.08, 0.18, lxp) * (1 - Rig.smooth(0.84, 0.94, lxp))
                if (lxp < 0.32) {
                    target.x += (shoulder.x + (vLeft ? -36 : 54) - target.x) * lxEnv
                    target.y += (shoulder.y + (vLeft ? 8 : -8) - target.y) * lxEnv
                } else if (lxp < 0.46) {
                    target.x += (shoulder.x + (vLeft ? -54 : 36) - target.x) * lxEnv
                    target.y += (shoulder.y + (vLeft ? -8 : 8) - target.y) * lxEnv
                } else if (lxp < 0.60) {
                    target.x += (shoulder.x + vSign * 42 - target.x) * lxEnv
                    target.y += (shoulder.y - 20 - target.y) * lxEnv
                } else {
                    target.x += (shoulder.x + vSign * 56 - target.x) * lxEnv
                    target.y += (shoulder.y + 8 - target.y) * lxEnv
                }
                engaged = lxEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'cangyun-dundao') {
                var cyp = kin.dancePhase
                var cyEnv = Rig.smooth(0.08, 0.18, cyp) * (1 - Rig.smooth(0.84, 0.94, cyp))
                if (cyp < 0.48) {
                    target.x += (shoulder.x + (left ? -46 : 42) - target.x) * cyEnv
                    target.y += (shoulder.y + (left ? 4 : -8) - target.y) * cyEnv
                } else if (cyp < 0.66) {
                    target.x += (shoulder.x + sign * 42 - target.x) * cyEnv
                    target.y += (shoulder.y - 18 - target.y) * cyEnv
                } else {
                    target.x += (shoulder.x + (left ? -44 : 56) - target.x) * cyEnv
                    target.y += (shoulder.y + (left ? 6 : 12) - target.y) * cyEnv
                }
                engaged = cyEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'badao-shuangdao') {
                var bdp = kin.dancePhase
                var bdEnv = Rig.smooth(0.08, 0.18, bdp) * (1 - Rig.smooth(0.84, 0.94, bdp))
                if (bdp < 0.40) {
                    target.x += (shoulder.x + sign * 48 - target.x) * bdEnv
                    target.y += (shoulder.y + (left ? 8 : -10) - target.y) * bdEnv
                } else {
                    target.x += (shoulder.x + sign * 52 - target.x) * bdEnv
                    target.y += (shoulder.y - 6 + Math.sin(this.time * 16 + sign) * 10 - target.y) * bdEnv
                }
                engaged = bdEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'penglai-yusan') {
                var plp = kin.dancePhase
                var plEnv = Rig.smooth(0.08, 0.18, plp) * (1 - Rig.smooth(0.82, 0.94, plp))
                target.x += (shoulder.x + (left ? -24 : 38) - target.x) * plEnv
                target.y += (shoulder.y + (left ? -18 : 6 + Math.sin(this.time * 8) * 6) - target.y) * plEnv
                engaged = plEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'yantianzong-hundeng') {
                var ytp = kin.dancePhase
                var ytEnv = Rig.smooth(0.08, 0.18, ytp) * (1 - Rig.smooth(0.82, 0.94, ytp))
                target.x += (shoulder.x + sign * 44 - target.x) * ytEnv
                target.y += (shoulder.y - 12 + Math.cos(this.time * 10 + sign) * 8 - target.y) * ytEnv
                engaged = ytEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'yaozong-yaoxia') {
                var yzp = kin.dancePhase
                var yzEnv = Rig.smooth(0.08, 0.18, yzp) * (1 - Rig.smooth(0.82, 0.94, yzp))
                target.x += (shoulder.x + sign * 42 - target.x) * yzEnv
                target.y += (shoulder.y + (left ? -6 : -14 + Math.sin(this.time * 11) * 6) - target.y) * yzEnv
                engaged = yzEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'daozong-hengdao') {
                var dzp = kin.dancePhase
                var dzEnv = Rig.smooth(0.08, 0.18, dzp) * (1 - Rig.smooth(0.84, 0.94, dzp))
                if (dzp < 0.24) {
                    target.x += (shoulder.x + (left ? -40 : 28) - target.x) * dzEnv
                    target.y += (shoulder.y + 8 - target.y) * dzEnv
                } else {
                    target.x += (shoulder.x + (left ? -36 : 56) - target.x) * dzEnv
                    target.y += (shoulder.y + (left ? 8 : -6) - target.y) * dzEnv
                }
                engaged = dzEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'wanling-changgong') {
                var wlp = kin.dancePhase
                var wlEnv = Rig.smooth(0.08, 0.18, wlp) * (1 - Rig.smooth(0.84, 0.94, wlp))
                target.x += (shoulder.x + (left ? -22 : 54) - target.x) * wlEnv
                target.y += (shoulder.y + (left ? -4 : -6 + Math.sin(this.time * 14) * 5) - target.y) * wlEnv
                engaged = wlEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'duanshi-zheshan') {
                var dsp = kin.dancePhase
                var dsEnv = Rig.smooth(0.08, 0.18, dsp) * (1 - Rig.smooth(0.82, 0.94, dsp))
                target.x += (shoulder.x + sign * 44 - target.x) * dsEnv
                target.y += (shoulder.y - 8 + Math.sin(this.time * 12 + (left ? 0 : Math.PI)) * 10 - target.y) * dsEnv
                engaged = dsEnv > 0.08
            } else if (art.normalKit && art.normalKit.id === 'wuxianglou-kuilei') {
                var wxp = kin.dancePhase
                var wxEnv = Rig.smooth(0.08, 0.18, wxp) * (1 - Rig.smooth(0.84, 0.94, wxp))
                target.x += (shoulder.x + (left ? -40 : 52) - target.x) * wxEnv
                target.y += (shoulder.y - 10 + Math.sin(this.time * 14 + (left ? 0 : Math.PI)) * 8 - target.y) * wxEnv
                engaged = wxEnv > 0.08
            } else {
                var sg = this.gestures.signature
                target.x += (shoulder.x + sign * 58 - target.x) * sg
                target.y += (shoulder.y - 16 + Math.sin(this.time * 16 + sign) * 12 - target.y) * sg
                engaged = true
            }
        } else if (motion && normalMode && this.action === 'practice') {
            if (art.normalKit && art.normalKit.id === 'chunyang-xianling') {
                // Pure Yang '坐忘剑舞': Act 1 right-hand figure-8 sword-flower -> Act 2 spin orbit wings -> Act 3 sky gather & impact!
                var cyCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (cyCyc < 0.34) {
                    var cfA = (cyCyc / 0.34) * Math.PI * 2
                    target.x = shoulder.x + vSign * (vLeft ? 40 : (46 + Math.cos(cfA) * 12))
                    target.y = shoulder.y + (vLeft ? -4 : (-8 + Math.sin(cfA * 2) * 14)) - this.keyPulse * 4
                } else if (cyCyc < 0.68) {
                    var cOrb = ((cyCyc - 0.34) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (50 + Math.sin(cOrb) * 8)
                    target.y = shoulder.y - 10 + Math.cos(cOrb + (vLeft ? 0 : Math.PI)) * 12
                } else {
                    target.x = shoulder.x + vSign * 54
                    target.y = shoulder.y + (cyCyc < 0.79 ? -22 : -14) - this.keyPulse * 4
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'qixiu-chaidie') {
                // Qixiu '云裳蝶舞': Act 1 wide linked sleeve-sway -> Act 2 spinning twin-sword lotus halo -> Act 3 sky butterfly bloom!
                var qCyc = kin.dancePhase || ((this.actionTime % 6.0) / 6.0)
                if (qCyc < 0.36) {
                    var qb1 = (qCyc / 0.36) * Math.PI * 2
                    target.x = shoulder.x + vSign * (44 + Math.sin(qb1 * 2 + (vLeft ? 0 : Math.PI)) * 12)
                    target.y = shoulder.y - 6 - Math.sin(qb1) * 16 - this.keyPulse * 4
                } else if (qCyc < 0.72) {
                    var qPhi = ((qCyc - 0.36) / 0.36) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(qPhi) * 10)
                    target.y = shoulder.y - 10 + Math.cos(qPhi + (vLeft ? 0 : Math.PI)) * 14 - this.keyPulse * 4
                } else {
                    var qCheer = Math.sin(this.time * 15 + (vLeft ? 0 : Math.PI)) * 10
                    target.x = shoulder.x + vSign * 52
                    target.y = shoulder.y - 18 + qCheer
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'wanhua-hanmo') {
                // Wanhua '挥毫泼墨': left hand steadies scroll edge; right hand guides brush handle, cheering on seal stamp!
                var wCyc = (this.actionTime % 5.6) / 5.6
                var ww = this.normal.wanhuaWrite
                if (wCyc >= 0.76 && wCyc < 0.94) {
                    var admTap = Math.sin(((wCyc - 0.76) / 0.18) * Math.PI * 4)
                    target.x = shoulder.x + sign * 42
                    target.y = shoulder.y - 12 + admTap * 10
                } else if (left) {
                    target.x = shoulder.x - 10 + Math.sin(this.time * 2.2) * 3
                    target.y = shoulder.y + 38 + Math.cos(this.time * 2.2) * 2
                } else if (ww && ww.active) {
                    target.x = clamp(ww.handleX, shoulder.x + 8, shoulder.x + 54)
                    target.y = clamp(ww.handleY, shoulder.y - 14, shoulder.y + 46)
                } else {
                    target.x = shoulder.x + 34
                    target.y = shoulder.y + 18
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'shaolin-chanzhang') {
                // Shaolin '罗汉棍阵·金刚伏魔': Act 1 alternating staff strikes -> Act 2 whirlwind spin wings -> Act 3 leap slam & Zen salute!
                var sCyc = kin.dancePhase || ((this.actionTime % 6.0) / 6.0)
                if (sCyc < 0.36) {
                    var sBeat = Math.floor((sCyc / 0.36) * 3)
                    var sBf = ((sCyc / 0.36) * 3) % 1
                    var sActR = sBeat !== 1
                    var sActLeft = !sActR
                    target.x = shoulder.x + vSign * (vLeft === sActLeft ? 50 : 34)
                    target.y = shoulder.y + (vLeft === sActLeft ? (-14 + sBf * 26) : 6) - this.keyPulse * 4
                } else if (sCyc < 0.72) {
                    var swPhi = ((sCyc - 0.36) / 0.36) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(swPhi + (vLeft ? 0 : Math.PI)) * 10)
                    target.y = shoulder.y - 8 + Math.cos(swPhi + (vLeft ? 0 : Math.PI)) * 12 - this.keyPulse * 4
                } else {
                    if (vLeft) {
                        target.x = shoulder.x - 42
                        target.y = shoulder.y + (sCyc < 0.80 ? -18 : 10)
                    } else {
                        target.x = shoulder.x + 34
                        target.y = shoulder.y - 16
                    }
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'cangjian-shuangjian') {
                // Cangjian '风来吴山 & 啸日鹤归': Act 1 light-sword strikes -> Act 2 spin cyclone conduct -> Act 3 greatsword smash!
                var cCyc = kin.dancePhase || ((this.actionTime % 6.2) / 6.2)
                if (cCyc < 0.36) {
                    var cBeat = Math.floor((cCyc / 0.36) * 3)
                    var cBf = ((cCyc / 0.36) * 3) % 1
                    var cActLeft = cBeat === 1
                    target.x = shoulder.x + vSign * (vLeft === cActLeft ? 52 : 34)
                    target.y = shoulder.y + (vLeft === cActLeft ? (-16 + cBf * 28) : 6) - this.keyPulse * 4
                } else if (cCyc < 0.70) {
                    var cOrb = ((cCyc - 0.36) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (50 + Math.sin(cOrb) * 10)
                    target.y = shoulder.y - 12 + Math.cos(cOrb + (vLeft ? 0 : Math.PI)) * 12
                } else {
                    if (vLeft) {
                        target.x = shoulder.x - 42
                        target.y = shoulder.y + (cCyc < 0.80 ? -18 : -6)
                    } else {
                        target.x = shoulder.x + 44
                        target.y = shoulder.y + (cCyc < 0.80 ? -22 : 12)
                    }
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'tiance-changqiang') {
                // Tiance '枪舞傲血·战八方': Act 1 alternating thrusts -> Act 2 whirlwind spin wings -> Act 3 leap slam!
                var tCyc = kin.dancePhase || ((this.actionTime % 6.2) / 6.2)
                if (tCyc < 0.36) {
                    var tBeat = Math.floor((tCyc / 0.36) * 3)
                    var tActLeft = tBeat !== 1
                    target.x = shoulder.x + vSign * (vLeft === tActLeft ? 52 : 34)
                    target.y = shoulder.y + (vLeft === tActLeft ? -6 : 8) - this.keyPulse * 4
                } else if (tCyc < 0.70) {
                    var tOrb = ((tCyc - 0.36) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (50 + Math.sin(tOrb) * 8)
                    target.y = shoulder.y - 10 + Math.cos(tOrb + (vLeft ? 0 : Math.PI)) * 12
                } else {
                    target.x = shoulder.x + (vLeft ? -42 : 38)
                    target.y = shoulder.y + (vLeft ? (tCyc < 0.80 ? -16 : 8) : -14)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'changge-guqin') {
                // Changge '平沙落雁': Act 1 cradle & pluck -> Act 2 levitating spin conduct -> Act 3 finale raise!
                var cgCyc = kin.dancePhase || ((this.actionTime % 6.4) / 6.4)
                if (cgCyc < 0.36) {
                    if (vLeft) {
                        target.x = shoulder.x + 20 + Math.sin(this.time * 3.8) * 4
                        target.y = shoulder.y + 18 + Math.cos(this.time * 3.8) * 3.5 - this.keyPulse * 3
                    } else {
                        target.x = shoulder.x - 20
                        target.y = shoulder.y + 10 + Math.sin(this.time * 8.4) * 8.5 - this.keyPulse * 4
                    }
                } else if (cgCyc < 0.70) {
                    var cgPhi = ((cgCyc - 0.36) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (44 + Math.sin(cgPhi) * 8)
                    target.y = shoulder.y - 10 + Math.cos(cgPhi + (vLeft ? 0 : Math.PI)) * 12 - this.keyPulse * 4
                } else {
                    target.x = shoulder.x + vSign * 46
                    target.y = shoulder.y - 16 + Math.sin(this.time * 10 + vSign) * 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'wudu-chongdi') {
                // Wudu '碧蝶引灵': left cradles flute during Act 1 & 3 -> wide spinning butterfly dance in Act 2!
                var wCyc = kin.dancePhase || ((this.actionTime % 6.4) / 6.4)
                if (wCyc < 0.36 || wCyc >= 0.70) {
                    if (vLeft) {
                        target.x = shoulder.x - 18
                        target.y = shoulder.y - 10 + Math.sin(this.time * 4.2) * 3.5
                    } else {
                        target.x = shoulder.x + 44
                        target.y = shoulder.y - 10 + Math.cos(this.time * 5.2) * 10
                    }
                } else {
                    var wPhi = ((wCyc - 0.36) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(wPhi) * 8)
                    target.y = shoulder.y - 8 - Math.cos(wPhi + (vLeft ? 0 : Math.PI)) * 12 - this.keyPulse * 4
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'tangmen-qianjinu') {
                // Tangmen '千机连射': guerrilla 3-angle aim -> spin barrel roll & aerial fan -> sniper brace & recoil!
                var mCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (mCyc < 0.34) {
                    var lIdx = Math.min(2, Math.floor((mCyc / 0.34) * 3))
                    var lBounce = Math.sin(((mCyc / 0.34) * 3 % 1) * Math.PI)
                    target.x = shoulder.x + (vLeft ? -48 + lBounce * 8 : 36 + lBounce * 6)
                    target.y = shoulder.y + (vLeft ? (lIdx === 0 ? 6 : lIdx === 1 ? -4 : -16) : 4 - lBounce * 8)
                } else if (mCyc < 0.68) {
                    target.x = shoulder.x + vSign * 48
                    target.y = shoulder.y + (mCyc < 0.44 ? -18 : -10 + Math.sin(this.time * 12 + vSign) * 6)
                } else if (mCyc < 0.81) {
                    target.x = shoulder.x + (vLeft ? -40 : 50)
                    target.y = shoulder.y + (vLeft ? 10 : -12)
                } else if (mCyc < 0.93) {
                    target.x = shoulder.x + vSign * 48
                    target.y = shoulder.y - 16 + Math.sin(this.time * 18) * 6
                } else {
                    target.x = shoulder.x + vSign * 42
                    target.y = shoulder.y - 14
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'mingjiao-wandao') {
                // Mingjiao '日月连斩': Act 1 fiery right slashes + left guard -> Act 2 mid-air conductor -> Act 3 crouched pullback & X-slash!
                var mjCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (mjCyc < 0.34) {
                    var mlU = ((mjCyc / 0.34) * 3) % 1
                    target.x = shoulder.x + (vLeft ? -40 : 48 + Math.sin(mlU * Math.PI) * 6)
                    target.y = shoulder.y + (vLeft ? 6 + Math.sin(this.time * 10) * 5 : -16 + mlU * 26)
                } else if (mjCyc < 0.68) {
                    var orbP = ((mjCyc - 0.34) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(orbP) * 8)
                    target.y = shoulder.y - 10 + Math.cos(orbP + (vLeft ? 0 : Math.PI)) * 12
                } else if (mjCyc < 0.80) {
                    target.x = shoulder.x + vSign * 40
                    target.y = shoulder.y - 18
                } else if (mjCyc < 0.93) {
                    target.x = shoulder.x + vSign * 54
                    target.y = shoulder.y + 8 + Math.sin(this.time * 18) * 5
                } else {
                    target.x = shoulder.x + vSign * 44
                    target.y = shoulder.y - 10
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'gaibang-dagoubang') {
                // Gaibang '天下无狗': Act 1 alternating sweeps -> Act 2 overhead helicopter whirl -> Act 3 high gather & slam!
                var gCyc2 = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (gCyc2 < 0.34) {
                    var glSub = (gCyc2 / 0.34) * 3
                    var glIdx = Math.floor(glSub)
                    var glU = glSub % 1
                    var actDir = glIdx === 1 ? -1 : 1
                    target.x = shoulder.x + sign * (38 + (sign === actDir ? 8 : 0))
                    target.y = shoulder.y + (sign === actDir ? (-14 + glU * 24) : 6)
                } else if (gCyc2 < 0.68) {
                    target.x = shoulder.x + sign * 44
                    target.y = shoulder.y - 16 + Math.sin(this.time * 14 + (left ? 0 : Math.PI)) * 6
                } else if (gCyc2 < 0.80) {
                    target.x = shoulder.x + sign * 42
                    target.y = shoulder.y - 18
                } else if (gCyc2 < 0.93) {
                    target.x = shoulder.x + sign * 48
                    target.y = shoulder.y + 12
                } else {
                    target.x = shoulder.x + sign * 40
                    target.y = shoulder.y - 10
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'lingxuege-lianren') {
                // Lingxuege '斩无常': Act 1 chain-whip thrusts -> Act 2 aerial double-chain orbit -> Act 3 pullback & execution!
                var lxCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (lxCyc < 0.34) {
                    var lIdx4 = Math.floor((lxCyc / 0.34) * 3)
                    var whipDir = lIdx4 === 1 ? -1 : 1
                    target.x = shoulder.x + vSign * (vSign === whipDir ? 54 : 36)
                    target.y = shoulder.y + (vSign === whipDir ? (lIdx4 === 2 ? -14 : -4) : 8)
                } else if (lxCyc < 0.68) {
                    var orbPx = ((lxCyc - 0.34) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(orbPx) * 8)
                    target.y = shoulder.y - 10 + Math.cos(orbPx + (vLeft ? 0 : Math.PI)) * 12
                } else if (lxCyc < 0.80) {
                    target.x = shoulder.x + vSign * 40
                    target.y = shoulder.y - 18
                } else if (lxCyc < 0.93) {
                    target.x = shoulder.x + vSign * 56
                    target.y = shoulder.y + 8 + Math.sin(this.time * 18) * 5
                } else {
                    target.x = shoulder.x + vSign * 44
                    target.y = shoulder.y - 10
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'cangyun-dundao') {
                var cyCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (cyCyc < 0.34) {
                    target.x = shoulder.x + (left ? -46 : 48)
                    target.y = shoulder.y + (left ? 2 : -4)
                } else if (cyCyc < 0.68) {
                    target.x = shoulder.x + sign * 46
                    target.y = shoulder.y - 14 + Math.sin(this.time * 12) * 8
                } else if (cyCyc < 0.80) {
                    target.x = shoulder.x + (left ? -44 : 26)
                    target.y = shoulder.y - 18
                } else {
                    target.x = shoulder.x + (left ? -46 : 56)
                    target.y = shoulder.y + (left ? 4 : 12)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'badao-shuangdao') {
                var bdCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (bdCyc < 0.34) {
                    target.x = shoulder.x + sign * 50
                    target.y = shoulder.y + Math.sin(this.time * 14 + (left ? 0 : Math.PI)) * 10
                } else if (bdCyc < 0.68) {
                    target.x = shoulder.x + sign * 48
                    target.y = shoulder.y - 14 + Math.cos(this.time * 16 + sign) * 8
                } else {
                    target.x = shoulder.x + sign * 52
                    target.y = shoulder.y + (bdCyc < 0.80 ? -18 : 12)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'penglai-yusan') {
                var plCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (plCyc < 0.34) {
                    target.x = shoulder.x + sign * 42
                    target.y = shoulder.y - 4 + Math.sin(this.time * 10) * 8
                } else if (plCyc < 0.68) {
                    target.x = shoulder.x + (left ? -24 : 38)
                    target.y = shoulder.y + (left ? -18 : 6)
                } else {
                    target.x = shoulder.x + sign * 40
                    target.y = shoulder.y - 8 + Math.cos(this.time * 8) * 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'yantianzong-hundeng') {
                var ytCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (ytCyc < 0.34) {
                    target.x = shoulder.x + (left ? -48 : 36)
                    target.y = shoulder.y + (left ? -10 : 6)
                } else if (ytCyc < 0.68) {
                    target.x = shoulder.x + sign * 44
                    target.y = shoulder.y - 12 + Math.sin(this.time * 12) * 8
                } else {
                    target.x = shoulder.x + sign * 38
                    target.y = shoulder.y - 18
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'yaozong-yaoxia') {
                var yzCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (yzCyc < 0.34) {
                    target.x = shoulder.x + (left ? -44 : 46)
                    target.y = shoulder.y + (left ? 4 : -6)
                } else if (yzCyc < 0.68) {
                    target.x = shoulder.x + sign * 44
                    target.y = shoulder.y - 10 + Math.sin(this.time * 11) * 8
                } else {
                    target.x = shoulder.x + sign * 38
                    target.y = shoulder.y - 16
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'daozong-hengdao') {
                var dzCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (dzCyc < 0.34) {
                    target.x = shoulder.x + sign * 52
                    target.y = shoulder.y - 4 + Math.sin(this.time * 15) * 10
                } else if (dzCyc < 0.68) {
                    target.x = shoulder.x + sign * 46
                    target.y = shoulder.y - 12
                } else {
                    target.x = shoulder.x + (left ? -38 : (dzCyc < 0.80 ? 28 : 56))
                    target.y = shoulder.y + (dzCyc < 0.80 ? 8 : -4)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'wanling-changgong') {
                var wlCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (wlCyc < 0.68) {
                    target.x = shoulder.x + (left ? -22 : 54)
                    target.y = shoulder.y - 6 + Math.sin(this.time * 12) * 6
                } else {
                    target.x = shoulder.x + (left ? -24 : 58)
                    target.y = shoulder.y - 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'duanshi-zheshan') {
                var dsCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (dsCyc < 0.34) {
                    target.x = shoulder.x + (left ? -48 : 34)
                    target.y = shoulder.y - 6 + Math.sin(this.time * 14) * 8
                } else if (dsCyc < 0.68) {
                    target.x = shoulder.x + sign * 42
                    target.y = shoulder.y - 16
                } else {
                    target.x = shoulder.x + (left ? -36 : 48)
                    target.y = shoulder.y - 4 + Math.cos(this.time * 10) * 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'wuxianglou-kuilei') {
                var wxCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (wxCyc < 0.34) {
                    target.x = shoulder.x + sign * 46
                    target.y = shoulder.y - 8 + Math.sin(this.time * 14 + (left ? 0 : Math.PI)) * 10
                } else if (wxCyc < 0.68) {
                    target.x = shoulder.x + sign * 48
                    target.y = shoulder.y - 14 + Math.cos(this.time * 14) * 8
                } else {
                    target.x = shoulder.x + (left ? -38 : 52)
                    target.y = shoulder.y - 8
                }
                engaged = true
            } else {
                target.x = shoulder.x + sign * 52
                target.y = shoulder.y - 4 + Math.sin(this.time * 8.8 + (left ? 0 : Math.PI)) * 12
                engaged = true
            }
        } else if (motion && normalMode && kin.walkDir !== 0) {
            target.x += kin.walkDir * 11 * kin.walkAirborne + sign * 5 * kin.walkAirborne
            target.y -= kin.walkAirborne * 14
        } else if (motion && normalMode && dizzy) {
            target.x += Math.sin(this.time * 10 + sign) * 14
            target.y += 8 + Math.cos(this.time * 10) * 6
        } else if (motion && normalMode && drag) {
            // Panicked cute short-arm flapping when picked up!
            target.x = shoulder.x + sign * (46 + Math.sin(this.time * 24 + sign) * 12) + swing * 20
            target.y = shoulder.y + 4 + Math.cos(this.time * 24 + (left ? 0 : 1.1)) * 15
            engaged = true
        } else if (motion && pet > .01) {
            if (compactHands || painted) {
                target.x += sign * 3 * pet
                target.y -= 5 * pet
            } else if (chubbyHands) {
                target.x += (shoulder.x + sign * 56 - target.x) * pet
                target.y += (shoulder.y + 4 + sign * Math.sin(this.time * 16) * 8 - target.y) * pet
            } else {
                target.x += (shoulder.x + sign * 38 - target.x) * pet
                target.y += (shoulder.y + 28 + sign * Math.sin(this.time * 16) * 5 - target.y) * pet
            }
        } else if (left && mousing) {
            var contact = compactHands ? { x: clamp(button.x, shoulder.x - 20, shoulder.x + 10), y: button.y } : mouseContact
            var mouseHeld = this.mouseLeft || this.mouseRight || this.mouseMiddle
            var pressOff = chubbyHands && mouseHeld ? 2.5 : 0
            target.x += (contact.x - rest.x) * reach
            target.y += (contact.y + pressOff - rest.y) * reach
            var clickAge = this.time - this.mouseStrokeAt
            var click = Desk.stroke(clickAge, mouseHeld, motion, this.automaticClick)
            liftHand = (mouseHeld || clickAge < .15 ? click.lift * .58 : 4) * reach
            pressure = click.pressure * reach; engaged = true
            if (chubbyHands && art.mouseReach) maxReach = art.mouseReach
        } else if (atDesk && keyPoint) {
            var contact = painted ? Desk.paintedContact(keyPoint, shoulder, painted.span * art.scale, this.keyboardBounce * 1.1)
                : chubbyHands ? Desk.chubbyTypingPoint(keyPoint, shoulder, sign, this.keyboardBounce * 1.1)
                : Desk.typingPoint(keyPoint, shoulder, compactHands ? sign : 0)
            var tap = Desk.stroke(age, !!hand.held, motion, hand.automatic)
            var releaseAt = hand.automatic ? Desk.repeatBeat + .05 : .17
            var weight = (hand.held ? 1 : 1 - Rig.smooth(releaseAt, Desk.tapWindow, age)) * reach
            if (painted && motion && !hand.automatic) weight *= Rig.smooth(.012, .068, age)
            target.x += (contact.x - rest.x) * weight
            target.y += (contact.y + (painted || chubbyHands ? 0 : 2 + this.keyboardBounce * 1.1) - rest.y) * weight
            liftHand = tap.lift * weight * (compactHands ? 1.6 : 1)
            pressure = tap.pressure * reach; engaged = true
        } else if (dance) {
            target.x += sign * Math.abs(dance) * 14
            target.y -= Math.max(0, sign*dance) * 25
        } else if (motion && (stretch > .01 || (!typing && wave > .01))) {
            var phase = Math.max(stretch, wave)
            if (compactHands) {
                target.x += (shoulder.x + sign * (94 + 4 * Math.sin(this.time * 15) * wave) - target.x) * phase
                target.y += (shoulder.y - 36 + 8 * Math.cos(this.time * 15) * wave - target.y) * phase
                engaged = true
            } else if (painted) {
                target.x += sign * (5 + 2 * Math.sin(this.time * 15) * wave) * phase
                target.y -= 7 * phase
            } else if (chubbyHands) {
                target.x += (shoulder.x + sign * (56 + 8 * Math.sin(this.time * 15) * wave) - target.x) * phase
                target.y += (shoulder.y - 10 + 10 * Math.cos(this.time * 15) * wave - target.y) * phase
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'tiance-changqiang') {
                // Tiance '枪舞傲血·战八方': Act 1 alternating thrusts -> Act 2 whirlwind spin wings -> Act 3 leap slam!
                var tCyc = kin.dancePhase || ((this.actionTime % 6.2) / 6.2)
                if (tCyc < 0.36) {
                    var tBeat = Math.floor((tCyc / 0.36) * 3)
                    var tActLeft = tBeat !== 1
                    target.x = shoulder.x + vSign * (vLeft === tActLeft ? 52 : 34)
                    target.y = shoulder.y + (vLeft === tActLeft ? -6 : 8) - this.keyPulse * 4
                } else if (tCyc < 0.70) {
                    var tOrb = ((tCyc - 0.36) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (50 + Math.sin(tOrb) * 8)
                    target.y = shoulder.y - 10 + Math.cos(tOrb + (vLeft ? 0 : Math.PI)) * 12
                } else {
                    target.x = shoulder.x + (vLeft ? -42 : 38)
                    target.y = shoulder.y + (vLeft ? (tCyc < 0.80 ? -16 : 8) : -14)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'changge-guqin') {
                // Changge '平沙落雁': Act 1 cradle & pluck -> Act 2 levitating spin conduct -> Act 3 finale raise!
                var cgCyc = kin.dancePhase || ((this.actionTime % 6.4) / 6.4)
                if (cgCyc < 0.36) {
                    if (vLeft) {
                        target.x = shoulder.x + 20 + Math.sin(this.time * 3.8) * 4
                        target.y = shoulder.y + 18 + Math.cos(this.time * 3.8) * 3.5 - this.keyPulse * 3
                    } else {
                        target.x = shoulder.x - 20
                        target.y = shoulder.y + 10 + Math.sin(this.time * 8.4) * 8.5 - this.keyPulse * 4
                    }
                } else if (cgCyc < 0.70) {
                    var cgPhi = ((cgCyc - 0.36) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (44 + Math.sin(cgPhi) * 8)
                    target.y = shoulder.y - 10 + Math.cos(cgPhi + (vLeft ? 0 : Math.PI)) * 12 - this.keyPulse * 4
                } else {
                    target.x = shoulder.x + vSign * 46
                    target.y = shoulder.y - 16 + Math.sin(this.time * 10 + vSign) * 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'wudu-chongdi') {
                // Wudu '碧蝶引灵': left cradles flute during Act 1 & 3 -> wide spinning butterfly dance in Act 2!
                var wCyc = kin.dancePhase || ((this.actionTime % 6.4) / 6.4)
                if (wCyc < 0.36 || wCyc >= 0.70) {
                    if (vLeft) {
                        target.x = shoulder.x - 18
                        target.y = shoulder.y - 10 + Math.sin(this.time * 4.2) * 3.5
                    } else {
                        target.x = shoulder.x + 44
                        target.y = shoulder.y - 10 + Math.cos(this.time * 5.2) * 10
                    }
                } else {
                    var wPhi = ((wCyc - 0.36) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(wPhi) * 8)
                    target.y = shoulder.y - 8 - Math.cos(wPhi + (vLeft ? 0 : Math.PI)) * 12 - this.keyPulse * 4
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'tangmen-qianjinu') {
                // Tangmen '千机连射': guerrilla 3-angle aim -> spin barrel roll & aerial fan -> sniper brace & recoil!
                var mCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (mCyc < 0.34) {
                    var lIdx = Math.min(2, Math.floor((mCyc / 0.34) * 3))
                    var lBounce = Math.sin(((mCyc / 0.34) * 3 % 1) * Math.PI)
                    target.x = shoulder.x + (vLeft ? -48 + lBounce * 8 : 36 + lBounce * 6)
                    target.y = shoulder.y + (vLeft ? (lIdx === 0 ? 6 : lIdx === 1 ? -4 : -16) : 4 - lBounce * 8)
                } else if (mCyc < 0.68) {
                    target.x = shoulder.x + vSign * 48
                    target.y = shoulder.y + (mCyc < 0.44 ? -18 : -10 + Math.sin(this.time * 12 + vSign) * 6)
                } else if (mCyc < 0.81) {
                    target.x = shoulder.x + (vLeft ? -40 : 50)
                    target.y = shoulder.y + (vLeft ? 10 : -12)
                } else if (mCyc < 0.93) {
                    target.x = shoulder.x + vSign * 48
                    target.y = shoulder.y - 16 + Math.sin(this.time * 18) * 6
                } else {
                    target.x = shoulder.x + vSign * 42
                    target.y = shoulder.y - 14
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'mingjiao-wandao') {
                // Mingjiao '日月连斩': Act 1 fiery right slashes + left guard -> Act 2 mid-air conductor -> Act 3 crouched pullback & X-slash!
                var mjCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (mjCyc < 0.34) {
                    var mlU = ((mjCyc / 0.34) * 3) % 1
                    target.x = shoulder.x + (vLeft ? -40 : 48 + Math.sin(mlU * Math.PI) * 6)
                    target.y = shoulder.y + (vLeft ? 6 + Math.sin(this.time * 10) * 5 : -16 + mlU * 26)
                } else if (mjCyc < 0.68) {
                    var orbP = ((mjCyc - 0.34) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(orbP) * 8)
                    target.y = shoulder.y - 10 + Math.cos(orbP + (vLeft ? 0 : Math.PI)) * 12
                } else if (mjCyc < 0.80) {
                    target.x = shoulder.x + vSign * 40
                    target.y = shoulder.y - 18
                } else if (mjCyc < 0.93) {
                    target.x = shoulder.x + vSign * 54
                    target.y = shoulder.y + 8 + Math.sin(this.time * 18) * 5
                } else {
                    target.x = shoulder.x + vSign * 44
                    target.y = shoulder.y - 10
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'gaibang-dagoubang') {
                // Gaibang '天下无狗': Act 1 alternating sweeps -> Act 2 overhead helicopter whirl -> Act 3 high gather & slam!
                var gCyc2 = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (gCyc2 < 0.34) {
                    var glSub = (gCyc2 / 0.34) * 3
                    var glIdx = Math.floor(glSub)
                    var glU = glSub % 1
                    var actDir = glIdx === 1 ? -1 : 1
                    target.x = shoulder.x + sign * (38 + (sign === actDir ? 8 : 0))
                    target.y = shoulder.y + (sign === actDir ? (-14 + glU * 24) : 6)
                } else if (gCyc2 < 0.68) {
                    target.x = shoulder.x + sign * 44
                    target.y = shoulder.y - 16 + Math.sin(this.time * 14 + (left ? 0 : Math.PI)) * 6
                } else if (gCyc2 < 0.80) {
                    target.x = shoulder.x + sign * 42
                    target.y = shoulder.y - 18
                } else if (gCyc2 < 0.93) {
                    target.x = shoulder.x + sign * 48
                    target.y = shoulder.y + 12
                } else {
                    target.x = shoulder.x + sign * 40
                    target.y = shoulder.y - 10
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'lingxuege-lianren') {
                // Lingxuege '斩无常': Act 1 chain-whip thrusts -> Act 2 aerial double-chain orbit -> Act 3 pullback & execution!
                var lxCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (lxCyc < 0.34) {
                    var lIdx4 = Math.floor((lxCyc / 0.34) * 3)
                    var whipDir = lIdx4 === 1 ? -1 : 1
                    target.x = shoulder.x + vSign * (vSign === whipDir ? 54 : 36)
                    target.y = shoulder.y + (vSign === whipDir ? (lIdx4 === 2 ? -14 : -4) : 8)
                } else if (lxCyc < 0.68) {
                    var orbPx = ((lxCyc - 0.34) / 0.34) * Math.PI * 4
                    target.x = shoulder.x + vSign * (48 + Math.sin(orbPx) * 8)
                    target.y = shoulder.y - 10 + Math.cos(orbPx + (vLeft ? 0 : Math.PI)) * 12
                } else if (lxCyc < 0.80) {
                    target.x = shoulder.x + vSign * 40
                    target.y = shoulder.y - 18
                } else if (lxCyc < 0.93) {
                    target.x = shoulder.x + vSign * 56
                    target.y = shoulder.y + 8 + Math.sin(this.time * 18) * 5
                } else {
                    target.x = shoulder.x + vSign * 44
                    target.y = shoulder.y - 10
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'cangyun-dundao') {
                var cyCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (cyCyc < 0.34) {
                    target.x = shoulder.x + (left ? -46 : 48)
                    target.y = shoulder.y + (left ? 2 : -4)
                } else if (cyCyc < 0.68) {
                    target.x = shoulder.x + sign * 46
                    target.y = shoulder.y - 14 + Math.sin(this.time * 12) * 8
                } else if (cyCyc < 0.80) {
                    target.x = shoulder.x + (left ? -44 : 26)
                    target.y = shoulder.y - 18
                } else {
                    target.x = shoulder.x + (left ? -46 : 56)
                    target.y = shoulder.y + (left ? 4 : 12)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'badao-shuangdao') {
                var bdCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (bdCyc < 0.34) {
                    target.x = shoulder.x + sign * 50
                    target.y = shoulder.y + Math.sin(this.time * 14 + (left ? 0 : Math.PI)) * 10
                } else if (bdCyc < 0.68) {
                    target.x = shoulder.x + sign * 48
                    target.y = shoulder.y - 14 + Math.cos(this.time * 16 + sign) * 8
                } else {
                    target.x = shoulder.x + sign * 52
                    target.y = shoulder.y + (bdCyc < 0.80 ? -18 : 12)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'penglai-yusan') {
                var plCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (plCyc < 0.34) {
                    target.x = shoulder.x + sign * 42
                    target.y = shoulder.y - 4 + Math.sin(this.time * 10) * 8
                } else if (plCyc < 0.68) {
                    target.x = shoulder.x + (left ? -24 : 38)
                    target.y = shoulder.y + (left ? -18 : 6)
                } else {
                    target.x = shoulder.x + sign * 40
                    target.y = shoulder.y - 8 + Math.cos(this.time * 8) * 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'yantianzong-hundeng') {
                var ytCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (ytCyc < 0.34) {
                    target.x = shoulder.x + (left ? -48 : 36)
                    target.y = shoulder.y + (left ? -10 : 6)
                } else if (ytCyc < 0.68) {
                    target.x = shoulder.x + sign * 44
                    target.y = shoulder.y - 12 + Math.sin(this.time * 12) * 8
                } else {
                    target.x = shoulder.x + sign * 38
                    target.y = shoulder.y - 18
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'yaozong-yaoxia') {
                var yzCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (yzCyc < 0.34) {
                    target.x = shoulder.x + (left ? -44 : 46)
                    target.y = shoulder.y + (left ? 4 : -6)
                } else if (yzCyc < 0.68) {
                    target.x = shoulder.x + sign * 44
                    target.y = shoulder.y - 10 + Math.sin(this.time * 11) * 8
                } else {
                    target.x = shoulder.x + sign * 38
                    target.y = shoulder.y - 16
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'daozong-hengdao') {
                var dzCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (dzCyc < 0.34) {
                    target.x = shoulder.x + sign * 52
                    target.y = shoulder.y - 4 + Math.sin(this.time * 15) * 10
                } else if (dzCyc < 0.68) {
                    target.x = shoulder.x + sign * 46
                    target.y = shoulder.y - 12
                } else {
                    target.x = shoulder.x + (left ? -38 : (dzCyc < 0.80 ? 28 : 56))
                    target.y = shoulder.y + (dzCyc < 0.80 ? 8 : -4)
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'wanling-changgong') {
                var wlCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (wlCyc < 0.68) {
                    target.x = shoulder.x + (left ? -22 : 54)
                    target.y = shoulder.y - 6 + Math.sin(this.time * 12) * 6
                } else {
                    target.x = shoulder.x + (left ? -24 : 58)
                    target.y = shoulder.y - 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'duanshi-zheshan') {
                var dsCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (dsCyc < 0.34) {
                    target.x = shoulder.x + (left ? -48 : 34)
                    target.y = shoulder.y - 6 + Math.sin(this.time * 14) * 8
                } else if (dsCyc < 0.68) {
                    target.x = shoulder.x + sign * 42
                    target.y = shoulder.y - 16
                } else {
                    target.x = shoulder.x + (left ? -36 : 48)
                    target.y = shoulder.y - 4 + Math.cos(this.time * 10) * 6
                }
                engaged = true
            } else if (art.normalKit && art.normalKit.id === 'wuxianglou-kuilei') {
                var wxCyc = kin.dancePhase || ((this.actionTime % 5.6) / 5.6)
                if (wxCyc < 0.34) {
                    target.x = shoulder.x + sign * 46
                    target.y = shoulder.y - 8 + Math.sin(this.time * 14 + (left ? 0 : Math.PI)) * 10
                } else if (wxCyc < 0.68) {
                    target.x = shoulder.x + sign * 48
                    target.y = shoulder.y - 14 + Math.cos(this.time * 14) * 8
                } else {
                    target.x = shoulder.x + (left ? -38 : 52)
                    target.y = shoulder.y - 8
                }
                engaged = true
            } else {
                target.x += (shoulder.x + sign * (64 + 7 * Math.sin(this.time * 15) * wave) - target.x) * phase
                target.y += (shoulder.y + 8 + 9 * Math.cos(this.time * 15) * wave - target.y) * phase
            }
        } else if (motion && this.action === 'ruffle') {
            target.x += sign * (7 * this.gestures.ruffle + 3 * ruffle)
            target.y -= 6 * this.gestures.ruffle + 4 * ruffle
        } else if (motion && !art.pixelArt && this.action === 'idle' && !typing && !mousing) {
            var featherBreath = Math.sin(this.breathPhase - .45)
            target.x += sign * 2.4 * featherBreath
            target.y -= 1.8 * featherBreath
        } else if (motion && normalMode && this.action === 'idle') {
            var calmSway = Math.sin(this.time * 2.3 + sign * 0.5)
            target.x += sign * 2.2 * calmSway
            target.y -= 2.4 * calmSway
        } else if (motion && drag) {
            target.x += swing * 24; target.y += 18
        }
        var tuck = 0
        if (compactHands) {
            var gesture = motion ? Math.max(pet, stretch, typing ? 0 : wave, this.gestures.ruffle, lift) : 0
            tuck = left ? 1 - placed : 1 - Math.max(rightReach, this.privacy ? 1 : Rig.smooth(.01, .65, gesture))
        }
        var handFront = chubbyHands ? (this.privacyBlend > .25) : (!!painted && !left && atDesk && !!keyPoint)
        hand.solve(pose, shoulder, target, liftHand, pressure, engaged, dt, motion, tuck, left ? dock : null,
            handFront, maxReach)
    }
    if (compactHands) {
        pose.brushParked = this.brushProgress >= brushDockAt
        var palm = pose.brushParked ? Rig.local(pose, art.brushDock[0], art.brushDock[1])
            : pose.hands.leftHand.grip
        var anchor = art.axes.brushGrip
        var brushAngle = pose.plate.angle + (art.brushDock[2] - pose.plate.angle) * placed
        var c = Math.cos(brushAngle), s = Math.sin(brushAngle)
        pose.cloth.brush = [c,s,-s,c,palm.x-c*anchor[0]+s*anchor[1],palm.y-s*anchor[0]-c*anchor[1]]
    }
    var attack = (normalMode || this.attack === null) ? null
        : this.attack.step(dt, this.time, pose, motion && !this.privacy && !drag && this.sleep < 0.5)
    pose.sword = !normalMode && art.attack === 'sword' ? attack : null
    if (attack !== null && attack.impactIndex >= 0) {
        this.keys[attack.impactIndex].depth = 1
        this.movingKeys.add(attack.impactIndex)
        this.keyboardBounce = Math.min(1, this.keyboardBounce + 0.35)
    }
    if (!normalMode) this.updateKeyPoses(dt, motion)
    this.mouseLeftGlow += ((this.mouseLeft ? 1 : 0) - this.mouseLeftGlow) * approach(9, dt)
    this.mouseRightGlow += ((this.mouseRight ? 1 : 0) - this.mouseRightGlow) * approach(9, dt)
    this.mouseMiddleGlow += ((this.mouseMiddle ? 1 : 0) - this.mouseMiddleGlow) * approach(9, dt)
    this.keyboardBounce = Math.max(0, this.keyboardBounce - dt * 15)
    this.wheel *= Math.exp(-8 * dt)
    pose.mouseLeft = normalMode ? 0 : motion ? this.mouseLeftGlow : (this.mouseLeft ? 1 : 0)
    pose.mouseRight = normalMode ? 0 : motion ? this.mouseRightGlow : (this.mouseRight ? 1 : 0)
    pose.mouseMiddle = normalMode ? 0 : motion ? this.mouseMiddleGlow : (this.mouseMiddle ? 1 : 0)
    pose.keyboardBounce = normalMode ? 0 : motion ? this.keyboardBounce * 1.1 : 0
    pose.wheel = normalMode ? 0 : this.wheel
    pose.keys = normalMode ? restingKeyboard : this.keyPoses
    pose.pressedKeys = normalMode ? [] : this.pressedKeys
    pose.bubbles = (normalMode || this.privacy) ? [] : motion ? this.bubbles.step(dt, this.time) : Feedback.held(this.downKeys)
    pose.normal = normalMode ? Normal.step(this.normal, this, dt, pose, kin, motion) : null
    pose.backProps = !normalMode ? Normal.backMountedProps(pose, art, 0) : []
    pose.backProp = pose.backProps.length ? pose.backProps[0] : null
    return pose
}
