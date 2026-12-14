.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑演练：啸日换剑（6.0s 问水轻剑短翅二连涂抹斩 -> 啸日换重剑 -> 凌空高跃爆发大劈 + 90° 竖剑插地）。
var skill = {
    name: '啸日换剑',
    loopCount: 1,
    ikPoses: [
        // 0.00-0.18：问水轻剑蓄势 -> 第一式逆时针反手疾斩（短翅留在身侧不跨腹拉长）
        { t: 0,    shiftX:   4, tilt:  .03, liftY:  0, squash:  .08, gaze:  .14, turn:  10, left: [ 18, -22,  16], right: [ 32,  32,   6], angles: [ -42,   51] },
        { t: .06,  shiftX:   6, tilt:  .05, liftY:  0, squash:  .10, gaze:  .22, turn:  14, left: [ 22, -26,  18], right: [ 34,  28,   6], angles: [ -34,   51], ease: 'easeIn' },
        { t: .10,  shiftX: -10, tilt: -.08, liftY:  2, squash:  .14, gaze: -.32, turn: -16, left: [-28,  20,  18], right: [ 38,  20,   4], angles: [-194,   51], ease: 'snap' },
        { t: .18,  shiftX:  -8, tilt: -.06, liftY:  0, squash:  .08, gaze: -.26, turn: -12, left: [-26,  22,  16], right: [ 36,  24,   4], angles: [-190,   51], ease: 'smooth' },
        // 0.18-0.37：借势蓄力 -> 第二式顺时针斜挑斩
        { t: .24,  shiftX: -10, tilt: -.08, liftY:  4, squash:  .05, gaze: -.18, turn: -14, left: [-28, -28,  14], right: [ 36,  22,   4], angles: [-136,   51], ease: 'easeIn' },
        { t: .28,  shiftX:  10, tilt:  .08, liftY:  6, squash: -.02, gaze:  .28, turn:  16, left: [ 22,   6,  20], right: [ 38,  14,   6], angles: [  30,   51], ease: 'snap' },
        { t: .37,  shiftX:   8, tilt:  .06, liftY:  2, squash:  .04, gaze:  .22, turn:  12, left: [ 20,  10,  18], right: [ 34,  20,   6], angles: [  28,   51], ease: 'smooth' },
        // 0.37-0.51：轻剑归鞘 -> 啸日金光换重剑
        { t: .44,  shiftX:  -4, tilt: -.03, liftY:  0, squash:  .10, gaze: -.20, turn: -10, left: [ -2, -74, -14], right: [ 30,  36,   6], angles: [  51,   51], ease: 'smooth' },
        { t: .50,  shiftX:  -5, tilt: -.04, liftY:  0, squash:  .12, gaze: -.24, turn: -12, left: [ -2, -76, -14], right: [ 30,  38,   6], angles: [  51,   51], ease: 'smooth' },
        // 0.50-0.73：凌空高跃，左短翅高举 3/4 透视重剑蓄力
        { t: .58,  shiftX:   4, tilt:  .04, liftY: 22, squash: -.03, gaze: -.16, turn:  -6, left: [-24, -34,  18], right: [ 36,  24,   6], angles: [  51,  -86], ease: 'snap' },
        { t: .66,  shiftX:   8, tilt:  .07, liftY: 42, squash: -.06, gaze: -.24, turn:  10, left: [-18, -44,  20], right: [ 42,  12,   8], angles: [  51, -112], ease: 'snap' },
        { t: .73,  shiftX:   9, tilt:  .07, liftY: 44, squash: -.05, gaze: -.28, turn:  12, left: [-16, -46,  20], right: [ 42,  10,   8], angles: [  51, -116], ease: 'smooth' },
        // 0.73-0.79：4 帧逆时针爆发涂抹大劈 -> 90° 竖剑垂直插地定势
        { t: .76,  shiftX:   6, tilt: -.01, liftY: 20, squash: -.02, gaze: -.34, turn:  -4, left: [-12, -24,  22], right: [ 38,  20,   8], angles: [  51, -196], ease: 'easeIn' },
        { t: .79,  shiftX:  -4, tilt: -.02, liftY:  0, squash:  .20, gaze: -.20, turn: -12, left: [ 14, -32,  22], right: [ 32,  32,   8], angles: [  51, -269], ease: 'snap' },
        { t: .89,  shiftX:  -2, tilt: -.01, liftY:  0, squash:  .09, gaze: -.12, turn:  -6, left: [ 12, -22,  20], right: [ 28,  40,   6], angles: [  51, -270], ease: 'smooth' },
        // 0.89-1.00：轻拔竖剑回鞘无缝循环回轻剑
        { t: .945, shiftX:  -3, tilt: -.02, liftY:  0, squash:  .06, gaze: -.16, turn:  -8, left: [ -2, -76, -14], right: [ 28,  42,   4], angles: [  51, -309], ease: 'smooth' },
        { t: 1,    shiftX:   4, tilt:  .03, liftY:  0, squash:  .08, gaze:  .14, turn:  10, left: [ 18, -22,  16], right: [ 32,  32,   6], angles: [ -42,   51], ease: 'smooth' }
    ],
    happyEye: function(p) { return (p >= .31 && p < .39) || (p >= .82 && p < .91) },
    afterPlan: function(ctx) {
        var plan = ctx.plan, kin = ctx.kin, p = ctx.phase
        plan.mountRef = [p < .48 ? -42 : 51, p < .52 ? 51 : -309]
        var lightOut = 1 - Rig.smooth(.40, .45, p)
        var lightLoopIn = Rig.smooth(.95, .995, p)
        var heavyIn = Rig.smooth(.485, .52, p)
        var heavyOut = 1 - Rig.smooth(.915, .945, p)
        plan.propAttach = [Math.max(lightOut, lightLoopIn), Math.min(heavyIn, heavyOut)]

        var v0 = null, v1 = null
        if (p >= .065 && p < .108) v0 = Slash.lightSmearVariant(-1)
        else if (p >= .245 && p < .288) v0 = Slash.lightSmearVariant(1)
        if (p >= .735 && p < .785) v1 = Slash.heavySmearVariant(-1)
        else if (p >= .58 && p < .735) v1 = Slash.heavySlamVariant
        if (v0 || v1) plan.propVariants = [v0, v1]

        var hBoost = Math.sin(Math.PI * Kit.clamp((p - .72) / .08, 0, 1))
        plan.propBoost = [1, 1 + .10 * hBoost]

        var h1 = Kit.hitstopOffset(p, .10, .055, 4.2, .04)
        if (h1) { kin.shiftX += h1.shiftX; kin.squash += h1.squash }
        var h2 = Kit.hitstopOffset(p, .28, .055, 4.2, .04)
        if (h2) { kin.shiftX += h2.shiftX; kin.squash += h2.squash }
        var h3 = Kit.hitstopOffset(p, .79, .085, 8.5, .08)
        if (h3) { kin.shiftX += h3.shiftX; kin.squash += h3.squash }
    },
    onStep: function(ctx) {
        var plan = ctx.plan, state = ctx.state, cx = ctx.cx, time = ctx.time, p = plan.phase
        var light = ctx.props && ctx.props[0]
        var heavy = ctx.props && ctx.props[1]
        Slash.drawLightSlash(plan, light, p, .062, .102, .165, -.58, -3.38)
        Slash.drawLightSlash(plan, light, p, .242, .282, .345, -2.38, .52)
        Slash.drawChargeGlint(plan, heavy, p, .65, .735)
        Slash.drawHeavyCleave(plan, heavy, cx, p, .73, .79, .91, false)
        if (p >= .465 && p < .54 && state.crossCycle !== plan.cycle) {
            state.crossCycle = plan.cycle
            state.glintAt = time
            state.spawnStar(cx - 46, ctx.feetY - 148, time, '#fff5cc', 0)
        }
        if (p >= .785 && state.rainCycle !== plan.cycle) {
            state.rainCycle = plan.cycle
            var impX = heavy && heavy.tip ? Kit.clamp(heavy.tip.x, cx - 120, cx + 120) : cx - 66
            state.spawnDust(impX, Anatomy.normalScene.groundY, time)
            state.spawnBurst(impX, Anatomy.normalScene.groundY - 18, time, Slash.ginkgoBloom)
            state.contactMark = { x: impX, y: Anatomy.normalScene.groundY - 4, time: time }
        }
    }
}
