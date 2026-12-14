.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "brush.js" as Brush

// 万花招牌三：玉石俱焚（花间游三毒连印，重笔劈地瞬间三印齐爆玉碎花飞）。

var keys = [
    [0, 0, 0, 0, 0, -5, 130, 6, 118, 345],
    [.08, -4, -.025, 0, .06, -8, 114, 12, 114, 328],
    [.17, -14, -.08, 4, .06, -24, 100, 20, 112, 302],
    [.29, 24, .11, 18, -.03, -68, 106, -48, 96, 364],
    [.41, -2, -.02, 46, -.07, -100, 96, -40, 104, 386],
    [.47, 0, -.01, 48, -.05, -106, 98, -46, 102, 394],
    [.56, -8, -.085, 0, .18, 14, 100, -20, 102, 226],
    [.70, -6, -.055, 0, .10, 10, 106, -14, 108, 234],
    [.82, 4, .03, 8, -.02, -26, 110, -4, 112, 294],
    [.91, 2, .01, 0, .03, -14, 124, 4, 116, 332],
    [1, 0, 0, 0, 0, -5, 130, 6, 118, 350]
]

function drawJadeBurst(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 8
    var seals = [
        { x: cx - 146, y: ground - 216, at: .11, stroke: '#622b96', fill: '#d6acff', core: '#f9f0ff', spin: 1 },
        { x: cx + 146, y: ground - 220, at: .23, stroke: '#1c7c74', fill: '#8ef5e2', core: '#eafffb', spin: -1 },
        { x: cx,       y: ground - 348, at: .35, stroke: '#a02c66', fill: '#ffadd4', core: '#ffe27a', spin: 1 }
    ]
    var detAt = .54
    if (p < detAt) {
        for (var i = 0; i < seals.length; ++i) {
            var sl = seals[i]
            if (p < sl.at) continue
            var age = Kit.clamp((p - sl.at) / .055, 0, 1)
            var pop = 1 + .28 * Math.sin(Math.PI * age)
            var r = 24.5 * (.38 + .62 * age) * pop
            var rot = (p - sl.at) * 3.8 * sl.spin
            var d = ''
            for (var s = 0; s < 16; ++s) {
                var a0 = s * Math.PI * 2 / 16
                d += (s === 0 ? 'M' : 'L') + Kit.round1(sl.x + Math.cos(a0) * (r * 1.18)) + ' ' + Kit.round1(sl.y + Math.sin(a0) * (r * 1.18))
            }
            d += 'Z'
            for (var k = 0; k < 4; ++k) {
                var ka = rot + k * Math.PI * .5
                var vx = Math.cos(ka) * r, vy = Math.sin(ka) * r
                d += 'M' + Kit.round1(sl.x) + ' ' + Kit.round1(sl.y)
                    + 'Q' + Kit.round1(sl.x + .5 * vx - .36 * vy) + ' ' + Kit.round1(sl.y + .5 * vy + .36 * vx)
                    + ' ' + Kit.round1(sl.x + vx) + ' ' + Kit.round1(sl.y + vy)
                    + 'Q' + Kit.round1(sl.x + .5 * vx + .36 * vy) + ' ' + Kit.round1(sl.y + .5 * vy - .36 * vx)
                    + ' ' + Kit.round1(sl.x) + ' ' + Kit.round1(sl.y) + 'Z'
            }
            out.push({ d: d, color: sl.stroke, width: 2.4, fill: sl.fill, fillOpacity: .78, opacity: .96 * age })
            var cr = 7.2 * pop
            var cd = 'M' + Kit.round1(sl.x - cr) + ' ' + Kit.round1(sl.y) + 'L' + Kit.round1(sl.x) + ' ' + Kit.round1(sl.y - cr)
                + 'L' + Kit.round1(sl.x + cr) + ' ' + Kit.round1(sl.y) + 'L' + Kit.round1(sl.x) + ' ' + Kit.round1(sl.y + cr) + 'Z'
            out.push({ d: cd, color: '#ffffff', width: 1.6, fill: sl.core, fillOpacity: .98, opacity: .98 * age })
        }
        if (p >= .37) {
            var linkA = Rig.smooth(.37, .43, p) * (.62 + .38 * Math.sin((p - .37) * 34))
            var tri = 'M' + Kit.round1(seals[0].x) + ' ' + Kit.round1(seals[0].y)
                + 'L' + Kit.round1(seals[1].x) + ' ' + Kit.round1(seals[1].y)
                + 'L' + Kit.round1(seals[2].x) + ' ' + Kit.round1(seals[2].y) + 'Z'
            out.push({ d: tri, color: '#f6dcff', width: 2.6, opacity: linkA * .88 })
        }
        return
    }
    var u = Kit.clamp((p - detAt) / .38, 0, 1)
    var fade = 1 - Rig.smooth(.56, 1, u)
    if (fade <= .01) return
    var burst = 1 - Math.pow(1 - u, 3)
    var rOut = 42 + 144 * burst
    var rIn = 26 + 104 * burst
    Kit.pushRing(out, cx, ground, rOut, rOut * .20, '#8d52d6', '#fff2d6', 5.5 - 2.4 * u, fade * .90, 'rgba(154,92,232,0.18)')
    Kit.pushRing(out, cx, ground, rIn, rIn * .18, '#58d9c0', '', 2.8 - 1.2 * u, fade * .82)
    var waveFade = fade * (1 - Rig.smooth(.38, .85, u))
    if (waveFade > .02) {
        var wFill = '', wEdge = ''
        var span = 62 + 106 * burst, h = 58 + 74 * Math.sin(Math.PI * Kit.clamp(u * 1.35, 0, 1))
        for (var side = -1; side <= 1; side += 2) {
            var bx = cx + side * (26 + 32 * burst)
            var tx = cx + side * (span + 18)
            var ty = ground - h
            wFill += 'M' + Kit.round1(bx) + ' ' + Kit.round1(ground)
                + 'Q' + Kit.round1(bx + side * 44) + ' ' + Kit.round1(ground - h * .45) + ' ' + Kit.round1(tx) + ' ' + Kit.round1(ty)
                + 'Q' + Kit.round1(tx - side * 26) + ' ' + Kit.round1(ground - h * .28) + ' ' + Kit.round1(bx + side * 14) + ' ' + Kit.round1(ground) + 'Z'
            wEdge += 'M' + Kit.round1(bx) + ' ' + Kit.round1(ground - 4)
                + 'Q' + Kit.round1(bx + side * 44) + ' ' + Kit.round1(ground - h * .48) + ' ' + Kit.round1(tx) + ' ' + Kit.round1(ty)
        }
        out.push({ d: wFill, color: '#4d2278', width: 2.0, fill: '#9f6be6', fillOpacity: .58, opacity: waveFade })
        out.push({ d: wEdge, color: '#ffe8a8', width: 2.4, opacity: waveFade * .92 })
    }
    var flash = ''
    for (var j = 0; j < seals.length; ++j) {
        var b = seals[j]
        var bd = ''
        var baseDist = 6 + 38 * burst
        var petalLen = (26 + 22 * burst) * (1 - .42 * u)
        var shardDist = 20 + 62 * burst
        var shardR = 7.5 * (1 - .52 * u)
        for (var m = 0; m < 5; ++m) {
            var ma = m * Math.PI * 2 / 5 + j * .45 + u * .55 * b.spin
            var ca = Math.cos(ma), sa = Math.sin(ma)
            var sx = b.x + ca * baseDist, sy = b.y + sa * baseDist
            var vx = ca * petalLen, vy = sa * petalLen
            var pw = .42 * (1 - .45 * u)
            bd += 'M' + Kit.round1(sx) + ' ' + Kit.round1(sy)
                + 'Q' + Kit.round1(sx + .55 * vx - vy * pw) + ' ' + Kit.round1(sy + .55 * vy + vx * pw)
                + ' ' + Kit.round1(sx + vx) + ' ' + Kit.round1(sy + vy)
                + 'Q' + Kit.round1(sx + .55 * vx + vy * pw) + ' ' + Kit.round1(sy + .55 * vy - vx * pw)
                + ' ' + Kit.round1(sx) + ' ' + Kit.round1(sy) + 'Z'
            var rx = b.x + Math.cos(ma + .31) * shardDist, ry = b.y + Math.sin(ma + .31) * shardDist
            bd += 'M' + Kit.round1(rx - shardR) + ' ' + Kit.round1(ry) + 'L' + Kit.round1(rx) + ' ' + Kit.round1(ry - shardR)
                + 'L' + Kit.round1(rx + shardR) + ' ' + Kit.round1(ry) + 'L' + Kit.round1(rx) + ' ' + Kit.round1(ry + shardR) + 'Z'
        }
        out.push({ d: bd, color: b.stroke, width: 2.1, fill: b.fill, fillOpacity: .82, opacity: fade })
        var sr = (22 + 16 * (1 - u)) * (1 - u * .65)
        for (var q = 0; q < 4; ++q) {
            var qa = q * Math.PI * .25 + .2
            flash += 'M' + Kit.round1(b.x - Math.cos(qa) * sr) + ' ' + Kit.round1(b.y - Math.sin(qa) * sr)
                + 'L' + Kit.round1(b.x + Math.cos(qa) * sr) + ' ' + Kit.round1(b.y + Math.sin(qa) * sr)
        }
    }
    out.push({ d: flash, color: '#fff4d2', width: 2.6 - 1.2 * u, opacity: fade * (1 - .35 * u) })
    if (!state.signatureBloomDone) {
        state.signatureBloomDone = true
        state.spawnDust(cx, Anatomy.normalScene.groundY, time)
        var burstColors = ['#b48ae6', '#58e0c8', '#ff9ec8', '#ffe27a']
        for (var bi = 0; bi < seals.length; ++bi) {
            for (var bk = 0; bk < 4; ++bk) {
                var th = (bk / 4) * Math.PI * 2 + bi * .5
                state.spawn({
                    kind: bk % 2 === 0 ? 'star' : 'diamond',
                    x: seals[bi].x + Math.cos(th) * 8,
                    y: seals[bi].y + Math.sin(th) * 8,
                    vx: Math.cos(th) * (54 + bi * 8),
                    vy: Math.sin(th) * 44 - 16,
                    size: 3.2,
                    born: time,
                    life: .78,
                    color: burstColors[(bi + bk) % burstColors.length],
                    accent: '#ffffff'
                })
            }
        }
    }
}

var skill = {
    name: '玉石俱焚',
    customEffect: true,
    happyEye: function(p) { return p >= .81 && p < .94 },
    gazeFocus: function(leftPose, rightPose) { return (leftPose[0] + rightPose[0]) / 90 },
    plan: function(ctx) { Brush.planBrushKeys(keys, ctx) },
    onStep: function(ctx) {
        drawJadeBurst(ctx.state, ctx.plan, ctx.cx, ctx.time)
        if (ctx.plan.weight >= .97 && ctx.plan.phase >= .545 && !ctx.state.contactMark) {
            var tip = ctx.props[0].tip
            ctx.state.contactMark = { x: tip.x, y: tip.y, time: ctx.time }
        }
    }
}
