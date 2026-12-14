pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "PetNormal.js" as Normal

Item {
    id: root
    required property var pose
    property int propIndex: 0
    readonly property var propList: root.pose
        ? (root.pose.normal && root.pose.normal.props ? root.pose.normal.props : (root.pose.backProps || []))
        : []
    readonly property var prop: root.propIndex < root.propList.length ? root.propList[root.propIndex] : null
    readonly property bool hasProp: !!(root.prop && root.prop.visible)
    readonly property bool ready: !root.hasProp || image.status === Image.Ready
    readonly property bool failed: root.hasProp && image.status === Image.Error
    visible: root.hasProp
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
                visible: root.hasProp
                x: root.hasProp ? -root.prop.width / 2 : 0
                y: root.hasProp ? -root.prop.height / 2 : 0
                width: root.hasProp ? root.prop.width : 0
                height: root.hasProp ? root.prop.height : 0
                PetLayer {
                    id: image
                    art: root.pose.art
                    part: root.hasProp ? root.prop.part : "body"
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
