.pragma library
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit
.import "field.js" as Field

// 纯阳招牌三：生太极（空掌结印，掌间阴阳鱼落阵并展八卦）。

var skill = {
    name: '生太极',
    palms: true,
    ikPoses: [
        { t: 0,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45] },
        { t: .22,  shiftX: -8, tilt: -.05, liftY:  0, squash:  .08, gaze: -.28, left: [-12,  54], right: [ 14,  52], ease: 'easeIn' },
        { t: .34,  shiftX: -8, tilt: -.05, liftY:  0, squash:  .06, gaze: -.28, left: [-12,  54], right: [ 14,  52], ease: 'smooth' },
        { t: .58,  shiftX:  8, tilt:  .06, liftY: 10, squash: -.04, gaze:  .30, left: [-52,  20], right: [ 56,  18], ease: 'snap' },
        { t: .72,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .05, gaze:  .00, left: [-22,  50], right: [ 22,  50], ease: 'smooth' },
        { t: .83,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .12, gaze:  .00, left: [-50,  34], right: [ 50,  34], ease: 'snap' },
        { t: .92,  shiftX:  0, tilt:  .00, liftY:  0, squash:  .08, gaze:  .00, left: [-48,  36], right: [ 48,  36], ease: 'smooth' },
        { t: 1,    shiftX:  0, tilt:  .00, liftY:  0, squash:  .00, gaze:  .00, left: [-27,  45], right: [ 27,  45], ease: 'smooth' }
    ],
    happyEye: function(p) { return p >= .83 && p < .93 },
    gazeAimY: function(p) { return .48 * Rig.smooth(.52, .81, p) },
    onStep: function(ctx) {
        var left = Kit.handPalmScene(ctx.pose, ctx.pose.hands.leftHand)
        var right = Kit.handPalmScene(ctx.pose, ctx.pose.hands.rightHand)
        Field.drawField(ctx.plan, left, right, ctx.kit, false)
    }
}
