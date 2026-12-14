.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑招牌一：鹤归孤山
// 短翅贴身自然抽重剑 -> 凌空高跃举剑蓄力（3/4 透视重剑）-> 4 帧逆时针爆发大劈（像素涂抹帧）-> 90° 竖剑垂直插地顿帧定势 -> 拔剑归鞘。
var skill = {
    name: '鹤归孤山',
    customEffect: true,
    noTrail: true,
    ikPoses: [
        // 0.00-0.13：沉身微向左拧，主手越肩至背挂重剑柄（behind 藏至身后），接剑出鞘
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-26,  46,   4], right: [ 24,  54,   4], angles: [51,   51] },
        { t: .08,  shiftX:  -4, tilt: -.03, liftY:  0, squash:  .08, gaze: -.25, turn:  -8, left: [-24, -30, -14], right: [ 28,  46,   4], angles: [51,   51], ease: 'smooth' },
        { t: .13,  shiftX:  -5, tilt: -.04, liftY:  0, squash:  .12, gaze: -.32, turn: -12, left: [ -2, -74, -16], right: [ 30,  42,   6], angles: [51,   51], ease: 'smooth' },
        // 0.13-0.39：凌空高跃，左短翅高举 3/4 透视重剑在左上方蓄力，右短翅自然外展保持平衡（绝不跨身拉长）
        { t: .23,  shiftX:   4, tilt:  .04, liftY: 22, squash: -.03, gaze: -.18, turn:  -8, left: [-26, -34,  18], right: [ 36,  24,   6], angles: [51,  -86], ease: 'snap' },
        { t: .31,  shiftX:   8, tilt:  .07, liftY: 42, squash: -.06, gaze: -.26, turn:  10, left: [-18, -44,  20], right: [ 42,  12,   8], angles: [51, -112], ease: 'snap' },
        { t: .39,  shiftX:   9, tilt:  .07, liftY: 44, squash: -.05, gaze: -.30, turn:  12, left: [-16, -46,  20], right: [ 42,  10,   8], angles: [51, -116], ease: 'smooth' },
        // 0.39-0.48：4 帧逆时针爆发大劈（切换像素涂抹帧 zhongjian_smear mirror=-1）-> 90° 竖剑垂直砸地
        { t: .435, shiftX:   6, tilt: -.01, liftY: 22, squash: -.02, gaze: -.36, turn:  -4, left: [-12, -24,  22], right: [ 38,  20,   8], angles: [51, -196], ease: 'easeIn' },
        { t: .48,  shiftX:  -4, tilt: -.02, liftY:  0, squash:  .20, gaze: -.22, turn: -12, left: [ 14, -32,  22], right: [ 32,  32,   8], angles: [51, -269], ease: 'snap' },
        // 0.48-0.74：90° 竖剑垂直插地顿帧定势（短翅小圆掌轻按剑柄顶，剑尖精准定在地面冲击波中心）
        { t: .58,  shiftX:  -4, tilt: -.01, liftY:  0, squash:  .14, gaze: -.18, turn: -10, left: [ 14, -28,  22], right: [ 30,  36,   8], angles: [51, -269], ease: 'smooth' },
        { t: .74,  shiftX:  -2, tilt: -.01, liftY:  0, squash:  .08, gaze: -.12, turn:  -6, left: [ 12, -22,  20], right: [ 28,  40,   6], angles: [51, -270], ease: 'smooth' },
        // 0.74-1.00：轻拔竖剑，沿 39° 短弧顺手回挂左肩背带并归正
        { t: .83,  shiftX:  -4, tilt: -.03, liftY:  4, squash: -.01, gaze: -.18, turn: -10, left: [-14, -46,  10], right: [ 28,  46,   4], angles: [51, -296], ease: 'smooth' },
        { t: .90,  shiftX:  -2, tilt: -.02, liftY:  0, squash:  .02, gaze: -.12, turn:  -6, left: [ -2, -76, -14], right: [ 26,  50,   4], angles: [51, -309], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-26,  46,   4], right: [ 24,  54,   4], angles: [51,   51], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .60 && p < .80 },
    afterPlan: function(ctx) {
        var plan = ctx.plan, kin = ctx.kin, p = ctx.phase
        plan.mountRef = [51, p < .45 ? 51 : -309]
        plan.propAttach = [0, Rig.smooth(.11, .15, p) * (1 - Rig.smooth(.885, .92, p))]
        // 蓄力与爆发用像素变体：举剑用 3/4 透视重剑，下劈 4 帧切逆时针涂抹帧，竖立插地切回端正重剑（竖直最稳重对称）
        if (p >= .40 && p < .472) {
            plan.propVariants = [null, Slash.heavySmearVariant(-1)]
        } else if (p >= .22 && p < .40) {
            plan.propVariants = [null, Slash.heavySlamVariant]
        }
        var boost = Math.sin(Math.PI * Kit.clamp((p - .37) / .12, 0, 1))
        plan.propBoost = [1, 1 + .10 * boost]
        if (p >= .31 && p < .39) {
            kin.shiftX += Math.sin((p - .31) * 320) * 1.8
        }
        var hit = Kit.hitstopOffset(p, .48, .12, 9.0, .09)
        if (hit) {
            kin.shiftX += hit.shiftX
            kin.squash += hit.squash
        }
    },
    onStep: function(ctx) {
        var plan = ctx.plan, state = ctx.state, p = plan.phase
        var heavy = ctx.props && ctx.props[1]
        Slash.drawChargeGlint(plan, heavy, p, .27, .395)
        Slash.drawHeavyCleave(plan, heavy, ctx.cx, p, .40, .48, .80, true)
        if (!state.signatureDustDone && p >= .475) {
            state.signatureDustDone = true
            state.glintAt = ctx.time
            var impX = heavy && heavy.tip ? Kit.clamp(heavy.tip.x, ctx.cx - 120, ctx.cx + 120) : ctx.cx - 66
            state.spawnDust(impX, Anatomy.normalScene.groundY, ctx.time)
            state.spawnBurst(impX, Anatomy.normalScene.groundY - 22, ctx.time, Slash.ginkgoBloom)
            state.contactMark = { x: impX, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
