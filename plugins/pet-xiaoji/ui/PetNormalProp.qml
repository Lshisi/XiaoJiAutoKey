pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "PetNormal.js" as Normal
import "normal/NormalStrokeKit.js" as Kit

Item {
    id: root
    required property var pose
    property int propIndex: 0
    readonly property var propList: root.pose
        ? (root.pose.normal && root.pose.normal.props ? root.pose.normal.props : (root.pose.backProps || []))
        : []
    readonly property var prop: root.propIndex < root.propList.length ? root.propList[root.propIndex] : null
    readonly property bool hasProp: !!(root.prop && root.prop.visible)
    readonly property bool sceneVisible: root.hasProp && !root.prop.held
    readonly property string basePart: {
        const kit = root.pose && root.pose.art ? root.pose.art.normalKit : null
        const parts = Kit.kitPropParts(kit)
        return parts.length ? parts[Math.min(root.propIndex, parts.length - 1)] : "body"
    }
    readonly property bool ready: !root.sceneVisible || image.status === Image.Ready
    readonly property bool failed: root.sceneVisible && image.status === Image.Error
    visible: root.sceneVisible
    opacity: root.hasProp && root.prop.opacity !== undefined ? root.prop.opacity : 1
    Accessible.ignored: true

    Item {
        id: anchor
        x: root.hasProp ? root.prop.x : 0
        y: root.hasProp ? root.prop.y : 0
        rotation: root.hasProp ? root.prop.angleDeg : 0
        transformOrigin: Item.TopLeft
        Item {
            id: scaler
            transform: Scale {
                xScale: root.hasProp && root.prop.scaleX !== undefined ? root.prop.scaleX : 1
                yScale: root.hasProp && root.prop.scaleY !== undefined ? root.prop.scaleY : 1
            }
            Item {
                id: sprite
                visible: root.sceneVisible
                x: root.hasProp ? -root.prop.width / 2 : 0
                y: root.hasProp ? -root.prop.height / 2 : 0
                width: root.hasProp ? root.prop.width : 0
                height: root.hasProp ? root.prop.height : 0
                PetLayer {
                    id: image
                    art: root.pose.art
                    // 兵器与挥砍变体贴图极小，使用同步读取避免切换变体帧时拉低 PetSprite.ready 暂停动画时钟。
                    asynchronous: false
                    part: root.sceneVisible ? root.prop.part : root.basePart
                    width: sprite.width
                    height: sprite.height
                }
                Shape {
                    visible: root.hasProp && root.prop.glint > 0.04
                    x: root.hasProp ? root.prop.width * (0.48 + (1 - root.prop.glint) * 0.34) : 0
                    y: root.hasProp ? root.prop.height * 0.5 : 0
                    opacity: root.hasProp ? root.prop.glint * 0.92 : 0
                    scale: root.hasProp ? 3.2 + root.prop.glint * 1.4 : 1
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath {
                        fillColor: root.hasProp ? root.prop.accent : "#eefaff"
                        strokeWidth: -1
                        PathSvg { path: Normal.shapes.star }
                    }
                }
            }
        }
    }
}
