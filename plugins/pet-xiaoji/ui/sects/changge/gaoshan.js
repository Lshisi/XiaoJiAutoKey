.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "qin.js" as Qin

// 长歌招牌一：高山流水（1:1 对齐官方 signature.png 48 帧青碧音域环与 f36 和弦光爆：古琴横悬胸前，左手按弦、右手扫拨，末段双臂扬起激荡高山和弦）。

var skill = {
    name: '高山流水',
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  45], right: [ 28,  45] },
        { t: .15,  shiftX: -2, tilt: -.03, liftY:  2, squash:  .05, gaze:  .00, left: [ 14,  40], right: [-12,  36], ease: 'easeIn' },
        { t: .28,  shiftX:  4, tilt:  .05, liftY:  6, squash: -.02, gaze:  .18, left: [ 10,  42], right: [-20,  26], ease: 'smooth' },
        { t: .42,  shiftX: -4, tilt: -.05, liftY:  8, squash: -.02, gaze: -.18, left: [ 16,  38], right: [ -8,  42], ease: 'smooth' },
        { t: .56,  shiftX:  4, tilt:  .05, liftY: 12, squash: -.03, gaze:  .15, left: [ 12,  40], right: [-18,  26], ease: 'smooth' },
        { t: .68,  shiftX:  0, tilt:  .00, liftY:  6, squash:  .08, gaze:  .00, left: [ 10,  44], right: [-10,  44], ease: 'easeIn' },
        { t: .77,  shiftX:  0, tilt:  .00, liftY: 20, squash: -.05, gaze:  .00, left: [-48,  18], right: [ 48,  18], ease: 'snap' },
        { t: .88,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .08, gaze:  .00, left: [-40,  34], right: [ 40,  34], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-28,  45], right: [ 28,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .22 && p < .88 },
    freeProps: function(phase, plan, pose, cx, feetY, backs) {
        return backs.length ? [Qin.hoverGuqin(phase, cx, feetY, backs[0], false, 0, 82, 0)] : null
    },
    onStep: function(ctx) {
        if (!ctx.state.signatureBloomDone && ctx.plan.phase >= .75) {
            ctx.state.signatureBloomDone = true
            ctx.state.signatureDustDone = true
            ctx.state.glintAt = ctx.time
            ctx.state.spawnBurst(ctx.cx, ctx.feetY - 96, ctx.time, Qin.noteBloom)
            ctx.state.contactMark = { x: ctx.cx, y: Anatomy.normalScene.groundY - 4, time: ctx.time }
        }
    }
}
