pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "PetRig.js" as Rig
import "PetExpression.js" as Face

Item {
    id: root
    required property var pose
    required property Item backLayer
    property bool customBody: false
    property bool customEyes: false
    property bool customMouth: false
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
            visible: !root.customBody && !!cheek.point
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
    PetEyes { id: eyes; pose: root.pose; visible: !root.customBody && !root.customEyes }
    // 前后层共用角色原点；全部门派统一为一段式短臂，臂身留在衣领后，持物或抬掌至衣领前方时仅将掌心与兵器提至前层。
    PetHand {
        id: leftWing
        hand: root.pose.hands.leftHand
        art: root.pose.art
        showPalm: !(leftWing.hand.frontPalm && !leftWing.hand.behind && !leftWing.hand.front)
        parent: leftWing.hand.behind ? root.backLayer : root
    }
    PetHand {
        id: rightWing
        hand: root.pose.hands.rightHand
        art: root.pose.art
        showPalm: !(rightWing.hand.frontPalm && !rightWing.hand.behind && !rightWing.hand.front)
        parent: rightWing.hand.behind ? root.backLayer : root
    }
    // 披肩（单侧/双侧）与细围巾在抬臂时按受力位置翻折，其余垂饰由 PetPaint 按接缝摆动。
    PetPaint {
        id: collar
        visible: !root.customBody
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
                CapeFold { art: root.pose.art; cape: root.pose.cape }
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
    // 一段式短翅持物时，臂身留在衣领后不穿围脖，仅将兵器、圆掌与拇指置于衣领前方。
    // 常驻仅含掌心的轻量节点并通过 visible 切换，避免招式越过衣领高度时反复创建销毁 Loader。
    Repeater {
        model: 2
        PetHand {
            id: frontPalmLayer
            required property int index
            readonly property var palmHand: frontPalmLayer.index === 0 ? root.pose.hands.leftHand : root.pose.hands.rightHand
            readonly property bool activeFrontPalm: !!(frontPalmLayer.palmHand.frontPalm && !frontPalmLayer.palmHand.behind && !frontPalmLayer.palmHand.front)
            hand: frontPalmLayer.palmHand
            art: root.pose.art
            showArm: false
            showPalm: frontPalmLayer.activeFrontPalm
            visible: frontPalmLayer.activeFrontPalm && frontPalmLayer.handVisible
            z: 1
        }
    }
    Shape {
        x: root.mouthPoint.x; y: root.mouthPoint.y
        width: 16; height: 16
        transformOrigin: Item.TopLeft
        rotation: root.pose.plate.angle * 180 / Math.PI
        visible: !root.customBody && !root.customMouth && root.pose.yawn > .025
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: 0; fillColor: "#3c2d24"
            PathSvg { path: Face.yawnPath(root.pose.yawn) }
        }
    }
}
