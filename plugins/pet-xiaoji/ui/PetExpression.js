.pragma library
.import "PetRig.js" as Rig
.import "DeskReach.js" as Desk

// dafeiyuRenderer.ts update(): typing speed changes expression slowly, with distinct enter/exit thresholds.
// The last 22 onsets already saturate the 2.8s speed scale. No key identity is needed.
function Expression() { this.clear() }
Expression.prototype.clear = function() {
    this.onsets = []
    this.heat = 0
    this.tier = 0
    this.changed = -10
    this.blush = 0
}
Expression.prototype.press = function(time, count) {
    for (var n = 0; n < Math.min(count, 22); ++n) this.onsets.push(time)
    if (this.onsets.length > 22) this.onsets.splice(0, this.onsets.length - 22)
}
Expression.prototype.step = function(time, dt, pet, privacy, motion) {
    while (this.onsets.length && time - this.onsets[0] > 2.8) this.onsets.shift()
    var target = Rig.clamp((this.onsets.length / 2.8 - 2.4) / 5.4, 0, 1)
    this.heat += (target - this.heat) * (1 - Math.exp(-(target > this.heat ? 2.2 : .65) * dt))
    var age = time - this.changed, tier = this.tier
    if (tier === 0 && this.heat >= .40 && age >= 1.4) tier = 1
    else if (tier === 1 && this.heat >= .78 && age >= 1.8) tier = 2
    else if (tier === 1 && this.heat < .22 && age >= 2.2) tier = 0
    else if (tier === 2 && this.heat < .55 && age >= 2.2) tier = 1
    if (tier !== this.tier) { this.changed = time; this.tier = tier }
    var tint = Math.max(this.heat * .92, tier === 2 ? .85 : tier === 1 ? .55 : 0,
        pet > .25 ? .45 : 0, privacy ? .46 : 0)
    this.blush += (tint - this.blush) * (1 - Math.exp(-3.2 * dt))
    return motion ? this.blush : privacy ? .46 : 0
}

// The upper lids travel down to the painted resting arcs, just below the eye centres.
var tintPath = 'M-10 0C-10 -5 9 -6 10 -1C11 4 -9 5 -10 0Z'
var hatchPath = 'M-5 1l2 -3m3 3l2 -3'

function yawnPath(amount) {
    return 'M-5 0C-7 '+(12*amount)+' 7 '+(12*amount)+' 5 0Q0 '+(-4*amount)+' -5 0Z'
}

// 高光会跟随视线偏移，底下补齐墨色，避免露出脸部底色。
function traceEyeSingle(eye, frameKey, ch, unit, cx, cy) {
    var rows = eye.frames[frameKey] || eye.frames.closed
    if (!rows || !rows.length) return ''
    var h = rows.length, w = rows[0].length
    var mask = new Uint8Array(w * h), any = false
    for (var y = 0; y < h; ++y) {
        var row = rows[y]
        for (var x = 0; x < w; ++x) {
            if (row[x] === ch || (ch === '#' && row[x] === 'W')) {
                mask[y * w + x] = 1
                any = true
            }
        }
    }
    return any ? Desk.tracePixelMask(mask, w, h, cx, cy, unit) : ''
}

// 只在眼睛自身的像素格内找睁眼中心，其他表情沿用它，避免眨眼时上下跳。
function eyeContentCenter(eye) {
    var rows = eye.frames.open || eye.frames.closed
    var h = rows.length, w = rows[0].length
    var minX = w, maxX = -1, minY = h, maxY = -1
    for (var y = 0; y < h; ++y) {
        for (var x = 0; x < w; ++x) {
            if (rows[y][x] !== '.') {
                minX = Math.min(minX, x); maxX = Math.max(maxX, x)
                minY = Math.min(minY, y); maxY = Math.max(maxY, y)
            }
        }
    }
    if (maxX < minX) return [w * .5, h * .5]
    return [(minX + maxX + 1) * .5, (minY + maxY + 1) * .5]
}

// 眼型在共用眼位上居中，缓存各表情的局部轮廓；单眼瞳色优先，保留明教异色瞳。
function bakePixelEyes(spec) {
    if (spec._baked) return spec._baked
    var states = ['open', 'blink', 'closed', 'happy']
    var centers = []
    for (var i = 0; i < spec.eyes.length; ++i) centers.push(eyeContentCenter(spec.eyes[i]))
    var baked = {}
    for (var s = 0; s < states.length; ++s) {
        var name = states[s]
        var list = []
        for (var j = 0; j < spec.eyes.length; ++j) {
            var eye = spec.eyes[j], c = centers[j]
            var frameKey = eye.frames[name] ? name : (name === 'blink' ? 'closed' : 'open')
            list.push({
                cx: spec.centers[j][0],
                cy: spec.centers[j][1],
                gaze: !!eye.gaze,
                irisColor: eye.irisColor || (spec.style && spec.style.irisColor) || '',
                ink: traceEyeSingle(eye, frameKey, '#', spec.unit, c[0], c[1]),
                iris: traceEyeSingle(eye, frameKey, 'C', spec.unit, c[0], c[1]),
                white: traceEyeSingle(eye, frameKey, 'W', spec.unit, c[0], c[1])
            })
        }
        baked[name] = list
    }
    spec._baked = baked
    return baked
}

// 半睁沿常态眼型连续收拢，接近闭合才换眨眼帧，保留笑眼和单眨的轮廓。
function pixelEyePose(art, eyeOpen, blink, pet, sleep, resting, yawn, gaze, gazeVertical, motion, privacy, extra) {
    var spec = art.pixelEyes
    var style = spec.style || {}
    var baked = bakePixelEyes(spec)
    var pop = extra && extra.pop ? extra.pop : 0
    var state = 'open'
    var sx = 1, sy = 1, dy = 0
    var step = spec.unit
    if (privacy || sleep >= .5 || resting) {
        state = 'closed'
        sy = .92
    } else if (pet > .25) {
        state = 'happy'
        sy = .92 + .14 * Math.min(1, pet)
    } else if (eyeOpen < .30) {
        state = 'blink'
        var closeT = Rig.clamp(1 - eyeOpen / .30, 0, 1)
        sx = 1 + .10 * (1 - closeT * .35)
        sy = .52 + .24 * closeT
        dy = step * .48 * closeT
    } else {
        state = 'open'
        var sq = 1 - eyeOpen
        sx = 1 + sq * .22 - pop * .04
        sy = Rig.clamp(.28 + .72 * eyeOpen + pop, .28, 1.14)
        dy = step * .45 * sq - step * .25 * Math.max(0, pop)
    }
    var frames = baked[state] || baked.open
    var eyes = new Array(frames.length)
    var turn = extra && extra.turn ? extra.turn : 0
    var turnSin = Math.sin(turn)
    var turnShift = turnSin * step * 4.6
    var activeGaze = motion && !privacy && sleep < .5 && !resting
    var offsetX = activeGaze ? gaze * step * 2 * (style.gazeX ?? 1) : 0
    var offsetY = activeGaze ? gazeVertical * step * 1.1 * (style.gazeY ?? 1) : 0
    var follow = activeGaze && state === 'open' ? step * (style.highlightFollow ?? 1) : 0
    for (var i = 0; i < frames.length; ++i) {
        var f = frames[i]
        var gScale = f.gaze ? 1 : .72
        // 球面转头时远侧眼向轮廓收窄，近侧眼略微舒展，不拉伸眼眶高度。
        var eyeSide = i === 0 ? -1 : 1
        var farAmount = Math.max(0, eyeSide * turnSin)
        var nearAmount = Math.max(0, -eyeSide * turnSin)
        var turnSx = 1 - .28 * farAmount + .06 * nearAmount
        eyes[i] = {
            cx: f.cx + offsetX * gScale + turnShift,
            cy: f.cy + offsetY * gScale + dy,
            sx: sx * turnSx,
            sy: sy,
            wx: f.gaze ? gaze * .92 * follow : 0,
            wy: f.gaze ? Rig.clamp(gazeVertical * .22, -.24, .22) * follow : 0,
            ink: f.ink,
            iris: f.iris,
            irisColor: f.irisColor,
            white: f.white
        }
    }
    return {
        state: state,
        eyes: eyes,
        colors: { ink: spec.ink, white: spec.white || '#ffffff' }
    }
}
