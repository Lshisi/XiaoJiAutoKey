import QtQuick
import QtQuick.Shapes
import "ChunyangData.js" as Art

Item {
    id: root
    required property var tassel
    readonly property var knotRect: Art.rects.swordKnot
    readonly property bool ready: knot.status === Image.Ready
    readonly property bool failed: knot.status === Image.Error
    anchors.fill: parent
    Accessible.ignored: true
    Shape {
        anchors.fill: parent
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            fillColor: "transparent"; strokeColor: Art.weapon.cordColor
            strokeWidth: Art.weapon.cordWidth * Art.weapon.scale
            capStyle: ShapePath.RoundCap
            startX: root.tassel.x; startY: root.tassel.y
            PathQuad {
                controlX: root.tassel.controlX; controlY: root.tassel.controlY
                x: root.tassel.knotX; y: root.tassel.knotY
            }
        }
        ShapePath {
            fillColor: root.tassel.paint.fill; strokeColor: root.tassel.paint.edge; strokeWidth: 1.45 * Art.weapon.scale
            joinStyle: ShapePath.RoundJoin
            PathSvg { path: root.tassel.silk }
        }
        ShapePath {
            fillColor: root.tassel.paint.shade; strokeWidth: 0
            PathSvg { path: root.tassel.shade }
        }
        ShapePath {
            fillColor: "transparent"; strokeColor: root.tassel.paint.thread; strokeWidth: 1.15 * Art.weapon.scale
            PathSvg { path: root.tassel.thread }
        }
    }
    Item {
        x: root.tassel.knotX; y: root.tassel.knotY
        rotation: root.tassel.angle * 180 / Math.PI
        transformOrigin: Item.TopLeft
        ChunyangLayer {
            id: knot
            part: "swordKnot"
            x: root.knotRect[0] * Art.weapon.scale
            y: root.knotRect[1] * Art.weapon.scale
            width: root.knotRect[2] * Art.weapon.scale
            height: root.knotRect[3] * Art.weapon.scale
        }
    }
}
