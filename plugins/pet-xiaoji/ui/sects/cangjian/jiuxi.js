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
    if (fade <= .02) return

    // 1) 地面弥烟金阵（宽边漫发光 + 锐利内外双环）
    var rOut = 64 + 120 * burst, rIn = 36 + 78 * burst
    Kit.pushRing(out, cx, ground, rOut + 8, (rOut + 8) * .21, '#ffaa22', '', 14.0, fade * .34, 'rgba(255,230,138,0.18)')
    Kit.pushRing(out, cx, ground, rOut, rOut * .20, '#f5be38', '#fff8d6', 4.8 - 1.6 * u3, fade * .90)
    Kit.pushRing(out, cx, ground, rIn, rIn * .18, '#ffd86b', '', 2.6, fade * .78)

    // 2) 身后升腾弥烟光幕（左右双柱柔和金雾，烘托剑阵氛围）
    var mistH = (118 + 56 * burst) * Math.sin(Math.PI * Math.min(1, u3 * 1.05))
    if (mistH > 8) {
        var spreadX = 64 + 48 * burst
        var mD = 'M' + Kit.round1(Kit.clX(cx - spreadX)) + ' ' + Kit.round1(ground - 4)
               + 'L' + Kit.round1(Kit.clX(cx - spreadX - 10 * u3)) + ' ' + Kit.round1(Kit.clY(ground - 4 - mistH))
               + 'M' + Kit.round1(Kit.clX(cx + spreadX)) + ' ' + Kit.round1(ground - 4)
               + 'L' + Kit.round1(Kit.clX(cx + spreadX + 10 * u3)) + ' ' + Kit.round1(Kit.clY(ground - 4 - mistH))
        out.push({ d: mD, color: '#ffcf5c', width: 22.0, opacity: fade * .22 })
        out.push({ d: mD, color: '#fff4c4', width: 6.5, opacity: fade * .28 })
    }

    // 3) 十道冲天金杏剑芒：按前后半周分入背景与前景层，前正中适度收低不遮双眼
    var bOuter = '', bCore = '', fOuter = '', fCore = ''
    var riseEnv = Math.sin(Math.PI * Math.min(1, u3 * 1.12))
    for (var i = 0; i < 10; ++i) {
        var th = (i / 10) * Math.PI * 2 + .18
        var sn = Math.sin(th), cs = Math.cos(th)
        var isFront = sn >= 0
        var rx = 98 + 56 * burst
        var px = Kit.clX(cx + cs * rx)
        var py = Kit.clY(ground - 4 + sn * 24)
        var baseH = isFront ? ((Math.abs(cs) < .38 ? 34 : 50) + (i % 2) * 16) : (52 + (i % 2) * 26)
        var h = baseH * riseEnv
        if (h <= 4) continue
        var w = (isFront ? 4.8 : 5.2) + (i % 2) * 1.6
        var topY = Kit.clY(py - h - 18 * u3)
        var segOuter = 'M' + Kit.round1(px) + ' ' + Kit.round1(topY)
                     + 'L' + Kit.round1(px + w) + ' ' + Kit.round1(py - h * .38)
                     + 'L' + Kit.round1(px) + ' ' + Kit.round1(py)
                     + 'L' + Kit.round1(px - w) + ' ' + Kit.round1(py - h * .38) + 'Z'
        var segCore = 'M' + Kit.round1(px) + ' ' + Kit.round1(topY + 4) + 'L' + Kit.round1(px) + ' ' + Kit.round1(py - 4)
        if (isFront) { fOuter += segOuter; fCore += segCore }
        else { bOuter += segOuter; bCore += segCore }
    }
    if (bOuter) {
        out.push({ d: bCore, color: '#ff9d1c', width: 8.0, opacity: fade * .32 })
        out.push({ d: bOuter, color: '#d98816', width: 1.5, fill: '#ffe27a', fillOpacity: .80, opacity: fade * .90 })
        out.push({ d: bCore, color: '#ffffff', width: 2.0, opacity: fade * .94 })
    }

    // 4) 前景层（front: true）：竖剑点地白金冲闪 + 前排剑芒 + 绕足弥烟流风
    if (p >= .55 && p < .73) {
        var impU = (p - .55) / .18
        var impBurst = 1 - Math.pow(1 - impU, 2.6)
        var flashOp = 1 - impU
        var impX = cx + 8
        var hSpan = 64 + 92 * impBurst
        out.push({
            d: 'M' + Kit.round1(Kit.clX(impX - hSpan)) + ' ' + Kit.round1(ground - 2)
             + 'L' + Kit.round1(Kit.clX(impX + hSpan)) + ' ' + Kit.round1(ground - 2),
            color: '#ffffff', width: 6.4 * flashOp + 2.0, opacity: flashOp * .96, front: true
        })
        out.push({
            d: 'M' + Kit.round1(impX) + ' ' + Kit.round1(ground - 4)
             + 'L' + Kit.round1(impX) + ' ' + Kit.round1(Kit.clY(ground - 128 - 44 * impBurst)),
            color: '#ffe680', width: 11.0 * flashOp + 2.0, opacity: flashOp * .58, front: true
        })
        var beforeStar = out.length
        Kit.pushStarburst(out, impX, ground - 6, 22 + 22 * impBurst, 6.5, 6, impU * 1.1, '#ffd862', 1.8, flashOp * .95, '#ffffff')
        Kit.tagFront(out, beforeStar)
    }
    if (fOuter) {
        out.push({ d: fCore, color: '#ff9d1c', width: 7.4, opacity: fade * .34, front: true })
        out.push({ d: fOuter, color: '#d97b0c', width: 1.5, fill: '#ffe888', fillOpacity: .82, opacity: fade * .92, front: true })
        out.push({ d: fCore, color: '#ffffff', width: 2.0, opacity: fade * .96, front: true })
    }
    var mistArcPts = Kit.crescentArcPts(cx, ground - 26 - 18 * u3, 108 + 46 * burst, 24 + 8 * burst, .20 + u3 * .45, 2.94 - u3 * .35, 14)
    for (var m = 0; m < mistArcPts.length; ++m) {
        mistArcPts[m][0] = Kit.clX(mistArcPts[m][0])
        mistArcPts[m][1] = Kit.clY(mistArcPts[m][1])
    }
    var mistArcD = Kit.pointsToSmoothPath(mistArcPts)
    if (mistArcD) {
        out.push({ d: mistArcD, color: '#ffb830', width: 12.0, opacity: fade * .30, front: true })
        out.push({ d: mistArcD, color: '#fff8d6', width: 3.0, opacity: fade * .84, front: true })
    }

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
