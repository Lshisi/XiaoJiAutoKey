pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "DeskReach.js" as Desk
import "PetRig.js" as Rig
import "PetExpression.js" as Face

Item {
    id: root
    required property var pose
    readonly property PetEyes eyePaint: eyes.status === Loader.Ready ? eyes.item as PetEyes : null
    readonly property bool failed: collar.failed || leftWing.failed || rightWing.failed || eyes.status === Loader.Error
        || (root.eyePaint !== null && root.eyePaint.failed)
    readonly property bool ready: collar.ready && leftWing.ready && rightWing.ready
        && (!eyes.active || (root.eyePaint !== null && root.eyePaint.ready))
    readonly property var mouthPoint: Rig.point(root.pose, root.pose.art.mouth[0], root.pose.art.mouth[1])
    readonly property var handPaint: root.pose.art.handPaint || Desk.paint
    x: root.pose.originX
    y: root.pose.originY
    scale: root.pose.art.scale
    transformOrigin: Item.TopLeft
    Accessible.ignored: true
    Repeater {
        model: 2
        Shape {
            id: cheek
            required property int index
            readonly property var point: root.pose.cheeks[cheek.index]
            visible: !!cheek.point
            x: cheek.point ? cheek.point.x : 0
            y: cheek.point ? cheek.point.y : 0
            width: 20; height: 8
            rotation: root.pose.plate.angle * 180 / Math.PI
            transformOrigin: Item.TopLeft
            opacity: root.pose.blush * .52
            preferredRendererType: Shape.CurveRenderer
            ShapePath { fillColor: "#e49a94"; strokeWidth: 0; PathSvg { path: Face.tintPath } }
            ShapePath {
                fillColor: "transparent"; strokeColor: Qt.alpha("#c37e79", Math.max(0, (root.pose.blush - .52) / .48)); strokeWidth: 1
                PathSvg { path: Face.hatchPath }
            }
        }
    }
    Loader {
        id: eyes
        active: !root.pose.art.paintedEyes
        sourceComponent: Component { PetEyes { pose: root.pose } }
    }
    PetHand {
        id: leftWing
        hand: root.pose.hands.leftHand; paint: root.handPaint; art: root.pose.art
        skin: root.pose.art.handParts.leftHand || null
    }
    PetHand {
        id: rightWing
        hand: root.pose.hands.rightHand; paint: root.handPaint; art: root.pose.art
        skin: root.pose.art.handParts.rightHand || null
    }
    PetPaint { id: collar; pose: root.pose; part: "collar" }
    Loader {
        id: gripWing
        active: !!root.pose.hands.leftHand.grip
        opacity: gripWing.active ? root.pose.hands.leftHand.grip.overlap : 0
        visible: gripWing.opacity > 0
        sourceComponent: PetHand {
            hand: root.pose.hands.leftHand; paint: root.handPaint; art: root.pose.art
        }
    }
    Shape {
        x: root.mouthPoint.x; y: root.mouthPoint.y
        width: 16; height: 16
        transformOrigin: Item.TopLeft
        rotation: root.pose.plate.angle * 180 / Math.PI
        visible: root.pose.yawn > .025
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: 0; fillColor: "#3c2d24"
            PathSvg { path: Face.yawnPath(root.pose.yawn) }
        }
    }
}
