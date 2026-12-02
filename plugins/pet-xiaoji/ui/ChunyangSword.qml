import QtQuick
import QtQuick.Shapes
import "ChunyangData.js" as Art

Item {
    id: root
    required property var pose
    required property var theme
    readonly property var weapon: root.pose.sword
    readonly property var rect: Art.rects.sword
    readonly property bool failed: artwork.status === Image.Error || silk.failed
    readonly property bool ready: artwork.status === Image.Ready && silk.ready
    anchors.fill: parent
    z: root.weapon.front ? 2 : -1
    Accessible.ignored: true

    ChunyangTassel { id: silk; tassel: root.weapon.tassel }
    Item {
        x: root.weapon.x; y: root.weapon.y
        rotation: root.weapon.angle * 180 / Math.PI
        transformOrigin: Item.TopLeft
        Item {
            transform: Scale { xScale: Art.weapon.scale * root.weapon.depth; yScale: Art.weapon.scale }
            Item {
                x: root.rect[0]; y: root.rect[1]
                width: root.weapon.exposed - root.rect[0]; height: root.rect[3]
                clip: !root.weapon.front
                ChunyangLayer { id: artwork; part: "sword" }
                Shape {
                    x: -root.rect[0]; y: -root.rect[1]
                    opacity: root.weapon.sheen
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath { fillColor: "white"; strokeWidth: -1; PathSvg { path: Art.weapon.reflection } }
                }
            }
        }
    }
    ChunyangSwordEffect { mark: root.weapon.fx.wave; motif: "wave"; accent: root.theme.primaryFill }
    ChunyangSwordEffect { mark: root.weapon.fx.ripple; motif: "ripple"; accent: root.theme.primaryFill }
    ChunyangSwordEffect { mark: root.weapon.fx.shards; motif: "shards"; accent: root.theme.primaryFill }
}
