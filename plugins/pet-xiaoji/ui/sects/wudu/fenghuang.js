.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "spirit.js" as Spirit

// 五毒招牌二：凤凰蛊（举笛引凤，两侧躯干外展开紫翠凤凰光翼 + 头顶凤冠星芒 + 脚下灵凰双环，绝不遮面部）。

function drawFenghuang(state, plan, cx, time) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 6
    if (p < .16 || p > .95) return
    var fade = Rig.smooth(.16, .28, p) * (1 - Rig.smooth(.82, .95, p))
    if (fade <= .02) return
    var spread = Rig.smooth(.22, .52, p)
    var flap = Math.sin(p * Math.PI * 5) * 14
    var cy = ground - 156
    // 左右两侧对称凤凰光翼（每侧 2 根羽毛弧，合批 4 槽，起自躯干外侧 ±68px）
    for (var side = -1; side <= 1; side += 2) {
        var bx = cx + side * 66
        var tx1 = cx + side * (126 + 56 * spread)
        var ty1 = cy - 68 * spread + flap
        var tx2 = cx + side * (114 + 46 * spread)
        var ty2 = cy + 28 - 18 * spread + flap * .6
        Kit.pushSlashArc(out, [[bx, cy + 10], [bx + side * 42, cy - 42 * spread], [tx1, ty1]], '#9a68e8', '#e6fffb', 10.5 * spread + 2, 3.0, fade * .90)
        Kit.pushSlashArc(out, [[bx, cy + 24], [bx + side * 38, cy + 4], [tx2, ty2]], '#3ad0c4', '#f6eaff', 7.8 * spread + 1.5, 2.2, fade * .84)
    }
    // 顶部凤冠灵星（1 槽）
    Kit.pushStarburst(out, cx, ground - 332, 16 + 10 * spread, 5, 6, p * 2.2, '#b9f5ef', 2.0, fade * spread, '#ffe58f')
    // 脚下紫翠灵凰双环（3 槽）
    var rOut = 54 + 98 * spread
    Kit.pushRing(out, cx, ground, rOut, rOut * .20, '#8a5de0', '#b9f5ef', 4.8, fade * .88, 'rgba(138,93,224,0.20)')
    Kit.pushRing(out, cx, ground, rOut * .65, rOut * .14, '#3ad0c4', '', 2.4, fade * .78)
    if (!state.signatureBloomDone && p >= .46) {
        state.signatureBloomDone = true
        state.glintAt = time
        state.spawnBurst(cx, cy, time, Spirit.spiritBloom)
    }
}

var skill = {
    name: '凤凰蛊',
    customEffect: true,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-114] },
        { t: .18,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .14, gaze:  .00, left: [-32,  26], right: [ 14,  34], angles: [-138], ease: 'easeIn' },
        { t: .36,  shiftX:  0, tilt:  .00, liftY: 32, squash: -.06, gaze:  .00, left: [-46, -24], right: [ 56, -18], angles: [-144], ease: 'snap' },
        { t: .58,  shiftX:  0, tilt:  .02, liftY: 36, squash: -.04, gaze:  .00, left: [-48, -26], right: [ 58, -20], angles: [-136], ease: 'smooth' },
        { t: .78,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .00, left: [-38,  14], right: [ 46,  14], angles: [-126], ease: 'snap' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  44], right: [ 24,  52], angles: [-114], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .36 && p < .84 },
    onStep: function(ctx) {
        drawFenghuang(ctx.state, ctx.plan, ctx.cx, ctx.time)
    }
}
