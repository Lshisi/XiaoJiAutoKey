pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "ChunyangData.js" as Art
import "PetRig.js" as Rig
import "PetExpression.js" as Face

Item {
    id: root
    required property var pose
    readonly property bool failed: collar.failed || eyes.failed
    readonly property bool ready: collar.ready && eyes.ready
    readonly property var mouthPoint: Rig.point(root.pose, 151.5, 167)
    x: root.pose.originX
    y: root.pose.originY
    width: 377; height: 377
    scale: Art.scale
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
    ChunyangEyes { id: eyes; pose: root.pose }
    ChunyangHand { hand: root.pose.hands.leftHand }
    ChunyangHand { hand: root.pose.hands.rightHand }
    ChunyangPaint { id: collar; pose: root.pose; part: "collar" }
    Shape {
        x: root.mouthPoint.x; y: root.mouthPoint.y
        width: 16; height: 16
        transformOrigin: Item.TopLeft
        rotation: root.pose.plate.angle * 180 / Math.PI
        visible: root.pose.yawn > 0.025
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: 0; fillColor: "#3c2d24"
            startX: -5; startY: 0
            PathCubic { control1X: -7; control1Y: 12 * root.pose.yawn; control2X: 7; control2Y: 12 * root.pose.yawn; x: 5; y: 0 }
            PathQuad { controlX: 0; controlY: -4 * root.pose.yawn; x: -5; y: 0 }
        }
    }
}
