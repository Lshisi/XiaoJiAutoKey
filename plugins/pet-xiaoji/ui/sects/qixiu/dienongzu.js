.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 七秀招牌三：蝶弄足（三段轻盈落步，原地留存蝶印与展翼光弧）。

var butterflyBloom = {
    count: 8, phase: 0.25, rx: 14, ry: 10, speed: 46, speedAlt: 20, vyScale: 0.65, vyBias: -12,
    colors: ['#f8a6be', '#fde49c', '#f4c8f0', '#ffeef5'], accent: '#fff7fb',
    life: 0.78, lifeAlt: 0.14,
    kind: function(i) { return i % 3 === 0 ? 'butterfly' : (i % 2 === 0 ? 'star' : 'mote') },
    size: function(i) { return i % 3 === 0 ? 3.2 : 2.8 }
}

function drawSteps(state, plan, pose, time, kit) {
    var beats = [.348, .668, .808]
    var ground = Anatomy.normalScene.groundY - 7
    for (var i = 0; i < beats.length; ++i) {
        var age = (plan.phase - beats[i]) / .19
        if (age < 0 || age >= 1) continue
        if (state.footprints[i] === undefined) {
            var profile = pose.art.profile
            var foot = Rig.scene(pose, profile[0], profile[2])
            state.footprints[i] = foot.x
            state.spawnBurst(foot.x, ground - 18, time, butterflyBloom)
        }
        var x = state.footprints[i]
        var w = 35 + 68 * Math.sqrt(age)
        Kit.pushRing(plan.strokes, x, ground, w, w * .18, kit.accent, '#fff5fc', 5.5, (1 - age) * .85)
        for (var s = -1; s <= 1; s += 2) {
            var flap = Math.sin(age * Math.PI)
            var wingTip = [x + s * w, ground - (25 + flap * 36)]
            Kit.pushSlashArc(plan.strokes, [[x, ground], [x + s * 22, ground - 42], wingTip,
                [x + s * w * .6, ground - 7], [x, ground]], kit.accent, '#ffebfa', 8, 2.6, 1 - age)
        }
    }
}

var skill = {
    name: '蝶弄足',
    palms: true,
    ikPoses: [
        { t: 0,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45] },
        { t: .12,  shiftX: -10, tilt: -.07, liftY:  0, squash:  .09, gaze:  .25, left: [-30,  46], right: [ 30,  46], ease: 'easeIn' },
        { t: .26,  shiftX:  14, tilt:  .09, liftY: 28, squash: -.05, gaze:  .55, left: [-34,  44], right: [ 54,  18], ease: 'snap' },
        { t: .35,  shiftX:  26, tilt:  .11, liftY:  0, squash:  .11, gaze:  .48, left: [-42,  34], right: [ 54,  20], ease: 'snap' },
        { t: .56,  shiftX: -12, tilt: -.09, liftY: 38, squash: -.05, gaze: -.55, left: [-54,  18], right: [ 34,  44], ease: 'snap' },
        { t: .67,  shiftX: -26, tilt: -.11, liftY:  0, squash:  .11, gaze: -.48, left: [-54,  20], right: [ 42,  34], ease: 'snap' },
        { t: .81,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .09, gaze:  .00, left: [-54,  18], right: [ 54,  18], ease: 'snap' },
        { t: .90,  shiftX:   0, tilt:  .00, liftY:  0, squash:  .04, gaze:  .00, left: [-52,  20], right: [ 52,  20], ease: 'smooth' },
        { t: 1,    shiftX:   0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .78 && p < .91 },
    onStep: function(ctx) {
        drawSteps(ctx.state, ctx.plan, ctx.pose, ctx.time, ctx.kit)
    }
}
