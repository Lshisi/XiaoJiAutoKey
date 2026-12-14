.pragma library
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 七秀招牌二：回雪飘摇（空掌三次托掌绽花瓣与雪光弧带）。

function drawSnow(plan, left, right, kit) {
    var p = plan.phase, out = plan.strokes
    var x = (left.x + right.x) * .5, y = (left.y + right.y) * .5 - 9
    var fade = Rig.smooth(.115, .25, p) * (1 - Rig.smooth(.84, .985, p))
    var times = [.285, .532, .808], pulse = 0
    for (var i = 0; i < times.length; ++i) {
        var age = (p - times[i]) / .174
        pulse += 1 - Rig.smooth(0, .095, Math.abs(p - times[i]))
        if (age < 0 || age >= 1) continue
        var r = 12 + (i === 2 ? 142 : 92) * (1 - (1 - age) * (1 - age))
        Kit.pushRing(out, x, y + 6 + age * 33, r, r * .3, kit.accent, '#fff5ff', 6, (1 - age) * .72)
    }
    for (var side = -1; side <= 1; side += 2) {
        var hand = side === 1 ? right : left
        var end = x + side * (123 + pulse * 28)
        var arch = [[hand.x, hand.y], [end, y + 100], [end + side * 43, y + 15],
                    [end + side * 22, y - 31], [end, y - 54 - 15 * pulse]]
        Kit.pushSlashArc(out, arch, kit.accent, '#fff4fc', 9, 2.4, fade * (.57 + .3 * pulse))
        for (var j = 0; j < 3; ++j) {
            var t = (1 + p * 2.4 + j / 3 + side * .09) % 1
            var sx = end + side * 24 * Math.sin(t * 4.4)
            var sy = y + 30 - t * 148
            Kit.pushStarburst(out, sx, sy, 7 + 4 * pulse, 2.3, 6, t, '#ffdcfa', 1.3,
                              Math.sin(t * Math.PI) * fade, '#fffafa')
        }
    }
    var petals = '', size = 16 + 16 * pulse + 14 * Rig.smooth(.71, .835, p)
    y += 34 * Rig.smooth(.73, .81, p)
    for (var k = 0; k < 6; ++k) {
        var angle = p * 1.8 + k * Math.PI / 3
        var dx = size * Math.cos(angle), dy = size * Math.sin(angle)
        petals += 'M' + Kit.round1(x) + ' ' + Kit.round1(y)
                + 'Q' + Kit.round1(x + .55 * dx - .48 * dy) + ' ' + Kit.round1(y + .55 * dy + .48 * dx)
                + ' ' + Kit.round1(x + dx) + ' ' + Kit.round1(y + dy)
                + 'Q' + Kit.round1(x + .55 * dx + .48 * dy) + ' ' + Kit.round1(y + .55 * dy - .48 * dx)
                + ' ' + Kit.round1(x) + ' ' + Kit.round1(y) + 'Z'
    }
    out.push({ d: petals, color: '#fff0ff', width: 2.1, fill: '#ff91ce', fillOpacity: .66, opacity: fade })
    Kit.pushStarburst(out, x, y, 9 + 6 * pulse, 4, 6, -p, '#fff4cd', 1.5, fade, '#ffe29e')
}

var skill = {
    name: '回雪飘摇',
    palms: true,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45] },
        { t: .18,  shiftX: -6, tilt: -.04, liftY:  0, squash:  .06, gaze: -.18, left: [-24,  48], right: [ 24,  48], ease: 'easeIn' },
        { t: .29,  shiftX: -2, tilt: -.02, liftY:  3, squash:  .03, gaze:  .00, left: [-26,  46], right: [ 26,  46], ease: 'snap' },
        { t: .39,  shiftX: -2, tilt: -.02, liftY:  3, squash:  .03, gaze:  .00, left: [-26,  46], right: [ 26,  46], ease: 'smooth' },
        { t: .53,  shiftX:  8, tilt:  .07, liftY:  6, squash: -.02, gaze:  .22, left: [-38,  34], right: [ 52,  18], ease: 'snap' },
        { t: .65,  shiftX:  6, tilt:  .05, liftY:  5, squash: -.01, gaze:  .18, left: [-40,  32], right: [ 52,  18], ease: 'smooth' },
        { t: .81,  shiftX: -6, tilt: -.06, liftY:  0, squash:  .09, gaze: -.20, left: [-54,  18], right: [ 54,  18], ease: 'snap' },
        { t: .90,  shiftX: -4, tilt: -.03, liftY:  0, squash:  .05, gaze: -.12, left: [-52,  20], right: [ 52,  20], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .78 && p < .91 },
    gazeAimY: function() { return .32 },
    onStep: function(ctx) {
        var left = Kit.handPalmScene(ctx.pose, ctx.pose.hands.leftHand)
        var right = Kit.handPalmScene(ctx.pose, ctx.pose.hands.rightHand)
        drawSnow(ctx.plan, left, right, ctx.kit)
    }
}
