import QtQuick
import QtQuick.Shapes
import "SwordFx.js" as Fx

Item {
    id: root
    required property var mark
    required property string motif
    required property color accent
    property color frost: Fx.frost
    property color glint: Fx.glint
    readonly property var paths: Fx.art[root.motif]
    x: root.mark.x; y: root.mark.y
    rotation: root.mark.angle * 180 / Math.PI
    transformOrigin: Item.TopLeft
    opacity: root.mark.opacity
    visible: opacity > 0
    Accessible.ignored: true

    Shape {
        transform: Scale { xScale: root.mark.sx; yScale: root.mark.sy }
        preferredRendererType: Shape.CurveRenderer
        ShapePath { strokeWidth: -1; fillColor: root.accent; PathSvg { path: root.paths[0] } }
        ShapePath { strokeWidth: -1; fillColor: root.frost; PathSvg { path: root.paths[1] } }
        ShapePath { strokeWidth: -1; fillColor: root.glint; PathSvg { path: root.paths[2] } }
    }
}
