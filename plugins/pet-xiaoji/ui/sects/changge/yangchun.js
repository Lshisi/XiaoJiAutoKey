.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "qin.js" as Qin

// 长歌招牌二：阳春白雪（疾指轮拨古琴，激起三层青玉清雪音波涟漪、双侧五线流云丝带与六朵清音雪芒）。

function drawYangchun(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    var qy = ground - 84
    if (p < .14 || p > .95) return
    var fade = Rig.smooth(.14, .22, p) * (1 - Rig.smooth(.82, .95, p))
    if (fade <= .02) return
    // 双侧外展清音波纹丝带（4 槽，起自躯干外侧绝不遮挡面部）
    for (var side = -1; side <= 1; side += 2) {
        var pts = []
        for (var j = 0; j <= 8; ++j) {
            var u = j / 8
            var wx = cx + side * (56 + u * 126)
            var wy = qy + 10 - u * 48 + Math.sin(u * Math.PI * 3 - p * 16) * (12 + 6 * u)
            pts.push([wx, wy])
        }
        Kit.pushSlashArc(out, pts, '#39a38c', '#e8fff9', 6.8, 2.2, fade * .86)
    }
    // 三拍拨弦扩散青玉音波环（<= 6 槽）
    var beats = [.24, .46, .68]
    for (var i = 0; i < beats.length; ++i) {
        var age = (p - beats[i]) / .28
        if (age < 0 || age >= 1) continue
        var burst = 1 - Math.pow(1 - age, 2.4)
        var r = 44 + 122 * burst
        Kit.pushRing(out, cx, ground, r, r * .20, i === 2 ? '#7ee0c8' : '#39a38c', '#f0fffb', 4.8 - 2.0 * age, (1 - age) * fade * .90)
    }
    // 外圈 6 枚晶莹清音雪星上扬（合批 1 槽）
    var stars = ''
    for (var k = 0; k < 6; ++k) {
        var th = (k / 6) * Math.PI * 2 + p * 1.4
        var sx = cx + Math.cos(th) * (114 + 36 * fade)
        var sy = qy - 26 + Math.sin(th) * 44 - (p - .14) * 38
        var sr = 8.5 * fade
        stars += 'M' + Kit.round1(sx - sr) + ' ' + Kit.round1(sy) + 'L' + Kit.round1(sx + sr) + ' ' + Kit.round1(sy)
               + 'M' + Kit.round1(sx) + ' ' + Kit.round1(sy - sr) + 'L' + Kit.round1(sx) + ' ' + Kit.round1(sy + sr)
    }
    out.push({ d: stars, color: '#e8fff9', width: 2.2, opacity: fade * .92 })
    if (!state.signatureBloomDone && p >= .68) {
        state.signatureBloomDone = true
        state.glintAt = time
        state.spawnBurst(cx, qy - 20, time, Qin.noteBloom)
    }
}

var skill = {
    name: '阳春白雪',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  45], right: [ 28,  45] },
        { t: .15,  shiftX:  0, tilt: -.04, liftY:  0, squash:  .06, gaze:  .10, left: [ 14,  40], right: [-14,  38], ease: 'easeIn' },
        { t: .26,  shiftX:  8, tilt:  .06, liftY:  8, squash: -.03, gaze:  .25, left: [  8,  42], right: [-24,  24], ease: 'snap' },
        { t: .38,  shiftX: -6, tilt: -.05, liftY:  4, squash:  .04, gaze: -.20, left: [ 16,  38], right: [ -6,  42], ease: 'smooth' },
        { t: .48,  shiftX:  8, tilt:  .06, liftY: 12, squash: -.03, gaze:  .25, left: [  8,  42], right: [-24,  22], ease: 'snap' },
        { t: .60,  shiftX: -4, tilt: -.04, liftY:  6, squash:  .04, gaze: -.15, left: [ 14,  40], right: [ -8,  42], ease: 'smooth' },
        { t: .70,  shiftX:  0, tilt:  .00, liftY: 18, squash: -.05, gaze:  .00, left: [-46,  20], right: [ 46,  20], ease: 'snap' },
        { t: .86,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .07, gaze:  .00, left: [-38,  34], right: [ 38,  34], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  45], right: [ 28,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .24 && p < .88 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [Qin.hoverGuqin(phase, cx, feetY, backs[0], false, 0, 82, 0)] : null
    },
    onStep: function(ctx) {
        drawYangchun(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
