.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑招牌三：九溪弥烟（问水轻剑短翅二连涂抹斩 -> 轻跃 90° 竖剑点地引爆弥烟剑气阵与八道金杏剑芒）。

function drawJiuxiAura(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    var cy = ground - 110
    if (p < .50 || p > .96) return
    var u3 = (p - .50) / .46
    var burst = 1 - Math.pow(1 - u3, 2.6)
    var fade = Rig.smooth(.50, .57, p) * (1 - Rig.smooth(.82, .96, p))
    var rOut = 58 + 114 * burst, rIn = 34 + 74 * burst
    Kit.pushRing(out, cx, ground, rOut, rOut * .20, '#f5be38', '#fff5cc', 4.6 - 1.8 * u3, fade * .88, 'rgba(245,190,56,0.16)')
    Kit.pushRing(out, cx, ground, rIn, rIn * .18, '#ffd86b', '', 2.4, fade * .76)
    var pOuter = '', pCore = ''
    for (var i = 0; i < 8; ++i) {
        var th = (i / 8) * Math.PI * 2 + .22
        var px = cx + Math.cos(th) * (96 + 52 * burst)
        var py = ground - 4 + Math.sin(th) * 20
        var h = (38 + (i % 2) * 22) * Math.sin(Math.PI * Math.min(1, u3 * 1.12))
        if (h <= 3) continue
        var w = 4.6 + (i % 2) * 1.6
        var topY = py - h - 18 * u3
        pOuter += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY)
                + 'L' + Kit.round1(px + w) + ' ' + Kit.round1(py - h * .38)
                + 'L' + Kit.round1(px) + ' ' + Kit.round1(py)
                + 'L' + Kit.round1(px - w) + ' ' + Kit.round1(py - h * .38) + 'Z'
        pCore += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY + 4) + 'L' + Kit.round1(px) + ' ' + Kit.round1(py - 4)
    }
    out.push({ d: pOuter, color: '#d98816', width: 1.4, fill: '#ffe27a', fillOpacity: .78, opacity: fade * .90 })
    out.push({ d: pCore, color: '#ffffff', width: 2.0, opacity: fade * .94 })
    if (!state.signatureBloomDone && p >= .54) {
        state.signatureBloomDone = true
        state.signatureDustDone = true
        state.spawnDust(cx, Anatomy.normalScene.groundY, time)
        state.spawnBurst(cx, cy, time, Slash.ginkgoBloom)
    }
}

var skill = {
    name: '九溪弥烟',
    customEffect: true,
    noTrail: true,
    ikPoses: [
        // 0.00-0.17：主手越肩抽轻剑并向左侧蓄势
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-26,  46,   4], right: [ 24,  52,   4], angles: [  51, 51] },
        { t: .10,  shiftX:  -5, tilt: -.04, liftY:  0, squash:  .10, gaze: -.25, turn: -10, left: [ -4, -74, -14], right: [ 30,  40,   6], angles: [  51, 51], ease: 'smooth' },
        { t: .17,  shiftX: -10, tilt: -.07, liftY:  0, squash:  .12, gaze: -.22, turn: -16, left: [-28, -30,  14], right: [ 36,  26,   6], angles: [-136, 51], ease: 'easeIn' },
        // 0.17-0.23：第一式 3 帧疾风顺时针横斩（qingjian_smear +1，短翅自然收在身前左侧）
        { t: .23,  shiftX:  12, tilt:  .09, liftY:  4, squash:  .10, gaze:  .34, turn:  18, left: [ 22,   6,  22], right: [ 40,  14,   8], angles: [  32, 51], ease: 'snap' },
        { t: .32,  shiftX:  10, tilt:  .07, liftY:  2, squash:  .06, gaze:  .28, turn:  15, left: [ 20,   4,  20], right: [ 38,  18,   8], angles: [  24, 51], ease: 'smooth' },
        // 0.32-0.43：第二式 3 帧反手逆时针横斩（qingjian_smear -1）
        { t: .37,  shiftX:  10, tilt:  .08, liftY:  6, squash:  .02, gaze:  .24, turn:  16, left: [ 22, -22,  20], right: [ 38,  16,   8], angles: [ -30, 51], ease: 'easeIn' },
        { t: .43,  shiftX: -10, tilt: -.09, liftY:  4, squash:  .12, gaze: -.36, turn: -18, left: [-24,  10,  20], right: [ 40,  20,   6], angles: [-194, 51], ease: 'snap' },
        // 0.43-0.76：轻跃 -> 90° 竖剑垂直点地引爆弥烟剑气阵
        { t: .50,  shiftX:  -4, tilt: -.03, liftY: 20, squash: -.04, gaze:  .02, turn:  -4, left: [  2, -32,  18], right: [ 36,  16,  10], angles: [-268, 51], ease: 'smooth' },
        { t: .56,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .18, gaze:  .08, turn:   4, left: [ 14, -10,  20], right: [ 30,  34,   8], angles: [-270, 51], ease: 'snap' },
        { t: .76,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .08, gaze:  .06, turn:   2, left: [ 12,  -8,  18], right: [ 28,  38,   8], angles: [-270, 51], ease: 'smooth' },
        // 0.76-1.00：挽剑回鞘归正
        { t: .88,  shiftX:  -3, tilt: -.02, liftY:  0, squash:  .04, gaze: -.14, turn:  -8, left: [ -4, -76, -14], right: [ 26,  46,   4], angles: [-309, 51], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-26,  46,   4], right: [ 24,  52,   4], angles: [  51, 51], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .60 && p < .82 },
    afterPlan: function(ctx) {
        var plan = ctx.plan, kin = ctx.kin, p = ctx.phase
        plan.mountRef = [p < .5 ? 51 : -309, 51]
        plan.propAttach = [Rig.smooth(.08, .125, p) * (1 - Rig.smooth(.86, .90, p)), 0]
        if (p >= .175 && p < .235) {
            plan.propVariants = [Slash.lightSmearVariant(1), null]
        } else if (p >= .375 && p < .435) {
            plan.propVariants = [Slash.lightSmearVariant(-1), null]
        }
        var h1 = Kit.hitstopOffset(p, .23, .06, 4.8, .05)
        if (h1) { kin.shiftX += h1.shiftX; kin.squash += h1.squash }
        var h2 = Kit.hitstopOffset(p, .43, .06, 5.0, .05)
        if (h2) { kin.shiftX += h2.shiftX; kin.squash += h2.squash }
        var h3 = Kit.hitstopOffset(p, .56, .08, 5.8, .07)
        if (h3) { kin.shiftX += h3.shiftX; kin.squash += h3.squash }
    },
    onStep: function(ctx) {
        var plan = ctx.plan, p = plan.phase
        var light = ctx.props && ctx.props[0]
        Slash.drawLightSlash(plan, light, p, .172, .23, .31, -2.38, .55)
        Slash.drawLightSlash(plan, light, p, .372, .43, .50, -.52, -3.40)
        drawJiuxiAura(ctx.state, plan, ctx.cx, ctx.time)
    }
}
