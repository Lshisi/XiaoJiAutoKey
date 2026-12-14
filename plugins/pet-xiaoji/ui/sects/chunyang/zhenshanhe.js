.pragma library
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "field.js" as Field

// 纯阳招牌二：镇山河（空掌结印，双弧合拢护罩）。

var skill = {
    name: '镇山河',
    palms: true,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45] },
        { t: .20,  shiftX: -2, tilt: -.02, liftY:  0, squash:  .08, gaze:  .00, left: [-10,  54], right: [ 10,  54], ease: 'easeIn' },
        { t: .32,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .06, gaze:  .00, left: [-10,  54], right: [ 10,  54], ease: 'smooth' },
        { t: .56,  shiftX:  0, tilt:  .00, liftY: 12, squash: -.05, gaze:  .00, left: [-56,  18], right: [ 56,  18], ease: 'snap' },
        { t: .68,  shiftX:  0, tilt:  .00, liftY: 12, squash: -.04, gaze:  .00, left: [-56,  18], right: [ 56,  18], ease: 'smooth' },
        { t: .82,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .00, left: [-44,  40], right: [ 44,  40], ease: 'snap' },
        { t: .91,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .09, gaze:  .00, left: [-42,  42], right: [ 42,  42], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .83 && p < .93 },
    gazeAimY: function(p) { return -.31 * Math.sin(Math.PI * Rig.smooth(.33, .89, p)) },
    onStep: function(ctx) {
        var left = Kit.handPalmScene(ctx.pose, ctx.pose.hands.leftHand)
        var right = Kit.handPalmScene(ctx.pose, ctx.pose.hands.rightHand)
        Field.drawField(ctx.plan, left, right, ctx.kit, true)
    }
}
