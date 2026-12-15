.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "slash.js" as Slash

// 藏剑招牌一：鹤归孤山
// 对齐官方 signature.png 48 帧前后分层像素特效（f11..f22 背景金芒起势 -> f22..f27 前景左上砸地 -> f27..f42 金色涟漪与冲天剑气群）：
// 短翅贴身抽重剑 -> 凌空高跃举 3/4 透视重剑蓄力 -> 4 帧逆时针爆发大劈（像素涂抹帧）-> 竖剑砸地对齐 f27 爆点顿帧定势 -> 拔剑归鞘。
var skill = {
    name: '鹤归孤山',
    noTrail: true,
    ikPoses: [
        // 0.00-0.14：沉身微向左拧，主手越肩至背挂重剑柄（behind 藏至身后），接剑出鞘
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-26,  46,   4], right: [ 24,  54,   4], angles: [51,   51] },
        { t: .08,  shiftX:  -4, tilt: -.03, liftY:  0, squash:  .08, gaze: -.25, turn:  -8, left: [-24, -30, -14], right: [ 28,  46,   4], angles: [51,   51], ease: 'smooth' },
        { t: .14,  shiftX:  -5, tilt: -.04, liftY:  0, squash:  .12, gaze: -.32, turn: -12, left: [ -2, -74, -16], right: [ 30,  42,   6], angles: [51,   51], ease: 'smooth' },
        // 0.14-0.47：凌空高跃，左短翅高举 3/4 透视重剑在左上方蓄力，承接 signature.png f11..f22 掠顶金芒
        { t: .24,  shiftX:   4, tilt:  .04, liftY: 24, squash: -.03, gaze: -.18, turn:  -6, left: [-26, -34,  18], right: [ 36,  24,   6], angles: [51,  -86], ease: 'snap' },
        { t: .35,  shiftX:   8, tilt:  .07, liftY: 42, squash: -.06, gaze: -.26, turn:  10, left: [-18, -44,  20], right: [ 42,  12,   8], angles: [51, -112], ease: 'snap' },
        { t: .47,  shiftX:   9, tilt:  .07, liftY: 44, squash: -.05, gaze: -.28, turn:  12, left: [-16, -46,  20], right: [ 42,  10,   8], angles: [51, -116], ease: 'smooth' },
        // 0.47-0.565：随 signature.png f22..f27 前景金芒同步逆时针爆发大劈（切换像素涂抹帧）-> 竖剑直插 f27 涟漪中心
        { t: .515, shiftX:  10, tilt: -.01, liftY: 20, squash: -.02, gaze: -.30, turn:  -2, left: [ -4, -24,  22], right: [ 38,  20,   8], angles: [51, -196], ease: 'easeIn' },
        { t: .565, shiftX:  12, tilt: -.02, liftY:  0, squash:  .20, gaze: -.10, turn: -10, left: [ 28, -24,  22], right: [ 32,  32,   8], angles: [51, -276], ease: 'snap' },
        // 0.565-0.78：竖剑插地顿帧定势，配合 f28..f38 地面双层像素涟漪与背后冲天剑气群
        { t: .66,  shiftX:  12, tilt: -.01, liftY:  0, squash:  .14, gaze: -.08, turn:  -8, left: [ 28, -22,  22], right: [ 30,  36,   8], angles: [51, -276], ease: 'smooth' },
        { t: .78,  shiftX:   8, tilt: -.01, liftY:  0, squash:  .08, gaze: -.06, turn:  -5, left: [ 22, -20,  20], right: [ 28,  40,   6], angles: [51, -274], ease: 'smooth' },
        // 0.78-1.00：轻拔竖剑，沿短弧顺手回挂左肩背带并归正
        { t: .85,  shiftX:   2, tilt: -.03, liftY:  4, squash: -.01, gaze: -.14, turn:  -8, left: [-12, -46,  10], right: [ 28,  46,   4], angles: [51, -298], ease: 'smooth' },
        { t: .91,  shiftX:   0, tilt: -.02, liftY:  0, squash:  .02, gaze: -.10, turn:  -5, left: [ -2, -76, -14], right: [ 26,  50,   4], angles: [51, -309], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, turn:   0, left: [-26,  46,   4], right: [ 24,  54,   4], angles: [51,   51], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .64 && p < .84 },
    afterPlan: function(ctx) {
        var plan = ctx.plan, kin = ctx.kin, p = ctx.phase
        plan.mountRef = [51, p < .52 ? 51 : -309]
        plan.propAttach = [0, Rig.smooth(.11, .15, p) * (1 - Rig.smooth(.895, .93, p))]
        // 蓄力与爆发用像素变体：举剑用 3/4 透视重剑，下劈 4 帧切逆时针涂抹帧，竖立插地切回端正重剑
        if (p >= .475 && p < .558) {
            plan.propVariants = [null, Slash.heavySmearVariant(-1)]
        } else if (p >= .23 && p < .475) {
            plan.propVariants = [null, Slash.heavySlamVariant]
        }
        var boost = Math.sin(Math.PI * Kit.clamp((p - .45) / .12, 0, 1))
        plan.propBoost = [1, 1 + .10 * boost]
        if (p >= .37 && p < .47) {
            kin.shiftX += Math.sin((p - .37) * 320) * 1.8
        }
        var hit = Kit.hitstopOffset(p, .565, .12, 9.0, .09)
        if (hit) {
            kin.shiftX += hit.shiftX
            kin.squash += hit.squash
        }
    },
    onStep: function(ctx) {
        var plan = ctx.plan, state = ctx.state, p = plan.phase
        var heavy = ctx.props && ctx.props[1]
        Slash.drawChargeGlint(plan, heavy, p, .33, .47)
        // 保留外缘风弧与触地瞬闪，地面涟漪与冲天剑气柱交由 signature.png 48 帧像素特效层呈现
        Slash.drawHeavyCleave(plan, heavy, ctx.cx, p, .47, .565, .78, false, true)
        if (!state.signatureDustDone && p >= .56) {
            state.signatureDustDone = true
            state.glintAt = ctx.time
            var impX = heavy && heavy.tip ? Kit.clamp(heavy.tip.x, ctx.cx - 120, ctx.cx + 120) : ctx.cx
            state.spawnDust(impX, Anatomy.normalScene.groundY, ctx.time)
            state.spawnBurst(impX, Anatomy.normalScene.groundY - 22, ctx.time, Slash.ginkgoBloom)
            state.contactMark = { x: impX, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
