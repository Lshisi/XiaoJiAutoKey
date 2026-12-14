.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "brush.js" as Brush

// 万花招牌二：春泥护花（离经易道空手结印，双掌撑开紫翠护花穹顶与五瓣春花）。

var keys = [
    [0, 0, 0, 0, 0, -5, 130, 6, 118, 127],
    [.16, 0, 0, 0, .095, 34, 122, 30, 120, 127],
    [.27, 0, -.01, 2, .07, 30, 122, 26, 120, 127],
    [.45, 0, 0, 28, -.05, -52, 98, -52, 98, 127],
    [.58, -8, -.045, 33, -.04, -64, 100, -40, 104, 127],
    [.70, 8, .045, 31, -.03, -40, 104, -64, 100, 127],
    [.83, 0, 0, 0, .10, -18, 108, -18, 108, 127],
    [.92, 0, 0, 0, .05, -10, 120, -4, 114, 127],
    [1, 0, 0, 0, 0, -5, 130, 6, 118, 127]
]

function drawSpringMud(state, plan, left, right, time, kit) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 8
    var cx = Anatomy.normalScene.centerX
    var fade = Rig.smooth(.10, .24, p) * (1 - Rig.smooth(.87, .99, p))
    if (fade <= .01) return
    var spread = Rig.smooth(.24, .54, p)
    var pulse = Math.sin(Math.PI * Rig.smooth(.44, .70, p))
    var radius = 58 + 94 * spread + 12 * pulse
    Kit.pushRing(out, cx, ground, radius, radius * .20, kit.accent, '#f5e8ff', 4.8, fade * .86, 'rgba(180,138,230,0.22)')
    Kit.pushRing(out, cx, ground, radius * .66, radius * .14, '#7cd6b0', '', 2.4, fade * .80)
    var floorLotus = ''
    for (var f = 0; f < 6; ++f) {
        var fa = p * .9 + f * Math.PI / 3
        var flx = Math.cos(fa) * radius * .72, fly = Math.sin(fa) * radius * .15
        var fpx = -Math.sin(fa) * radius * .16, fpy = Math.cos(fa) * radius * .036
        floorLotus += 'M' + Kit.round1(cx) + ' ' + Kit.round1(ground)
            + 'Q' + Kit.round1(cx + flx * .55 + fpx) + ' ' + Kit.round1(ground + fly * .55 + fpy)
            + ' ' + Kit.round1(cx + flx) + ' ' + Kit.round1(ground + fly)
            + 'Q' + Kit.round1(cx + flx * .55 - fpx) + ' ' + Kit.round1(ground + fly * .55 - fpy)
            + ' ' + Kit.round1(cx) + ' ' + Kit.round1(ground) + 'Z'
    }
    out.push({ d: floorLotus, color: '#9de5c7', width: 1.6, fill: '#b88ef0', fillOpacity: .26, opacity: fade * spread })
    var energy = fade * (1 - Rig.smooth(.78, .92, p))
    var send = Rig.smooth(.22, .46, p)
    var mx = (left.x + right.x) * .5, my = (left.y + right.y) * .5
    for (var i = 0; i < 2; ++i) {
        var palm = i ? right : left, side = i ? 1 : -1
        var endX = Kit.mix(mx, cx + side * radius, send), endY = Kit.mix(my + 16, ground, send)
        if (energy > .02) {
            Kit.pushSlashArc(out, [[palm.x, palm.y], [palm.x + side * 24 * send, palm.y + 34],
                [endX + side * 22 * send, endY - 18], [endX, endY]], '#8ee0be', '#f7ecff', 5.4, 1.8, energy * .74)
            Kit.pushStarburst(out, palm.x, palm.y - 3, 10 + 5 * pulse, 3.2, 4, p * 2.5, '#f2dcff', 1.7, energy, '#8ef0ca')
        }
    }
    var sweep = Rig.smooth(.28, .54, p)
    var top = ground - 332 + 12 * pulse
    if (sweep > .02) {
        for (var sign = -1; sign <= 1; sign += 2) {
            var arc = []
            for (var j = 0; j <= 14; ++j) {
                var a = sweep * j * Math.PI / 28
                arc.push([cx + sign * radius * Math.cos(a), Kit.mix(ground, top, Math.sin(a))])
            }
            Kit.pushSlashArc(out, arc, '#a67de0', '#e9fff4', 8.5 + 3.5 * pulse, 2.3, fade * .76)
        }
        var crownAlpha = fade * Rig.smooth(.48, .58, p)
        if (crownAlpha > .02)
            Kit.pushStarburst(out, cx, top, 14 + 7 * pulse, 3.8, 5, p * 1.5, '#8fe2be', 1.8, crownAlpha, '#fff7e6')
    }
    var petals = '', cores = ''
    var orbRx = 160 + 8 * pulse, orbRy = 148 + 6 * pulse, orbY = ground - 166
    var bloom = Rig.smooth(.24, .44, p)
    for (var k = 0; k < 5; ++k) {
        var th = p * 2.9 + k * Math.PI * 2 / 5 - Math.PI / 2
        var fx = cx + orbRx * Math.cos(th)
        var fy = orbY + orbRy * Math.sin(th)
        var r = (19.0 + 5.0 * pulse) * (.40 + .60 * bloom)
        for (var q = 0; q < 5; ++q) {
            var ang = th + q * Math.PI * 2 / 5
            var vx = Math.cos(ang) * r, vy = Math.sin(ang) * r
            petals += 'M' + Kit.round1(fx) + ' ' + Kit.round1(fy)
                + 'Q' + Kit.round1(fx + .55 * vx - .44 * vy) + ' ' + Kit.round1(fy + .55 * vy + .44 * vx)
                + ' ' + Kit.round1(fx + vx) + ' ' + Kit.round1(fy + vy)
                + 'Q' + Kit.round1(fx + .55 * vx + .44 * vy) + ' ' + Kit.round1(fy + .55 * vy - .44 * vx)
                + ' ' + Kit.round1(fx) + ' ' + Kit.round1(fy) + 'Z'
        }
        var cr = 4.6 + 1.4 * pulse
        cores += 'M' + Kit.round1(fx - cr) + ' ' + Kit.round1(fy) + 'L' + Kit.round1(fx) + ' ' + Kit.round1(fy - cr)
            + 'L' + Kit.round1(fx + cr) + ' ' + Kit.round1(fy) + 'L' + Kit.round1(fx) + ' ' + Kit.round1(fy + cr) + 'Z'
    }
    out.push({ d: petals, color: '#6b3e86', width: 2.2, fill: '#f0ceff', fillOpacity: .90, opacity: fade * bloom })
    out.push({ d: cores, color: '#fff8de', width: 1.6, fill: '#ffd966', fillOpacity: .98, opacity: fade * bloom })
    if (p >= .45 && !state.signatureBloomDone) {
        state.signatureBloomDone = true
        state.spawnBurst(cx, ground - 160, time, Brush.inkBloom)
    }
}

var skill = {
    name: '春泥护花',
    palms: true,
    happyEye: function(p) { return p >= .81 && p < .94 },
    gazeFocus: function() { return 0 },
    plan: function(ctx) { Brush.planBrushKeys(keys, ctx) },
    onStep: function(ctx) {
        var left = Kit.handPalmScene(ctx.pose, ctx.pose.hands.leftHand)
        var right = Kit.handPalmScene(ctx.pose, ctx.pose.hands.rightHand)
        drawSpringMud(ctx.state, ctx.plan, left, right, ctx.time, ctx.kit)
    }
}
