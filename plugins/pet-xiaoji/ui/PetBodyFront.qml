pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "DeskReach.js" as Desk
import "PetRig.js" as Rig
import "PetExpression.js" as Face

Item {
    id: root
    required property var pose
    readonly property PetPaint brushPaint: brush.status === Loader.Ready ? brush.item as PetPaint : null
    readonly property bool failed: collar.failed || eyes.failed || leftWing.failed || rightWing.failed
        || brush.status === Loader.Error || (root.brushPaint !== null && root.brushPaint.failed)
    readonly property bool ready: collar.ready && eyes.ready && leftWing.ready && rightWing.ready
        && (!brush.active || (root.brushPaint !== null && root.brushPaint.ready))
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
    PetEyes { id: eyes; pose: root.pose }
    Loader {
        id: brush
        active: !!root.pose.art.rects.brush
        asynchronous: true
        opacity: root.pose.brushOpacity || 0
        visible: opacity > 0
        sourceComponent: Component { PetPaint { pose: root.pose; part: "brush" } }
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
