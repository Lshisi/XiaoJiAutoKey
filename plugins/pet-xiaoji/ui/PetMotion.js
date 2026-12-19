.pragma library
.import "KeyboardLayout.js" as Board
.import "PetAnatomy.js" as Anatomy
.import "PetCharacters.js" as Characters
.import "PetRig.js" as Rig
.import "KeyBubbles.js" as Feedback
.import "DeskReach.js" as Desk
.import "PetExpression.js" as Face
.import "PetNormal.js" as Normal
.import "PetDesign.js" as Design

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
function nextBlinkDelay() { return 2.0 + Math.random() * 1.8 }
var releasedKey = Board.releasedKey
// 每只桌宠独立保存动作和配饰的回弹状态，桌面窗与预览按各自门派初始化。
function Simulation(art, displayMode, keyboardLayout, keyboardFacing, board) {
    this.art = art || Characters.byId.chunyang.art
    this.eyeStyle = this.art.pixelEyes?.style ?? {}
    this.displayMode = displayMode === 'normal' ? 'normal' : 'keyboard'
    this.board = board || Board.resolve(keyboardLayout, keyboardFacing)
    this.normal = new Normal.State(this.art)
    this.time = 0
    this.action = "idle"
    this.serial = 0
    this.actionTime = 0
    this.finished = false
    this.lastInput = -10
    this.lastMouse = -10
    this.lastCursor = null
    this.cursorVelocity = 0
    this.lastDragX = NaN
    this.privacy = false
    this.privacyBlend = 0
    this.energy = 0
    this.heat = 0
    this.travel = new Spring(0, 2.01, .71)
    this.deskLean = new Spring(0, 2.9, 1)
    this.roll = new Spring(0, 2.14, .63)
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
    this.showKeyBubbles = true
    this.bubbles = new Feedback.Bubbles(this.board)
    this.lastBias = 0
    this.keys = this.board.keys.map(function() { return { down: false, depth: 0, side: '', order: 0 } })
    this.movingKeys = new Set()
    this.keyPoses = this.board.restingKeyboard
    this.pressedKeys = []
    this.left = new Desk.Hand('leftHand', -1, this.art.axes.leftHand)
    this.right = new Desk.Hand('rightHand', 1, this.art.axes.rightHand)
    this.head = new Spring(0, 2.6, 0.62)
    this.flowerFollow = this.art.flowerPin ? new Spring(0, 2.85, .54) : null
    // 披肩分三处回弹；领下垂饰与背后长绸按接缝各自计算惯性。
    this.silkFollow = this.art.silk ? {
        travel: new Spring(0, 3.6, .75), knot: new Spring(0, 4.7, .7),
        tassel: new Spring(0, 3.4, .63), bend: new Spring(0, 3.5, .74), tip: new Spring(0, 2.4, .61)
    } : null
    this.capeFollow = this.art.cape ? {
        contact: new Spring(0, 5.2, .84), knot: new Spring(0, 3.5, .74), tail: new Spring(0, 3.05, .58)
    } : null
    this.capeLeftFollow = this.art.cape ? {
        contact: new Spring(0, 5.2, .84), knot: new Spring(0, 3.5, .74), tail: new Spring(0, 3.05, .58)
    } : null
    this.scarfFollow = this.art.scarf ? {
        left: { contact: new Spring(0, 5.2, .84), tail: new Spring(0, 3.05, .58) },
        right: { contact: new Spring(0, 5.2, .84), tail: new Spring(0, 3.05, .58) }
    } : null
    this.spine = new Spring(0, 1.9, 0.72)
    this.hunch = new Spring(0, 2, 0.68)
    this.squash = new Spring(0, 2.6, 0.54)
    var gazeHz = this.eyeStyle.gazeHz ?? 9.5
    this.gaze = new Spring(0, gazeHz, 0.96)
    this.gazeY = new Spring(0, gazeHz, 0.96)
    this.scruff = new Spring(0, 5, 0.72)
    this.swing = new Spring(0, 2.9, 0.24)
    this.hop = new Spring(0, 5, 0.72)
    this.sleep = 0
}

// 与画布共用设备几何，键位变化时清除旧的按压状态。
Simulation.prototype.setKeyboardConfig = function(keyboardLayout, keyboardFacing, board) {
    var next = board || Board.resolve(keyboardLayout, keyboardFacing)
    if (next === this.board) return
    this.board = next
    this.bubbles.setBoard(next)
    this.keys = next.keys.map(function() { return { down: false, depth: 0, side: '', order: 0 } })
    this.clearInput()
}

// 触发事件和基础动作分别去重，避免同一动作从待机转入招牌时沿用旧进度。
Simulation.prototype.select = function(action, serial, clip, looping, eventName) {
    if (action === this.baseMotion && serial === this.serial && eventName === this.eventName && clip === this.clip) return
    this.baseMotion = action
    this.eventName = eventName
    this.clip = clip
    this.looping = !!clip && looping
    this.elapsed = 0
    if (this.art.armBones && (action === 'practice' || action === 'signature')) {
        this.normal.formStart = this.normal.nextTake[action]
    }
    if (action !== 'drag') this.lastDragX = NaN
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

Simulation.prototype.owner = function(spec) {
    var side = Board.handSide(Board.center(spec, this.board), this.board)
    return side === 'left' && this.usingMouse() ? 'right' : side
}

Simulation.prototype.hit = function(spec, count, owner, automatic) {
    if (!spec || spec.index < 0 || spec.index >= this.keys.length) return
    var key = this.keys[spec.index]
    var side = owner || this.owner(spec), left = side === "left"
    var point = Board.center(spec, this.board)
    var hand = left ? this.left : this.right
    key.side = side
    key.depth = 1
    this.movingKeys.add(spec.index)
    this.lastInput = this.time
    this.expression.press(this.time, count)
    this.heat = Math.min(1.2, this.heat + Math.min(count, 4) * 0.18)
    if (automatic && this.time - hand.hitAt < Desk.repeatBeat) return
    this.automaticStroke = !!automatic
    this.keyboardBounce = Math.min(1, this.keyboardBounce + (automatic ? .14 : .45))
    hand.lastPoint = point
    hand.hitAt = this.time
    hand.strokeAt = this.time
    hand.automatic = !!automatic
    hand.squash = automatic ? .72 : 1
    if (this.showKeyBubbles) this.bubbles.press(spec, point.x, this.time, automatic)
    this.lastKeyPoint = point
    this.lastOwner = side
    this.lastBias = Desk.bias(point, this.board)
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
    this.movingKeys.clear()
    this.keyPoses = this.board.restingKeyboard
    this.pressedKeys = []
    for (var i = 0; i < this.keys.length; ++i) {
        this.keys[i].down = false
        this.keys[i].depth = 0
        this.keys[i].side = ''
        this.keys[i].order = 0
    }
}

// 按输入来源处理当前帧，鼠标反馈跟随当前配列的鼠标，隐私模式下不展示输入。
Simulation.prototype.consume = function(frame, physical, output, animate, pointerWidth, pointerHeight) {
    var wasPrivate = this.privacy
    this.privacy = frame.privacy === true
    if (this.privacy) {
        if (!wasPrivate) this.clearInput()
        return
    }
    if (!animate) {
        this.bubbles.clear()
        this.expression.clear()
        this.lastKeyPoint = null
        this.lastMouseClick = this.lastMouse = this.lastInput = -10
        this.mouseStrokeAt = -10
        this.left.hitAt = this.right.hitAt = -10
        this.left.strokeAt = this.right.strokeAt = -10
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
        this.mouseStrokeAt = this.time
    }
    if (frame.pointerMoved && output && animate) this.lastMouse = this.time
    this.mouseLeft = false
    this.mouseRight = false
    this.mouseMiddle = false
    this.left.held = null
    this.right.held = null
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
                    this.mouseStrokeAt = this.time
                    this.left.squash = automatic ? .72 : 1
                    if (this.showKeyBubbles) {
                        // 提示默认向左偏移，锚点取鼠标右下侧，避免窄窗口裁掉文字。
                        var anchorX = this.board.mouse.centerX + this.mouseOffsetX + this.board.mouse.width / 2
                        var anchorY = this.board.mouse.centerY + this.mouseOffsetY + this.board.mouse.height / 4
                        this.bubbles.mouse(record.code, anchorX, anchorY, this.time)
                    }
                }
            }
            continue
        }
        var spec = this.board.byCode[record.code]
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
    for (var k = 0; k < this.board.keys.length; ++k) {
        if (this.keys[k].down) {
            this.downKeys.push(this.board.keys[k])
            this.movingKeys.add(k)
        }
        else { this.keys[k].side = ''; this.keys[k].order = 0 }
    }
    var latest = { left: -1, right: -1 }
    for (var k = 0; k < this.downKeys.length; ++k) {
        var held = this.downKeys[k], state = this.keys[held.index], side = state.side
        if (state.order > latest[side]) {
            latest[side] = state.order
            var point = Board.center(held, this.board)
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

// 在原有节拍上驱动头顶发饰支点。隐私、静态或键盘模式不沿用上次的摆幅。
function followOrnamentPin(sim, pose, dt, active) {
    if (!active) {
        sim.flowerFollow.x = 0
        sim.flowerFollow.v = 0
        return
    }
    var art = pose.art, pin = art.flowerPin, layer = art.rects.ornament
    var anchor = Rig.point(pose, layer[0] + pin[0] * art.unit, layer[1] + pin[1] * art.unit)
    var tilt = pose.plate.angle * 180 / Math.PI
    var lag = sim.flowerFollow.step(tilt, dt) - tilt
    var touch = sim.gestures.pamper + sim.gestures.pet + sim.gestures.ruffle
    var sway = Math.sin(sim.time * 2.2) * (1 - sim.sleep) + 5 * touch * Math.sin(sim.actionTime * 16)
    pose.flower = { x: anchor.x, y: anchor.y, angle: clamp(lag * .85 + sway, -14, 14) }
}

// 受力时布料不能落到手肘下面，撤力后再由阻尼带回。关闭动画时直接保留当前姿势的静态褶皱。
function drape(spring, target, dt, motion, support) {
    if (motion) spring.step(target, dt)
    else {
        spring.x = target
        spring.v = 0
    }
    if (spring.x < support) {
        spring.x = support
        spring.v = Math.max(0, spring.v)
    }
    return spring.x
}

// 求解单侧披肩受力：直接用真实一段式手臂的抬升位置查原画列下摆高度，使翻折折口贴合短臂而不拆二段肘。
function solveCapeSide(cloth, simHand, poseHand, spec, left, pose, sim, dt, motion) {
    var unit = pose.art.unit
    var shoulderCol = left ? 23 : 77
    var baseCenter = spec ? spec.center : (left ? 21 : 83)
    var maxLift = spec && spec.maxLift ? spec.maxLift : 12
    var lift = 0, contactX = baseCenter
    var m = pose.plate.matrix
    var scaleX = Math.max(.2, Math.hypot(m[0], m[1]))
    var scaleY = Math.max(.2, Math.hypot(m[2], m[3]))
    var wrist = Rig.rotate(simHand.dx, simHand.dy, -pose.plate.angle)
    var armDx = wrist.x / (unit * scaleX)
    var armDy = wrist.y / (unit * scaleY)
    var liftTrig = 1 - Rig.smooth(-2, 16, armDy)
    if (liftTrig > .02 && !poseHand.behind) {
        var midCol = shoulderCol + armDx * .55
        var midY = 52 + armDy * .55
        var palmY = 52 + armDy
        contactX = left ? clamp(midCol, baseCenter - 6, baseCenter + 4)
                        : clamp(midCol, baseCenter - 4, baseCenter + 6)
        if (spec) {
            var hemY
            if (left) {
                var lCol = clamp(contactX, spec.startCol, spec.endCol - 1)
                var lPos = clamp((lCol - spec.startCol) / 2, 0, spec.hem.length - 1)
                var lIdx = Math.floor(lPos), lNext = Math.min(spec.hem.length - 1, lIdx + 1)
                hemY = spec.hem[lIdx] + (spec.hem[lNext] - spec.hem[lIdx]) * (lPos - lIdx)
            } else {
                var hemCol = clamp(contactX, spec.splitCol, spec.splitCol + 2 * spec.hem.length - 3)
                var hemPos = clamp((hemCol - (spec.splitCol - 2)) / 2, 1, spec.hem.length - 1)
                var hemIdx = Math.floor(hemPos), hemNext = Math.min(spec.hem.length - 1, hemIdx + 1)
                hemY = spec.hem[hemIdx] + (spec.hem[hemNext] - spec.hem[hemIdx]) * (hemPos - hemIdx)
            }
            lift = liftTrig * clamp(hemY - Math.min(midY, palmY) + (spec.contactPad ?? 1.0), 0, maxLift)
        } else {
            lift = liftTrig * clamp(17 - Math.min(armDy * .55, armDy), 0, maxLift)
        }
    }
    var free = motion && pose.displayMode === 'normal'
    var swing = free ? (spec ? 1.8 : 2.6) * (1 - Rig.smooth(-8, 17, wrist.y / unit)) : 0
    var breath = free ? .5 * Math.sin(sim.breathPhase) * (1 - .5 * sim.sleep) - pose.body[1] * 4 : 0
    var contact = drape(cloth.contact, Math.max(lift, swing) + breath, dt, motion, lift)
    var knotMax = spec ? maxLift * .38 : 5.2
    var knot = drape(cloth.knot, contact * .32 + breath, dt, motion, -1)
    var tail = drape(cloth.tail, contact * 1.14 + breath, dt, motion, -1.5)
    return {
        contact: clamp(contact, 0, maxLift),
        center: contactX,
        knot: clamp(knot, -1, knotMax),
        tail: clamp(tail, -1.5, maxLift + 4)
    }
}

// 单侧披风门派（如万花、藏剑、天策、少林等）左侧细领带/围脖在左臂抬起时轻柔拱起并微幅外展，避免僵直切臂。
function solveLeftNeckband(cloth, simHand, poseHand, pose, sim, dt, motion) {
    var unit = pose.art.unit
    var maxLift = 4.6
    var lift = 0, contactX = 22
    var m = pose.plate.matrix
    var scaleX = Math.max(.2, Math.hypot(m[0], m[1]))
    var scaleY = Math.max(.2, Math.hypot(m[2], m[3]))
    var wrist = Rig.rotate(simHand.dx, simHand.dy, -pose.plate.angle)
    var armDx = wrist.x / (unit * scaleX)
    var armDy = wrist.y / (unit * scaleY)
    var liftTrig = 1 - Rig.smooth(-4, 14, armDy)
    if (liftTrig > .02 && !poseHand.behind) {
        contactX = clamp(23 + armDx * .45, 18, 28)
        lift = liftTrig * clamp((14 - Math.min(armDy * .55, armDy)) * .36, 0, maxLift)
    }
    var free = motion && pose.displayMode === 'normal'
    var swing = free ? 1.1 * (1 - Rig.smooth(-6, 12, wrist.y / unit)) : 0
    var breath = free ? .25 * Math.sin(sim.breathPhase) * (1 - .5 * sim.sleep) - pose.body[1] * 1.6 : 0
    var contact = drape(cloth.contact, Math.max(lift, swing) + breath, dt, motion, lift)
    var tail = drape(cloth.tail, contact * 1.08 + breath, dt, motion, -.6)
    return {
        contact: clamp(contact, 0, maxLift),
        center: contactX,
        knot: 0,
        tail: clamp(tail, -.6, maxLift + 1.0)
    }
}

// 用披肩/袈裟侧袖口相对肩点的实际升高量托起布边；双侧披风同步求解左翼，单侧披风求解左侧围脖/领带拱起。
function followCape(sim, pose, dt, motion) {
    var spec = pose.art.cape || null
    var right = solveCapeSide(sim.capeFollow, sim.right, pose.hands.rightHand, spec, false, pose, sim, dt, motion)
    if (sim.capeLeftFollow && spec) {
        right.left = spec.left
            ? solveCapeSide(sim.capeLeftFollow, sim.left, pose.hands.leftHand, spec.left, true, pose, sim, dt, motion)
            : solveLeftNeckband(sim.capeLeftFollow, sim.left, pose.hands.leftHand, pose, sim, dt, motion)
    }
    pose.cape = right
}

// 纯阳细围巾与七秀领带按左右一段式抬臂轻柔受力。细带只作小幅拱起，七秀左侧花结下摆随之轻托。
function followScarfSide(cloth, simHand, poseHand, side, art, pose, sim, dt, motion) {
    var unit = art.unit, left = side < 0
    var baseX = left ? 23 : 77
    var lift = 0, contactX = left ? 22 : 78
    var maxLift = left ? (art.scarf.leftMaxLift ?? 3.6) : (art.scarf.rightMaxLift ?? 3.6)
    var wrist = Rig.rotate(simHand.dx, simHand.dy, -pose.plate.angle)
    var armDx = wrist.x / unit, armDy = wrist.y / unit
    var liftTrig = 1 - Rig.smooth(-4, 14, armDy)
    if (liftTrig > .02 && !poseHand.behind) {
        contactX = left ? clamp(baseX + armDx * .5, 20, 26)
                        : clamp(baseX + armDx * .5, 74, 80)
        lift = liftTrig * clamp((12 - Math.min(armDy * .55, armDy)) * .45, 0, maxLift)
    }
    var free = motion && pose.displayMode === 'normal'
    var swing = free ? 1.4 * (1 - Rig.smooth(-6, 12, wrist.y / unit)) : 0
    var breath = free ? .2 * Math.sin(sim.breathPhase) * (1 - .5 * sim.sleep) - pose.body[1] * 1.4 : 0
    var contact = drape(cloth.contact, Math.max(lift, swing) + breath, dt, motion, lift)
    var tail = drape(cloth.tail, contact * 1.05 + breath, dt, motion, -.6)
    return {
        contact: clamp(contact, 0, maxLift),
        center: contactX,
        tail: clamp(tail, -.6, maxLift)
    }
}

function followScarf(sim, pose, dt, motion) {
    pose.scarf = {
        left: followScarfSide(sim.scarfFollow.left, sim.left, pose.hands.leftHand, -1, pose.art, pose, sim, dt, motion),
        right: followScarfSide(sim.scarfFollow.right, sim.right, pose.hands.rightHand, 1, pose.art, pose, sim, dt, motion)
    }
}

// 领下垂穗与背后长绸按接缝惯性摆动；舞姿飘带可通过 silk.dance 调整摆向与扬起幅度。
function followSilk(sim, pose, kin, dt, motion) {
    var cloth = sim.silkFollow, art = pose.art
    var dance = !!art.silk.dance, normal = motion && !!kin
    var arm = art.silk.pin[0] === 0 ? sim.left : sim.right
    var wrist = Rig.rotate(arm.dx, arm.dy, -pose.plate.angle)
    var raised = normal ? 1 - Rig.smooth(-8, 15, wrist.y / art.unit) : 0
    var touch = Math.max(sim.privacyBlend, raised * .85)
    var shift = normal ? kin.shiftX : 0
    var lag = clamp((drape(cloth.travel, shift, dt, motion, -64) - shift) / 17, -1.2, 1.2)
    var air = normal ? clamp(kin.liftY / 62, 0, 1) : 0
    var tilt = motion ? Math.sin(pose.plate.angle) : 0
    var breeze = normal ? Math.sin(sim.breathPhase) * (1 - sim.sleep) : 0
    var ride = normal && kin.form ? kin.form.flight : 0
    var knot = drape(cloth.knot, 8 * tilt + lag * 2 + (dance ? -2.5 : 1.2) * touch, dt, motion, -6)
    var tassel = drape(cloth.tassel, knot * 1.65 + .65 * breeze, dt, motion, -9)
    var bend = drape(cloth.bend, 12 * tilt + 4 * lag + 2 * touch + breeze, dt, motion, -9)
    var tip = drape(cloth.tip, 1.45 * bend + 3 * lag + 4 * ride + (dance ? 2 : 1) * breeze, dt, motion, -13)
    pose.silk = {
        collar: { bend: knot, tip: clamp(tassel, -9, 9),
                  lift: Math.min(4.5, tassel * tassel / 34 + touch * (dance ? 2.4 : 1)) },
        ornament: { bend: bend, tip: clamp(tip, -13, dance ? 8 : 12),
                    lift: Math.min(11, tip * tip / 80 + air * (dance ? 6 : 4) + 3 * ride + touch) }
    }
}

// 从身侧托起布边，再把圆掌向脸收拢。捂眼、托腮和反向放手都走同一条弧线。
function liftPalm(pose, hand, start, end, t) {
    var axis = hand.axis, side = hand.side, unit = pose.art.unit
    var capeSide = (side > 0 && !!pose.art.cape)
                   || (side < 0 && !!(pose.art.cape && pose.art.cape.left))
    var out = Rig.scene(pose, axis[0] + side * (capeSide ? 22 : 17) * unit,
                        axis[1] + (capeSide ? 20 : 13) * unit)
    var turn = Rig.scene(pose, axis[0] + side * (capeSide ? 11 : 8) * unit,
                         axis[1] - (capeSide ? 10 : 9) * unit)
    var u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t
    return { x: a * start.x + b * out.x + c * turn.x + d * end.x,
             y: a * start.y + b * out.y + c * turn.y + d * end.y }
}

// 按实际秒数推进身体和双手。门派动作的视线、肩腕和掌心共用同一拍，日常手势仍独立跟随。
Simulation.prototype.step = function(dt, gazeX, gazeY, motion, dragWindowX) {
    dt = clamp(dt, 0, .125)
    this.time += dt
    // 整段动作只用一个时钟，切换手势仅重映射骨骼时间，图集和身体轨迹不重启。
    var duration = durations[this.action]
    this.elapsed = (this.elapsed || 0) + dt
    var clipProgress = 0
    if (this.clip) {
        var cycle = this.elapsed / (this.clip.duration || durations[this.baseMotion] || 1.6)
        clipProgress = this.looping ? cycle % 1 : Math.min(cycle, 1)
        var segmentStart = 0, segmentEnd = 1
        this.action = this.baseMotion
        if (this.clip.phases) {
            for (var segment of this.clip.phases) {
                if (segment.at > clipProgress) { segmentEnd = segment.at; break }
                this.action = segment.motion
                segmentStart = segment.at
            }
        }
        duration = durations[this.action]
        this.actionTime = (clipProgress - segmentStart) / (segmentEnd - segmentStart) * duration
    } else this.actionTime += dt
    var env = duration ? Math.sin(Math.PI * clamp(this.actionTime / duration, 0, 1)) : 0
    var art = this.art
    var normalMode = this.displayMode === 'normal'
    for (var name in this.gestures)
        this.gestures[name] += ((this.action === name ? env : 0) - this.gestures[name]) * approach(12, dt)
    if (!this.looping && (this.clip ? clipProgress >= 1 : duration && this.actionTime >= duration)) this.finished = true
    var holding = !normalMode && this.downKeys.length > 0
    var typing = !normalMode && !this.privacy && (holding || (motion && this.time - this.lastInput < .55))
    var drag = this.action === 'drag'
    var bracing = drag && !normalMode && !this.privacy
    // Measure the moving window even when physical input observation is disabled.
    var dragSpeed = this.cursorVelocity
    if (bracing && motion && dt > 0 && Number.isFinite(dragWindowX)) {
        dragSpeed = Number.isFinite(this.lastDragX)
            ? clamp((dragWindowX - this.lastDragX) / (dt * 900), -1, 1) : 0
        this.lastDragX = dragWindowX
    }
    var swing = this.swing.step(drag ? dragSpeed : 0, dt)
    var sway = bracing && motion ? clamp(swing, -1, 1) : 0
    this.cursorVelocity *= Math.exp(-5 * dt)
    var petting = (this.action === 'pet' || this.action === 'pamper') && this.lastInput <= this.time - this.actionTime
    var dizzy = this.action === 'dizzy'
    var atDesk = !normalMode && !this.privacy && !drag && this.action !== 'sleep' && !petting && !dizzy
    var canGaze = !this.privacy && (!drag || bracing) && this.action !== 'sleep' && !petting && !dizzy
    var mousing = atDesk && (motion ? this.usingMouse() : this.mouseLeft || this.mouseRight || this.mouseMiddle)
    var hands = [this.left, this.right]
    var keyPoints = normalMode ? [null, null] : [this.left.keyPoint(this.time, motion), this.right.keyPoint(this.time, motion)]
    var dance = motion && (this.clip || Characters.resolve(art.id).ambient.indexOf('dance') >= 0) && this.action === 'dance' && !this.privacy && !typing && !mousing
        ? env * Math.sin(2 * Math.PI * clamp(this.actionTime / duration, 0, 1)) : 0
    var kin = normalMode ? Normal.bodyKinematics(this.action, this.actionTime, this.time, duration, motion,
                                                art, this.normal, this.privacy) : null
    var form = kin && kin.form
    var special = form && form.special
    this.heat *= Math.exp(-3.2 * dt)
    this.energy += ((typing ? Math.max(0.2, this.heat) : (normalMode && this.action === 'practice' ? Math.max(0.35, this.heat) : 0)) - this.energy) * approach(9, dt)
    var sleepTarget = (this.eventName || this.action) === "sleep" ? 1 : 0
    this.sleep = motion ? this.sleep + (sleepTarget - this.sleep) * approach(4, dt) : sleepTarget
    var look = this.lookSide * this.gestures.look
    var listen = this.gestures.listen * 0.2
    var pet = petting ? Math.max(this.gestures.pet, this.gestures.pamper) : 0
    var ruffle = Math.sin(this.time * 34) * this.gestures.ruffle
    var stretch = this.gestures.stretch
    var yawn = this.gestures.yawn
    var finish = this.gestures.finish
    var waiting = this.action === "waiting" && !typing && !mousing
    var resting = this.action === "rest" && !typing && !mousing
    this.mouseAimX = mousing && motion ? clamp(gazeX, -1, 1) * 3.5 : 0
    this.mouseAimY = mousing && motion ? clamp(gazeY, -1, 1) * 2.5 : 0
    var mouseFollow = approach(14, dt)
    this.mouseOffsetX += (this.mouseAimX - this.mouseOffsetX) * mouseFollow
    this.mouseOffsetY += (this.mouseAimY - this.mouseOffsetY) * mouseFollow
    var mx = this.board.mouse.centerX + (motion ? this.mouseOffsetX : 0)
    var my = this.board.mouse.centerY + (motion ? this.mouseOffsetY : 0)
    var button = Board.mouseButton(mx, my, this.mouseLeft, this.mouseRight, this.board)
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
        var glanceDuration = (this.idleGlanceX === 0 ? 1.1 : .9) + Math.random() * 1.1
        this.nextGlance = this.time + glanceDuration * (this.eyeStyle.glanceHold ?? 1)
    }
    this.glancePop *= Math.exp(-8.5 * dt)
    this.keyPulse *= Math.exp(-14 * dt)
    var gx = gazeX + this.idleGlanceX, gy = gazeY + this.idleGlanceY
    // 出招时先看向发力方向或笔尖，收势后再回到常态视线。
    var formTipGaze = form && form.tip && form.phase < .84
    if (bracing) {
        gx = sway * .85
        gy = .45 - Math.abs(sway) * .35
    } else if (normalMode && kin.walkDir !== 0) {
        gx = kin.walkDir * .88
        gy = .10
    } else if (formTipGaze) {
        gx = clamp((form.tip.x - 248 - kin.shiftX) / 86, -.92, .92)
        gy = clamp(.74 + (form.tip.y - 370) / 190, .52, .9)
    } else if (form && form.ikHands && !form.recovery) {
        var aimY = (form.ikHands[0][1] + form.ikHands[1][1]) / 138
        if (special && special.gazeAimY) aimY += special.gazeAimY(form.phase)
        gx += ((form.gaze || 0) - gx) * form.weight
        gy += (clamp(aimY + form.flight * .25, -.58, .82) - gy) * form.weight
    } else if (form && !form.recovery && !form.scroll && form.hands.length >= 2) {
        var leftPose = form.hands[0], rightPose = form.hands[1]
        var focus = special && special.gazeFocus ? special.gazeFocus(leftPose, rightPose) : -.28 + leftPose[0] / 105
        gx += (clamp(focus + kin.tilt * 3, -.92, .92) - gx) * form.weight
        gy += (clamp((leftPose[1] + rightPose[1]) / 115 + form.flight * .43, -.6, .86) - gy) * form.weight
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
    } else if (bracing) {
        // The keyboard leads, the body trails, and the eyes look into the turn.
        deskX = -sway * 18
        deskTilt = -.065 * (1 - Math.abs(sway)) - sway * .17
    } else if (mousing) {
        var leftAxis = art.axes.leftHand
        var shoulderX = art.origin[0] + leftAxis[0] * art.scale
        deskX = (mx + 48) - shoulderX + clamp(gazeX, -1, 1) * 2
        deskTilt = -.055
    } else if (atDesk && typing) {
        deskX = this.lastBias * 18
        deskTilt = this.lastBias * .065
        if (this.automaticStroke) { deskX *= .28; deskTilt *= .28 }
    }
    // 已编排的位移不能再次滞后于掌心和落点。
    var bodyShift = motion ? (normalMode && (form || this.action === 'signature' || kin.walkDir !== 0) ? deskX : this.travel.step(deskX + dance * 16, dt)) : deskX
    var bodyTilt = motion ? (normalMode && (form || this.action === 'signature' || this.action === 'dizzy' || kin.walkDir !== 0) ? deskTilt : this.roll.step(deskTilt + dance * .11, dt)) : deskTilt
    // 鼠标移到键盘中线后让身体多前倾，手掌仍能落到按键上，拖动与打字保持原姿势。
    var deskDrop = bracing ? 10 : mousing ? 24 : atDesk && typing ? 13 : 0
    var deskLean = normalMode ? 0 : (motion ? this.deskLean.step(deskDrop, dt) : deskDrop)
    this.groovePhase += dt * (4.8 + this.energy * 5.2)
    // 已按拍点移步时抑制额外的输入摇摆，避免定势时还在晃肩。
    var groove = Math.sin(this.groovePhase) * this.energy * (form && (form.ikHands || form.freeProps) ? 1 - form.weight : 1)
    var tilt = this.head.step(gaze * .045 + look * .095 + listen + ruffle * .045 + groove * .032 + pet * .08
        + (waiting ? Math.sin(this.time * 1.1) * 0.05 : 0), dt)
    var squash = this.squash.step(this.sleep * 0.12 + pet * 0.035 - stretch * 0.1 + hunch * 0.015
        + (normalMode ? kin.squash : bracing ? .105 + Math.abs(sway) * .015 : 0), dt)
    var lift = this.scruff.step(normalMode && drag ? 1 : 0, dt)
    var hopTarget = this.action === "hop" ? Math.max(0, Math.sin(Math.PI * clamp(this.actionTime / 0.65, 0, 1))) * 42 : 0
    var hop = Math.max(0, this.hop.step(hopTarget + Math.abs(dance)*11, dt))
    this.breathPhase += dt * (2.7 - this.sleep * 0.5 - (resting ? 0.5 : 0))
    if (this.sleep >= .5 || resting || waiting || this.privacy) {
        this.secondBlink = false
        this.nextBlink = this.time + 1.4
    } else if (motion && this.time >= this.nextBlink) {
        this.blinkAt = this.time
        this.secondBlink = !this.secondBlink && Math.random() < .28
        this.nextBlink = this.time + (this.secondBlink ? .48 : nextBlinkDelay())
    }
    // 门派节奏只调整自然眨眼，主动眨眼仍按动作时长播放。
    var blinkTime = (this.time - this.blinkAt) / (this.eyeStyle.blinkDuration ?? blinkDuration)
    var blink = Rig.smooth(0, .42, blinkTime) * (1 - Rig.smooth(.52, 1, blinkTime))
    var blinkRebound = motion && blinkTime > .82 && blinkTime < 1.32
        ? Math.sin(Math.PI * (blinkTime - .82) / .50) * .08 : 0
    if (this.action === "blink") {
        var blinkPhase = this.actionTime / durations.blink
        blink = Math.max(blink, Rig.smooth(0.04, 0.34, blinkPhase) * (1 - Rig.smooth(0.5, 0.92, blinkPhase)))
    }
    var blush = this.expression.step(this.time, dt, Math.max(pet, this.gestures.pamper * 1.4), this.privacy, motion)
    // 招式笑眼只在落掌或收势窗口短暂眯起，保留换向前的眼神。
    var happySkillEye = normalMode && !this.privacy && Normal.isHappyEye(art, this.action, kin)
    var workingEyes = resting || waiting || dizzy ? 0 : typing && this.expression.tier === 2 ? .86 : 1
    var eyeTarget = (1 - this.sleep) * (1 - pet * .97) * (1 - yawn * .68) * workingEyes
    this.eyeRest = motion ? this.eyeRest + (eyeTarget - this.eyeRest) * approach(14, dt) : eyeTarget
    var eyeOpen = this.privacy ? 0 : clamp(this.eyeRest * (motion ? 1 - blink : 1), 0, 1)
    var eyeX = gaze * 3.4 * eyeOpen, eyeY = gazeVertical * 1.6 * eyeOpen
    var baseOrigin = normalMode ? art.normalOrigin : art.origin
    var normalLift = normalMode && motion ? kin.liftY : 0
    var sigPop = normalMode && this.action === 'signature' && kin.sigRide > 0.25 ? 0.07 : 0
    // 图层共用模拟时钟，关闭动效时停在静态姿势。
    var pose = {
        time: motion ? this.time : 0, serial: this.serial,
        progress: !motion ? 0 : this.clip ? clipProgress : duration ? clamp(this.actionTime / duration, 0, 1) : 0,
        art: art, displayMode: this.displayMode, board: this.board, boardKey: this.board.cacheKey,
        originX: baseOrigin[0] + bodyShift,
        originY: baseOrigin[1] + deskLean - (motion ? lift * 24 + hop + normalLift : 0),
        spine: motion ? [lean * 58 + groove * 8 + ruffle * 2.3,
            hunch * 13 + this.sleep * 16.5 - yawn * 6.5 + finish * 8 - this.gestures.wake * 4,
            stretch, lift] : [0, 0, 0, 0],
        body: motion ? [0, squash, swing, this.sleep * 0.045 + this.energy * 0.018 - lift * 0.05] : [0, 0, 0, 0],
        head: motion ? [tilt + ruffle * .045, gaze * 1.3, gazeVertical, bodyTilt] : [0, 0, 0, bodyTilt],
        parts: { eyesOpen: [eyeOpen, eyeX, eyeY] },
        hands: {}, yawn: motion ? yawn : 0, eyeOpen: eyeOpen,
        pixelEyes: art.pixelEyes ? Face.pixelEyePose(art, eyeOpen, blink, Math.max(pet, happySkillEye ? .72 : 0), this.sleep,
            resting || waiting || dizzy, yawn, gaze, gazeVertical, motion, this.privacy,
            { pop: blinkRebound + this.glancePop * .07 - this.keyPulse * .04 + sigPop + Math.abs(sway) * .10,
              turn: form?.turn ?? 0 }) : null,
        privacy: this.privacy,
        turn: form?.turn ?? 0,
        flipX: normalMode && motion && kin.flipX !== undefined ? kin.flipX : 1,
        sleepTime: (this.eventName || this.action) === 'sleep' ? this.elapsed : 0,
        mouseX: mx, mouseY: my, blush: Math.max(blush, this.gestures.pamper * .85, happySkillEye ? .55 : 0)
    }
    // 位移使用角色局部像素，在肩点求解前同步移动身体和手部。
    pose.clipName = this.clip?.name || ""
    var frame = motion && !this.privacy ? Design.sample(this.clip?.frames, pose.progress) : null
    var pixel = art.unit * art.scale
    if (frame) {
        pose.originX += (frame.x || 0) * pixel
        pose.originY += (frame.y || 0) * pixel
        if (frame.eyes !== undefined) pose.eyeOpen = frame.eyes
    }
    pose.plate = Rig.bodyPlate(pose)
    var jointed = !!art.armBones
    var activeArms = normalMode && motion && !this.privacy && jointed
    if (this.flowerFollow)
        followOrnamentPin(this, pose, dt, activeArms)
    // 万花的招牌、演练和收势沿用原肘弯，纯阳和七秀保持直挺圆润小手避免抬臂内弯。
    if (activeArms && form && !form.ikHands) pose.armWeight = form.weight
    var tidyPin = activeArms && this.action === 'ruffle' ? (art.silk ? art.silk.pin : [1, 69, 63]) : null
    // Leave room for the two crown tips when stretching or being lifted.
    var crown = art.crownBounds
    var sceneTop = normalMode ? Anatomy.normalScene.top : Anatomy.scene.top
    var crownTop = Math.min(Rig.scene(pose, crown[0], crown[1]).y,
        Rig.scene(pose, crown[0] + crown[2], crown[1]).y)
    // 整图由动态画布容纳，沿用固定顶边会抵消放大和上移。
    if (art.deskBottom === undefined) pose.originY += Math.max(0, sceneTop + 2 - crownTop)
    var cheekShift = (pose.plate.turnSin || 0) * 4.4 * art.unit
    pose.cheeks = blush > .08 ? art.cheeks.map(function(p) { return Rig.point(pose, p[0] + cheekShift, p[1]) }) : []
    // 隐私输入立即闭眼。三派的圆掌沿身侧绕过领口，中途切换时从当前进度原路返回。
    if (jointed && motion)
        this.privacyBlend = clamp(this.privacyBlend + (this.privacy ? dt / .34 : -dt / .39), 0, 1)
    else
        this.privacyBlend = motion
            ? this.privacyBlend + ((this.privacy ? 1 : 0) - this.privacyBlend) * approach(16, dt)
            : (this.privacy ? 1 : 0)
    var cover = jointed && !form ? Rig.smooth(0, 1, this.privacyBlend) : 0
    for (var i = 0; i < hands.length; ++i) {
        var left = i === 0, hand = hands[i], axis = hand.axis, sign = hand.side
        var flipDir = pose.flipX < 0 ? -1 : 1
        var vLeft = flipDir < 0 ? !left : left
        var vSign = vLeft ? -1 : 1
        var wave = left ? this.gestures.waving : 0
        var anchorX = axis[0], anchorY = axis[1]
        // 分层手臂始终固定肩点，只让前臂翻到领口前。
        if (!jointed && art.privacyShoulders && this.privacyBlend > .001) {
            var ps = art.privacyShoulders[i]
            anchorX += (ps[0] - anchorX) * this.privacyBlend
            anchorY += (ps[1] - anchorY) * this.privacyBlend
        }
        var shoulder = Rig.scene(pose, anchorX, anchorY), rest = Rig.scene(pose, axis[2], axis[3])
        if (jointed && normalMode) {
            // 按门派 armRest 配置对齐待机掌心，深下摆披肩/袈裟使掌心自然落在下摆外缘不缩入衣料后。
            var armRest = art.armRest && art.armRest[left ? 'left' : 'right']
            rest = armRest ? Rig.scene(pose, axis[0] + armRest[0] * art.unit, axis[1] + armRest[1] * art.unit)
                           : Rig.scene(pose, axis[0] + sign * 8.5 * art.unit, axis[1] + 14 * art.unit)
        } else if (normalMode) {
            rest.x -= vSign * 4 * art.scale
            rest.y += 5 * art.scale
        }
        var target = { x: rest.x, y: rest.y }, liftHand = 0, pressure = 0, engaged = false
        var age = this.time - hand.strokeAt
        var keyPoint = keyPoints[i]
        var maxReach = (normalMode && (this.action === 'signature' || this.action === 'practice')) ? 44 : art.reach
        var cupCheek = activeArms && (this.action === 'pet' || this.action === 'pamper'
                                   || (left && this.action === 'listen'))
        var cheekAmount = this.action === 'listen' ? this.gestures.listen
                        : Math.min(1, this.gestures.pet + this.gestures.pamper)
        var cheekLift = cupCheek ? Rig.smooth(.05, .85, cheekAmount) : 0
        if (this.privacy) {
            if (!jointed) {
                var eyeCenter = art.eyeCenters[i]
                target = Rig.scene(pose, eyeCenter[0], eyeCenter[1])
                if (motion) target.y += sign * Math.sin(this.time * 8) * 2
                maxReach = Math.max(maxReach || 0, 46 * art.unit)
            }
        } else if (bracing) {
            // Plant both palms on the sloped rear rim, independent of key layout and facing.
            var deck = this.board.deck
            target.x = deck.centerX + sign * deck.topHalf * .56
            target.y = Board.rearY(target.x, this.keyboardBounce * 1.1, this.board) + 6
            pressure = .55 + Math.max(0, -sign * sway) * .35
        } else if (cupCheek) {
            // 普通摸头与三击共用抬手弧线，掌心落在眼下。连点切换动作时沿用上一拍的高度。
            var bounce = Math.sin(this.actionTime * 9 + sign * .65)
            var cheek = Rig.scene(pose, axis[0] - sign * 8 * art.unit,
                                  axis[1] - (4 + .65 * bounce) * art.unit)
            target = liftPalm(pose, hand, rest, cheek, cheekLift)
            engaged = true
        } else if (motion && normalMode && this.action === 'pamper') {
            var pam = this.gestures.pamper
            target.x += (shoulder.x + sign * 60 - target.x) * pam
            target.y += (shoulder.y - 6 + Math.sin(this.time * 21 + sign * 1.4) * 14 - target.y) * pam
            engaged = true
        } else if (form) {
            target = Normal.formHand(form, i, shoulder, rest, pose)
            maxReach = form.ikHands && art.armBones ? (art.armBones.upper + art.armBones.lower) * art.unit : art.reach
            pressure = form.touching && i === form.form.brushHand ? .28 : 0
            engaged = true
        } else if (motion && normalMode && (this.action === 'signature' || this.action === 'practice')) {
            if (this.action === 'signature') {
                var sg = this.gestures.signature
                target.x += (shoulder.x + sign * 58 - target.x) * sg
                target.y += (shoulder.y - 16 + Math.sin(this.time * 16 + sign) * 12 - target.y) * sg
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
            target.x += (shoulder.x + sign * 56 - target.x) * pet
            target.y += (shoulder.y + 4 + sign * Math.sin(this.time * 16) * 8 - target.y) * pet
        } else if (left && mousing) {
            // 身体先靠近，最后一段才从肩旁抬手落下。到位后留出小幅跟随鼠标的余量，避免反复收手。
            var remaining = Math.hypot(deskX - bodyShift, deskDrop - deskLean)
            var reachWeight = motion ? 1 - Rig.smooth(10, 34, remaining) : 1
            var mouseHeld = this.mouseLeft || this.mouseRight || this.mouseMiddle
            var pressOff = mouseHeld ? 2.5 : 0
            target.x += (button.x - rest.x) * reachWeight
            target.y += (button.y + pressOff - rest.y) * reachWeight
            var clickAge = this.time - this.mouseStrokeAt
            var click = Desk.stroke(clickAge, mouseHeld, motion, this.automaticClick)
            var clickLift = mouseHeld || clickAge < .15 ? click.lift * .58 : 4
            liftHand = clickLift * reachWeight + 10 * Math.sin(Math.PI * reachWeight)
            pressure = click.pressure * reachWeight
            // 只在落手过程中逐渐放宽臂长，连续移动和点击沿用已到位的姿势。
            if (art.mouseReach) maxReach += (art.mouseReach * 1.2 - maxReach) * reachWeight
        } else if (atDesk && keyPoint) {
            var contact = Desk.chubbyTypingPoint(keyPoint, shoulder, sign, this.keyboardBounce * 1.1, this.board)
            var tap = Desk.stroke(age, !!hand.held, motion, hand.automatic)
            var releaseAt = hand.automatic ? Desk.repeatBeat + .05 : .17
            var weight = hand.held ? 1 : 1 - Rig.smooth(releaseAt, Desk.tapWindow, age)
            target.x += (contact.x - rest.x) * weight
            target.y += (contact.y - rest.y) * weight
            liftHand = tap.lift * weight
            pressure = tap.pressure
        } else if (dance) {
            target.x += sign * Math.abs(dance) * 14
            target.y -= Math.max(0, sign*dance) * 25
        } else if (motion && (stretch > .01 || (!typing && wave > .01))) {
            var phase = Math.max(stretch, wave)
            target.x += (shoulder.x + sign * (56 + 8 * Math.sin(this.time * 15) * wave) - target.x) * phase
            target.y += (shoulder.y - 10 + 10 * Math.cos(this.time * 15) * wave - target.y) * phase
        } else if (tidyPin && i === tidyPin[0]) {
            // 用靠近配饰的手整理万花花结、纯阳太极扣或七秀领花，落点与衣饰使用同一个身体坐标。
            var layer = art.rects.collar
            var collar = Rig.scene(pose, layer[0] + (tidyPin[1] + 3 * ruffle) * art.unit,
                                   layer[1] + tidyPin[2] * art.unit)
            target.x += (collar.x - target.x) * this.gestures.ruffle
            target.y += (collar.y - target.y) * this.gestures.ruffle
        } else if (motion && this.action === 'ruffle') {
            target.x += sign * (7 * this.gestures.ruffle + 3 * ruffle)
            target.y -= 6 * this.gestures.ruffle + 4 * ruffle
        } else if (motion && normalMode && this.action === 'idle') {
            var calmSway = Math.sin(this.time * 2.3 + sign * 0.5)
            target.x += sign * 2.2 * calmSway
            target.y -= 2.4 * calmSway
        }
        // 放下捂眼的手时，弧线的终点可以接回敲键或托腮。全部门派统一使用纯一段式短臂，不再拆出二段袖口与折肘。
        // 掌心轨迹相对自然垂手位置，隐私遮挡和键鼠交互始终优先。
        if (frame && normalMode) {
            var sideKey = left ? 'left' : 'right'
            var hx = frame[sideKey + 'X'], hy = frame[sideKey + 'Y']
            if (hx !== undefined || hy !== undefined) {
                target.x = rest.x + (hx || 0) * pixel
                target.y = rest.y + (hy || 0) * pixel
            }
        }
        if (jointed && cover > 0) {
            var coveredEye = art.eyeCenters[i]
            var goal = Rig.scene(pose, coveredEye[0], coveredEye[1])
            if (motion) goal.y += sign * Math.sin(this.time * 8) * 2
            target = liftPalm(pose, hand, target, goal, cover)
            maxReach = Math.max(maxReach || 0, 46 * art.unit)
            liftHand *= 1 - cover
            pressure *= 1 - cover
        }
        var handFront = !jointed && (this.privacyBlend > .25 || !!(form && form.weight > .4))
        hand.solve(pose, shoulder, target, liftHand, pressure, dt, motion && !form, handFront, maxReach)
        var palm = pose.hands[hand.part]
        palm.anchor = left ? "left" : "right"
        // 自带手部的整图仅在实际键鼠互动时叠加掌心，不改变按键命中和鼠标跟随。
        palm.typing = !!(atDesk && (keyPoint || (left && mousing)))
        if (target.gripDepth !== undefined) {
            palm.gripDepth = target.gripDepth
            palm.behind = target.gripDepth < 0
        }
        // 一段式臂身始终留在衣领后（不压穿围脖/披风）；遮眼、托腮、整理领饰或招式空掌抬进衣领区时，仅将圆掌提至衣领前方。
        if (jointed && !palm.behind && !palm.front) {
            var tidy = tidyPin && i === tidyPin[0] ? this.gestures.ruffle : 0
            var palmDy = palm.art.palmY / art.unit
            var palmDx = palm.art.palmX / art.unit
            var inwardOverCollar = sign * palmDx < 4 && palmDy < 10
            var highOverCollar = sign * palmDx < 8 && palmDy < 4
            if (cover > .14 || cheekLift > .22 || tidy > .25 || (form && (inwardOverCollar || highOverCollar))) {
                palm.frontPalm = true
            }
        }
    }
    if (this.capeFollow)
        followCape(this, pose, dt, motion)
    if (this.scarfFollow)
        followScarf(this, pose, dt, motion)
    if (this.silkFollow)
        followSilk(this, pose, kin, dt, motion)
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
    pose.keys = normalMode ? this.board.restingKeyboard : this.keyPoses
    pose.pressedKeys = normalMode ? [] : this.pressedKeys
    pose.bubbles = (!this.showKeyBubbles || normalMode || this.privacy) ? [] : motion ? this.bubbles.step(dt, this.time) : Feedback.held(this.downKeys, this.board)
    pose.normal = normalMode ? Normal.step(this.normal, this, dt, pose, kin, motion) : null
    pose.backProps = !normalMode ? Normal.backMountedProps(pose, art) : []
    return pose
}
