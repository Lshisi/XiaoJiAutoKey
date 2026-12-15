.pragma library
.import "../PetAnatomy.js" as Anatomy
.import "../PetRig.js" as Rig

// 正常模式共享的数学、路径、轨迹、光环与武器挂点辅助原语（不含任何门派硬编码）。

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)) }
function mix(a, b, t) { return a + (b - a) * t }
function approach(rate, dt) { return 1 - Math.exp(-rate * dt) }
function round1(n) { return Math.round(n * 10) / 10 }

function angleApproach(cur, target, alpha) {
    var diff = ((target - cur + 540) % 360) - 180
    return cur + diff * alpha
}

function clX(v) { return clamp(v, Anatomy.normalCanvas.left + 16, Anatomy.normalCanvas.left + Anatomy.normalCanvas.width - 16) }
function clY(v) { return clamp(v, Anatomy.normalCanvas.top + 16, Anatomy.normalCanvas.top + Anatomy.normalCanvas.height - 16) }

function spinFlip(theta) {
    var c = Math.cos(theta)
    return (c >= 0 ? 1 : -1) * (0.56 + 0.44 * Math.abs(c))
}

function glintIntensity(state, time) {
    var gAge = time - state.glintAt
    return gAge >= 0 && gAge < 0.45 ? Math.sin(Math.PI * gAge / 0.45) : 0
}

function handPalmScene(pose, hand) {
    if (!hand || !hand.art) return null
    var r = Rig.rotate(hand.art.palmX || 0, hand.art.palmY || 0, (hand.angle || 0) * Math.PI / 180)
    return {
        x: pose.originX + (hand.x + r.x) * pose.art.scale,
        y: pose.originY + (hand.y + r.y) * pose.art.scale
    }
}

function gripPoint(pose, side, fallbackX, fallbackY) {
    if (!pose || !pose.hands) return { x: fallbackX, y: fallbackY }
    var h = side === 'left' ? (pose.hands.leftHand || pose.hands.left) : (pose.hands.rightHand || pose.hands.right)
    if (!h) return { x: fallbackX, y: fallbackY }
    var p = handPalmScene(pose, h)
    return p ? { x: p.x, y: p.y } : { x: fallbackX, y: fallbackY }
}

function makeHitRect(x, y, pw, ph, angleDeg, scale) {
    var rad = angleDeg * Math.PI / 180
    var cosA = Math.abs(Math.cos(rad)), sinA = Math.abs(Math.sin(rad))
    var bw = pw * scale * cosA + ph * scale * sinA + 28
    var bh = pw * scale * sinA + ph * scale * cosA + 28
    return { x: x - bw * 0.5, y: y - bh * 0.5, w: bw, h: bh }
}

function kitPropParts(kit) {
    if (!kit) return []
    if (kit.propParts && kit.propParts.length) return kit.propParts
    if (!kit.propPart) return []
    var count = kit.propCount || 1
    var out = []
    for (var i = 0; i < count; ++i) out.push(kit.propPart)
    return out
}

// 按躯干和每个挂点计算背饰，单件和双件都返回列表，亮光由各门派动作另行控制。
function backMountedProps(pose, art) {
    var kit = art && art.normalKit
    var parts = kitPropParts(kit)
    if (!parts.length) return []
    var mounts = kit.backMounts || (kit.backMount ? [kit.backMount] : [])
    if (!mounts.length) return []
    var plateDeg = pose.plate ? pose.plate.angle * 180 / Math.PI : 0
    var out = []
    for (var i = 0; i < mounts.length; ++i) {
        var part = parts[Math.min(i, parts.length - 1)]
        var pr = art.rects[part]
        if (!pr) continue
        var pw = pr[2] * art.scale
        var ph = pr[3] * art.scale
        var bm = mounts[i]
        var p = Rig.scene(pose, bm[0], bm[1])
        var ang = bm[2] + plateDeg
        var sy = bm.length > 3 ? bm[3] : 1
        var sc = bm.length > 4 ? bm[4] : 1
        var rad = ang * Math.PI / 180
        var hiltX, hiltY
        if (ph > pw) {
            var tipR = Rig.rotate(-pw * sc * 0.24, -ph * sc * 0.34, rad)
            hiltX = p.x + tipR.x
            hiltY = p.y + tipR.y
        } else {
            hiltX = p.x - Math.cos(rad) * (pw * sc * 0.42)
            hiltY = p.y - Math.sin(rad) * (pw * sc * 0.42)
        }
        out.push({
            visible: true,
            part: part,
            x: p.x,
            y: p.y,
            width: pw,
            height: ph,
            angleDeg: ang,
            scaleX: sc,
            scaleY: sy * sc,
            front: false,
            glint: 0,
            accent: kit.accentLight,
            docked: true,
            hitRect: { x: hiltX - 40, y: hiltY - 42, w: 80, h: 84 }
        })
    }
    return out
}

// 手掌与剑尖都由同一张素材上的像素坐标变换，包含缩放、镜像和转角。
function propOffset(prop, point, size) {
    return Rig.rotate((point[0] / size[0] - .5) * prop.width * prop.scaleX,
                      (point[1] / size[1] - .5) * prop.height * prop.scaleY,
                      prop.angleDeg * Math.PI / 180)
}

// 分段关键帧插值，支持慢蓄力（easeIn）、快出招（snap）、平滑（smooth）与线性（linear）过渡。
function timelineEase(mode, t) {
    if (mode === 'linear') return t
    if (mode === 'easeIn') return t * t
    if (mode === 'snap') return 1 - Math.pow(1 - t, 3)
    return t * t * (3 - 2 * t)
}

// 可选空间关键帧和原平面动作共用时间插值，掌心深度以场景像素计。
function sampleTimeline(keys, phase) {
    var i = 1, end = keys.length - 1
    while (i < end && phase > keys[i].t) ++i
    var a = keys[i - 1], b = keys[i], span = Math.max(1e-4, b.t - a.t)
    var s = clamp((phase - a.t) / span, 0, 1)
    var u = timelineEase(b.ease || 'smooth', s)
    var out = {
        shiftX: mix(a.shiftX || 0, b.shiftX || 0, u),
        tilt: mix(a.tilt || 0, b.tilt || 0, u),
        liftY: mix(a.liftY || 0, b.liftY || 0, u),
        squash: mix(a.squash || 0, b.squash || 0, u),
        gaze: mix(a.gaze || 0, b.gaze || 0, u),
        left: [mix(a.left[0], b.left[0], u), mix(a.left[1], b.left[1], u)],
        right: [mix(a.right[0], b.right[0], u), mix(a.right[1], b.right[1], u)]
    }
    if (a.turn !== undefined || b.turn !== undefined) {
        out.turn = mix(a.turn || 0, b.turn || 0, u)
    }
    if (a.pitch !== undefined || b.pitch !== undefined) {
        out.pitch = mix(a.pitch || 0, b.pitch || 0, u)
        out.roll = mix(a.roll || 0, b.roll || 0, u)
    }
    if (a.left.length > 2 || b.left.length > 2)
        out.left.push(mix(a.left[2] || 0, b.left[2] || 0, u))
    if (a.right.length > 2 || b.right.length > 2)
        out.right.push(mix(a.right[2] || 0, b.right[2] || 0, u))
    if (a.angles && b.angles) {
        out.angles = []
        for (var j = 0; j < a.angles.length; ++j)
            out.angles.push(mix(a.angles[j], b.angles[j], u))
    }
    return out
}

// 在同向的关键帧之间保留速度，只有反向或刻意定格才停下。斜率按实际拍长计算，避免短拍过冲。
function formSlope(prev, cur, next, j, before, after) {
    var a = (cur[j] - prev[j]) / before, b = (next[j] - cur[j]) / after
    return a * b > 0 ? 2 * a * b / (a + b) : 0
}

// 二维肩肘角度关键帧插值（保留末端延迟）。
function formFrame(keys, phase) {
    var i = 1, end = keys.length - 1
    while (i < end && phase > keys[i][0]) ++i
    var a = keys[i - 1], b = keys[i], span = b[0] - a[0]
    var prev = i > 1 ? keys[i - 2] : null
    var next = i < end ? keys[i + 1] : null
    var t = (phase - a[0]) / span, frame = []
    for (var j = 1; j < a.length; ++j) {
        var from = prev ? formSlope(prev, a, b, j, a[0] - prev[0], span) : 0
        var to = next ? formSlope(a, b, next, j, span, next[0] - b[0]) : 0
        var delay = j >= 9 ? .12 : j >= 5 ? .065 : 0
        var u = t - delay * 16 * t * t * (1 - t) * (1 - t)
        frame.push(mix(a[j], b[j], u * u * (3 - 2 * u))
                   + span * u * (1 - u) * ((1 - u) * from - u * to))
    }
    return frame
}

function polylineMetrics(pts) {
    var lens = [0], total = 0
    for (var i = 1; i < pts.length; ++i) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
        lens.push(total)
    }
    return { pts: pts, lens: lens, total: total }
}

function samplePolyline(pts, t) {
    var p0 = pts[0]
    if (pts.length <= 1) {
        var x = round1(p0[0]), y = round1(p0[1])
        return { d: 'M' + x + ' ' + y + 'L' + round1(x + 0.2) + ' ' + y, tipX: x, tipY: y, vx: 1, vy: 0 }
    }
    var m = polylineMetrics(pts)
    if (m.total < 0.1) {
        var rx = round1(p0[0]), ry = round1(p0[1])
        return { d: 'M' + rx + ' ' + ry + 'L' + round1(rx + 0.2) + ' ' + ry, tipX: rx, tipY: ry, vx: 1, vy: 0 }
    }
    var u = clamp(t, 0, 1)
    if (u <= 0) {
        var dx0 = pts[1][0] - p0[0], dy0 = pts[1][1] - p0[1], l0 = Math.hypot(dx0, dy0) || 1
        return { d: '', tipX: p0[0], tipY: p0[1], vx: dx0 / l0, vy: dy0 / l0 }
    }
    var targetLen = m.total * u
    var parts = ['M' + round1(p0[0]) + ' ' + round1(p0[1])]
    var tipX = p0[0], tipY = p0[1], vx = 1, vy = 0
    for (var i = 1; i < pts.length; ++i) {
        var a = pts[i - 1], b = pts[i]
        var segLen = m.lens[i] - m.lens[i - 1]
        var dx = b[0] - a[0], dy = b[1] - a[1], n = segLen || 1
        vx = dx / n; vy = dy / n
        if (m.lens[i] <= targetLen + 0.01) {
            parts.push('L' + round1(b[0]) + ' ' + round1(b[1]))
            tipX = b[0]; tipY = b[1]
        } else {
            var frac = segLen > 0 ? clamp((targetLen - m.lens[i - 1]) / segLen, 0, 1) : 1
            tipX = a[0] + dx * frac
            tipY = a[1] + dy * frac
            parts.push('L' + round1(tipX) + ' ' + round1(tipY))
            break
        }
    }
    return { d: parts.join(''), tipX: tipX, tipY: tipY, vx: vx, vy: vy }
}

function pointsToPath(pts) {
    if (!pts || pts.length < 2) return ''
    var parts = ['M' + round1(pts[0][0]) + ' ' + round1(pts[0][1])]
    for (var i = 1; i < pts.length; ++i) parts.push('L' + round1(pts[i][0]) + ' ' + round1(pts[i][1]))
    return parts.join('')
}

function pointsToSmoothPath(pts) {
    if (!pts || pts.length < 2) return ''
    if (pts.length === 2) return pointsToPath(pts)
    var parts = ['M' + round1(pts[0][0]) + ' ' + round1(pts[0][1])]
    for (var i = 1; i < pts.length - 1; ++i) {
        var mx = round1((pts[i][0] + pts[i + 1][0]) * 0.5)
        var my = round1((pts[i][1] + pts[i + 1][1]) * 0.5)
        parts.push('Q' + round1(pts[i][0]) + ' ' + round1(pts[i][1]) + ' ' + mx + ' ' + my)
    }
    var last = pts[pts.length - 1]
    parts.push('L' + round1(last[0]) + ' ' + round1(last[1]))
    return parts.join('')
}

function blossomClusterPts(cx, cy, r) {
    var out = []
    for (var k = 0; k <= 5; ++k) {
        var th = -Math.PI / 2 + (k * 2) * (Math.PI * 2 / 5)
        out.push([round1(cx + Math.cos(th) * r), round1(cy + Math.sin(th) * r)])
    }
    return out
}

function crescentArcPts(cx, cy, rx, ry, a0, a1, n) {
    var out = []
    for (var i = 0; i <= n; ++i) {
        var th = a0 + (a1 - a0) * (i / n)
        out.push([cx + Math.cos(th) * rx, cy + Math.sin(th) * ry])
    }
    return out
}

function tagFront(strokes, from) {
    for (var i = from; i < strokes.length; ++i) strokes[i].front = true
}

function pushSlashArc(strokes, pts, outerCol, innerCol, outerW, innerW, op) {
    if (!pts || !pts.length) return
    var cpts = []
    for (var i = 0; i < pts.length; ++i) cpts.push([clX(pts[i][0]), clY(pts[i][1])])
    var d = pointsToSmoothPath(cpts)
    if (!d || op <= 0.01) return
    strokes.push({ d: d, color: outerCol, width: outerW, opacity: op * 0.50 })
    strokes.push({ d: d, color: innerCol, width: innerW, opacity: op * 0.92 })
}

// 围绕真实握点画轻盈锐利的外缘剑气风弧：薄刃渐宽、不遮挡角色正脸，用来呼应像素涂抹帧。
function pushSwordSmear(strokes, cx, cy, rxOut, ryOut, rxIn, ryIn, aStart, aEnd, outerCol, fillCol, coreCol, op) {
    if (!strokes || strokes.length >= 21 || op <= 0.02) return
    var steps = 14
    var outer = [], inner = [], lead = []
    for (var i = 0; i <= steps; ++i) {
        var u = i / steps
        var th = mix(aStart, aEnd, u)
        var cs = Math.cos(th), sn = Math.sin(th)
        // 保持纤薄锐利的月牙弧带，尾端尖收、前锋高亮，绝不鼓成挡脸的大扇面。
        var widthEnv = Math.sin(Math.pow(u, .82) * Math.PI * .92)
        var rOx = rxOut, rOy = ryOut
        var rIx = mix(rxOut, rxIn, widthEnv)
        var rIy = mix(ryOut, ryIn, widthEnv)
        outer.push([clX(cx + cs * rOx), clY(cy + sn * rOy)])
        inner.push([clX(cx + cs * rIx), clY(cy + sn * rIy)])
        if (u >= .30) {
            var rLx = mix(rOx, rIx, .22), rLy = mix(rOy, rIy, .22)
            lead.push([clX(cx + cs * rLx), clY(cy + sn * rLy)])
        }
    }
    var poly = pointsToPath(outer.concat(inner.reverse())) + 'Z'
    strokes.push({ d: poly, color: outerCol, width: 1.5, fill: fillCol, fillOpacity: .32, opacity: op * .85 })
    if (lead.length >= 2 && strokes.length < 23) {
        strokes.push({ d: pointsToSmoothPath(lead), color: coreCol, width: 3.4, opacity: op * .95 })
    }
}

// 触地/命中顿帧微震：高幅高频衰减横震配合压缩回弹，强化重兵器砸实感。
function hitstopOffset(phase, tImpact, duration, ampX, ampSq) {
    if (phase < tImpact || phase >= tImpact + duration) return null
    var u = (phase - tImpact) / duration
    var decay = Math.pow(1 - u, 1.55)
    return {
        shiftX: Math.sin((phase - tImpact) * 340) * ampX * decay,
        squash: ampSq * decay * (.45 + .55 * Math.abs(Math.sin((phase - tImpact) * 190)))
    }
}

function parseFillSpec(fillCol) {
    if (!fillCol) return { fill: '', fillOpacity: 1 }
    var m = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i.exec(fillCol)
    if (m) {
        var hx = function(v) { return ('0' + Math.max(0, Math.min(255, +v)).toString(16)).slice(-2) }
        return { fill: '#' + hx(m[1]) + hx(m[2]) + hx(m[3]), fillOpacity: parseFloat(m[4]) }
    }
    return { fill: fillCol, fillOpacity: 1 }
}

function pushRing(strokes, cx, cy, rx, ry, col, hiCol, w, op, fillCol) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var pts = []
    for (var i = 0; i <= 16; ++i) {
        var th = (i / 16) * Math.PI * 2
        pts.push([clX(cx + Math.cos(th) * rx), clY(cy + Math.sin(th) * ry)])
    }
    var d = pointsToSmoothPath(pts)
    if (!d) return
    var fs = parseFillSpec(fillCol)
    strokes.push({ d: d, color: col, fill: fs.fill, fillOpacity: fs.fillOpacity, width: w, opacity: op })
    if (hiCol && strokes.length < 24) {
        strokes.push({ d: d, color: hiCol, fill: '', width: Math.max(1.6, w * 0.34), opacity: Math.min(1, op * 1.15) })
    }
}

function pushStarburst(strokes, cx, cy, rOuter, rInner, numPts, rot, col, w, op, fillCol) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var d = ''
    var tot = numPts * 2
    for (var i = 0; i < tot; ++i) {
        var r = (i % 2 === 0) ? rOuter : rInner
        var a = rot + (i / tot) * Math.PI * 2
        var px = clX(cx + Math.cos(a) * r).toFixed(1)
        var py = clY(cy + Math.sin(a) * r).toFixed(1)
        d += (i === 0 ? 'M' : 'L') + px + ' ' + py
    }
    d += 'Z'
    var fs = parseFillSpec(fillCol)
    strokes.push({ d: d, color: col, fill: fs.fill, fillOpacity: fs.fillOpacity, width: w, opacity: op })
}

function pushBeam(strokes, x0, y0, x1, y1, col, coreCol, w, op) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var d = 'M' + clX(x0).toFixed(1) + ' ' + clY(y0).toFixed(1) + 'L' + clX(x1).toFixed(1) + ' ' + clY(y1).toFixed(1)
    strokes.push({ d: d, color: col, width: w, opacity: op })
    if (coreCol && strokes.length < 24) {
        strokes.push({ d: d, color: coreCol, width: Math.max(1.8, w * 0.36), opacity: Math.min(1, op * 1.15) })
    }
}

function pushSpiralArc(strokes, cx, cy, rx, ry, a0, a1, col, hiCol, w, op) {
    if (!strokes || strokes.length >= 22 || op <= 0.02) return
    var pts = crescentArcPts(cx, cy, rx, ry, a0, a1, 14)
    for (var i = 0; i < pts.length; ++i) {
        pts[i][0] = clX(pts[i][0])
        pts[i][1] = clY(pts[i][1])
    }
    var d = pointsToSmoothPath(pts)
    if (!d) return
    strokes.push({ d: d, color: col, width: w, opacity: op })
    if (hiCol && strokes.length < 24) {
        strokes.push({ d: d, color: hiCol, width: Math.max(1.8, w * 0.34), opacity: Math.min(1, op * 1.15) })
    }
}

// 用实际末端的短时轨迹画不对称拖尾。笔锋留出飞白，双剑各有颜色，快扫才点亮最前端。
function traceTip(history, tip, time, strokes, color, light, strength, ink) {
    var prev = history[history.length - 1]
    if (prev && (time - prev[2] > .14 || Math.hypot(tip.x - prev[0], tip.y - prev[1]) > 108))
        history.length = 0
    while (history.length && (history.length >= 11 || time - history[0][2] > .18)) history.shift()
    if (!history.length || Math.hypot(tip.x - prev[0], tip.y - prev[1]) > 1.6)
        history.push([tip.x, tip.y, time])
    if (history.length < 2) return
    var last = history.length - 1, end = history[last]
    var distance = Math.hypot(end[0] - history[0][0], end[1] - history[0][1])
    var power = strength * Rig.smooth(4, 52, distance) * (1 - Rig.smooth(.015, .15, time - end[2]))
    if (power < .02) return
    var edge = [], inner = [], thread = []
    for (var i = 0; i <= last; ++i) {
        var a = history[Math.max(0, i - 1)], b = history[Math.min(last, i + 1)]
        var tx = b[0] - a[0], ty = b[1] - a[1], length = Math.hypot(tx, ty) || 1
        var u = i / last, p = history[i]
        var width = (ink ? 12 : 5.2) * Math.sin(u * Math.PI * .84) * (.58 + power)
        var nx = -ty / length * width, ny = tx / length * width
        edge.push([p[0] + nx, p[1] + ny])
        inner.push([p[0] - .48 * nx, p[1] - .48 * ny])
        thread.push([p[0] + .57 * nx, p[1] + .57 * ny])
    }
    var ribbon = pointsToPath(edge.concat(inner.reverse())) + 'Z'
    strokes.push({ d: ribbon, width: 0, fill: ink ? '#352343' : color, opacity: (ink ? .56 : .34) * power })
    strokes.push({ d: pointsToSmoothPath(history), width: ink ? 6.5 : 3.4, color: color, opacity: (ink ? .84 : .68) * power })
    strokes.push({ d: pointsToSmoothPath(thread.slice(Math.floor(last * .38))),
                   width: ink ? 1.9 : 1.6, color: light, opacity: power })
    pushStarburst(strokes, tip.x, tip.y, 8 + power * 7, 2.5, 4, .2, light, 1.2, power, light)
}

// 起落只取实际接触处的一帧。之后图形留在原地展开，手臂收回时不会把落点拖走。
function contactFlash(mark, time, plan, kit, style) {
    if (!mark) return
    var kind = style && style.kind ? style.kind : 'wave'
    var duration = (style && style.duration) ? style.duration : (plan.loop ? .28 : .43)
    var age = (time - mark.time) / duration
    if (age < 0 || age >= 1) return
    var spread = 1 - Math.pow(1 - age, 3)
    var alpha = (plan.loop ? .58 : .88) * (1 - Rig.smooth(.27, 1, age))
    var x = mark.x, y = mark.y, strokes = plan.strokes
    if (kind === 'wave') {
        var radius = 24 + spread * 88
        for (var i = 0; i < 2; ++i) {
            var start = i * Math.PI + .25 + age * 1.15
            pushSpiralArc(strokes, x, y, radius, radius * .18, start, start + 2.35 * (1 - age),
                          kit.accent, kit.accentLight, 6 - age * 3, alpha)
        }
    } else {
        var ink = kind === 'ink', path = '', count = ink ? 5 : 4
        for (var j = 0; j < count; ++j) {
            var angle = ink ? j * 2 * Math.PI / 5 - 1.3 + .4 * age : [-2.53, -.61, .82, 2.32][j]
            var size = (ink ? 43 : j < 2 ? 56 : 36) * (.25 + .75 * spread) * (plan.loop ? .58 : 1)
            var vx = Math.cos(angle) * size, vy = Math.sin(angle) * size
            var width = (ink ? .38 : .47) * (1 - age * .72)
            var sx = round1(x + vx * age * .6), sy = round1(y + vy * age * .6)
            path += 'M' + sx + ' ' + sy + 'Q' + round1(x + .75 * vx - vy * width) + ' ' + round1(y + .75 * vy + vx * width)
                    + ' ' + round1(x + vx) + ' ' + round1(y + vy)
                    + 'Q' + round1(x + .7 * vx + vy * width) + ' ' + round1(y + .7 * vy - vx * width) + ' ' + sx + ' ' + sy + 'Z'
        }
        strokes.push({ d: path, color: ink ? '#633b78' : kit.accent, width: 2.7, fill: ink ? '#c6a3eb' : '#ffc6e4',
                       fillOpacity: .43, opacity: alpha })
    }
    pushStarburst(strokes, x, y, 5 + 18 * (1 - age), 3, 4, .25, kit.accentLight, 1.4, alpha, kit.accentLight)
}

// 踏剑流风：随踏剑角度和脚下位置改变，离手与接剑时逐渐缩短。
function flightWind(plan, prop, kit) {
    var ride = Rig.smooth(.38, .94, plan.flight)
    if (ride <= .01) return
    var angle = prop.angleDeg * Math.PI / 180
    for (var i = 0; i < 2; ++i) {
        var pts = [], span = (i ? 130 : 172) * ride
        for (var j = 0; j <= 6; ++j) {
            var u = j / 6, wave = Math.sin(plan.phase * 27 - 5 * u + i) * (4 + 5 * u)
            var offset = Rig.rotate(38 - span * u, 13 + i * 8 + wave * u, angle)
            pts.push([prop.x + offset.x, prop.y + offset.y])
        }
        pushSlashArc(plan.strokes, pts, kit.accent, kit.accentLight, i ? 5 : 8, 2, ride * (i ? .34 : .55))
    }
}

// 取两段实际剑身的交点。只有交剑才触发花瓣，剑身平行或仅延长线相交时不触发。
function bladeCross(a, b) {
    var ax = a.tip.x - a.grip.x, ay = a.tip.y - a.grip.y
    var bx = b.tip.x - b.grip.x, by = b.tip.y - b.grip.y
    var dx = b.grip.x - a.grip.x, dy = b.grip.y - a.grip.y
    var det = ax * by - ay * bx
    if (Math.abs(det) < .01) return null
    var u = (dx * by - dy * bx) / det, v = (dx * ay - dy * ax) / det
    if (u < 0 || u > 1 || v < 0 || v > 1) return null
    return { x: a.grip.x + ax * u, y: a.grip.y + ay * u }
}

// 太极阴阳鱼由两段反向半圆组成。合掌时立在掌间，送气时沿弧线落到地面并压成椭圆。
function drawTaiji(strokes, x, y, r, flat, turn, alpha) {
    if (alpha <= .02) return
    var c = Math.cos(turn), s = Math.sin(turn)
    function point(u, v) {
        return [x + r * (u * c - v * s), y + r * flat * (u * s + v * c)]
    }
    var border = [], wave = []
    for (var i = 0; i <= 18; ++i) {
        var t = i * Math.PI / 18
        border.push(point(Math.sin(t), -Math.cos(t)))
        wave.push(point(.5 * Math.sin(2 * t), (i <= 9 ? 1 : -1) * (.5 + .5 * Math.cos(2 * t))))
    }
    pushRing(strokes, x, y, r, r * flat, '#61d5fa', '#eeffff', 4, alpha, 'rgba(113,224,236,0.36)')
    strokes.push({ d: pointsToPath(border.concat(wave)) + 'Z', width: 0, fill: '#2764af', opacity: alpha * .75 })
    strokes.push({ d: pointsToSmoothPath(wave), width: 2, color: '#e2ffff', opacity: alpha })
    for (var k = -1; k <= 1; k += 2) {
        var dot = point(0, .5 * k)
        var color = k === 1 ? '#edffff' : '#255a99'
        pushRing(strokes, dot[0], dot[1], r * .12, r * .12 * flat, color, '', 1, alpha, color)
    }
}
