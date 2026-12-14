.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "qin.js" as Qin

// 长歌招牌三：孤影化双（悬琴于旁，展袖起势凝青碧音域穹顶 + 两侧五道玉青竹影琴柱，绝不遮挡面部）。

function drawGuying(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .18 || p > .95) return
    var fade = Rig.smooth(.18, .30, p) * (1 - Rig.smooth(.82, .95, p))
    if (fade <= .02) return
    var spread = Rig.smooth(.24, .56, p)
    var pulse = Math.sin(Math.PI * Rig.smooth(.46, .76, p))
    var radius = 58 + 94 * spread + 10 * pulse
    // 脚下青碧音域双环（3 槽）
    Kit.pushRing(out, cx, ground, radius, radius * .20, '#39a38c', '#d8fff4', 4.8, fade * .88, 'rgba(57,163,140,0.20)')
    Kit.pushRing(out, cx, ground, radius * .64, radius * .14, '#ffd978', '', 2.2, fade * .80)
    // 左右双青碧音域穹顶弧（4 槽）
    var top = ground - 322 + 12 * pulse
    var sweep = Rig.smooth(.28, .56, p)
    if (sweep > .02) {
        for (var sign = -1; sign <= 1; sign += 2) {
            var arc = []
            for (var j = 0; j <= 12; ++j) {
                var a = sweep * j * Math.PI / 24
                arc.push([cx + sign * radius * Math.cos(a), Kit.mix(ground, top, Math.sin(a))])
            }
            Kit.pushSlashArc(out, arc, '#39a38c', '#d8fff4', 8.0 + 3.0 * pulse, 2.2, fade * .76)
        }
        Kit.pushStarburst(out, cx, top, 14 + 6 * pulse, 4.0, 4, p * 2.0, '#ffd978', 1.8, fade * Rig.smooth(.48, .58, p), '#fffdf2')
    }
    // 两侧对称 4 道琴弦光柱（起自躯干外侧，合批 2 槽）
    var colOuter = '', colCore = ''
    var xs = [-138, -104, 104, 138]
    for (var i = 0; i < xs.length; ++i) {
        var bx = cx + xs[i]
        var h = (118 + (i % 2 === 0 ? 44 : 18)) * spread
        colOuter += 'M' + Kit.round1(bx) + ' ' + Kit.round1(ground) + 'L' + Kit.round1(bx) + ' ' + Kit.round1(ground - h)
        colCore += 'M' + Kit.round1(bx) + ' ' + Kit.round1(ground - 6) + 'L' + Kit.round1(bx) + ' ' + Kit.round1(ground - h * .85)
    }
    out.push({ d: colOuter, color: '#39a38c', width: 6.4, opacity: fade * .55 })
    out.push({ d: colCore, color: '#e8fff9', width: 2.0, opacity: fade * .90 })
    if (!state.signatureBloomDone && p >= .48) {
        state.signatureBloomDone = true
        state.spawnBurst(cx, ground - 150, time, Qin.noteBloom)
    }
}

var skill = {
    name: '孤影化双',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  45], right: [ 28,  45] },
        { t: .18,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .10, gaze:  .00, left: [-12,  52], right: [ 12,  52], ease: 'easeIn' },
        { t: .34,  shiftX:  0, tilt:  .00, liftY: 22, squash: -.05, gaze:  .00, left: [-54,  18], right: [ 54,  18], ease: 'snap' },
        { t: .54,  shiftX: -8, tilt: -.05, liftY: 28, squash: -.04, gaze: -.20, left: [-56,  18], right: [ 48,  26], ease: 'smooth' },
        { t: .72,  shiftX:  8, tilt:  .05, liftY: 24, squash: -.03, gaze:  .20, left: [-48,  26], right: [ 56,  18], ease: 'smooth' },
        { t: .85,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .10, gaze:  .00, left: [-42,  36], right: [ 42,  36], ease: 'snap' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  45], right: [ 28,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .34 && p < .88 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [Qin.hoverGuqin(phase, cx, feetY, backs[0], false, 0, 72, 0)] : null
    },
    onStep: function(ctx) {
        drawGuying(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
