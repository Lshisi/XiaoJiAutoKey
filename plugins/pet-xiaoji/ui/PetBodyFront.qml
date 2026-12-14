pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "PetRig.js" as Rig
import "PetExpression.js" as Face

Item {
    id: root
    required property var pose
    readonly property bool failed: collar.failed || leftWing.failed || rightWing.failed || eyes.failed
    readonly property bool ready: collar.ready && leftWing.ready && rightWing.ready && eyes.ready
    readonly property var mouthPoint: Rig.point(root.pose, root.pose.art.mouth[0], root.pose.art.mouth[1])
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
    // 贴脸和出招时肩根都藏在衣领后，PetHand 从同一袖口接上前臂和掌心。
    Repeater {
        model: root.pose.art.armBones ? 2 : 0
        Shape {
            id: sleeve
            required property int index
            readonly property var hand: sleeve.index === 0 ? root.pose.hands.leftHand : root.pose.hands.rightHand
            readonly property var base: sleeve.hand.sleeve
            visible: !!sleeve.base
            width: 1
            height: 1
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeWidth: 8.6 * root.pose.art.unit
                strokeColor: root.pose.art.chubbyArm.colors.ink
                capStyle: ShapePath.RoundCap
                fillColor: "transparent"
                startX: sleeve.base?.x ?? sleeve.hand.x
                startY: sleeve.base?.y ?? sleeve.hand.y
                PathLine { x: sleeve.hand.x; y: sleeve.hand.y }
            }
            ShapePath {
                strokeWidth: 5 * root.pose.art.unit
                strokeColor: root.pose.art.chubbyArm.colors.armBase
                capStyle: ShapePath.RoundCap
                fillColor: "transparent"
                startX: sleeve.base?.x ?? sleeve.hand.x
                startY: sleeve.base?.y ?? sleeve.hand.y
                PathLine { x: sleeve.hand.x; y: sleeve.hand.y }
            }
        }
    }
    PetHand { id: leftWing; hand: root.pose.hands.leftHand; art: root.pose.art }
    PetHand { id: rightWing; hand: root.pose.hands.rightHand; art: root.pose.art }
    // 万花披肩与纯阳、七秀围巾在抬臂时按受力位置翻折，其余垂饰由 PetPaint 按接缝摆动。
    PetPaint {
        id: collar
        pose: root.pose
        part: "collar"
        drawLayer: (fabric.status !== Loader.Ready || !fabric.visible)
                   && (scarfFold.status !== Loader.Ready || !scarfFold.visible)
        Loader {
            id: fabric
            active: collar.ready && !!root.pose.cape
            // 键盘待机和静止状态直接用整图，保留已加载的裁片，避免重复创建。
            visible: !!root.pose.cape && (root.pose.cape.contact > .02
                     || Math.abs(root.pose.cape.knot) > .02 || Math.abs(root.pose.cape.tail) > .02
                     || (!!root.pose.cape.left && (root.pose.cape.left.contact > .02
                         || Math.abs(root.pose.cape.left.knot) > .02 || Math.abs(root.pose.cape.left.tail) > .02)))
            x: collar.rect[0]
            y: collar.rect[1]
            scale: root.pose.art.unit
            transformOrigin: Item.TopLeft
            sourceComponent: Component {
                WanhuaCape { art: root.pose.art; cape: root.pose.cape }
            }
        }
        Loader {
            id: scarfFold
            active: collar.ready && !!root.pose.scarf
            visible: !!root.pose.scarf && (root.pose.scarf.left.contact > .02
                     || Math.abs(root.pose.scarf.left.tail) > .02
                     || root.pose.scarf.right.contact > .02
                     || Math.abs(root.pose.scarf.right.tail) > .02)
            x: collar.rect[0]
            y: collar.rect[1]
            scale: root.pose.art.unit
            transformOrigin: Item.TopLeft
            sourceComponent: Component {
                ScarfFold { art: root.pose.art; scarf: root.pose.scarf; silk: root.pose.silk?.collar ?? null }
            }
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
