import QtQuick
import QtQuick.Shapes
import "DeskReach.js" as Desk

Item {
    id: root
    required property var hand
    readonly property var artwork: root.hand.art
    x: root.hand.x; y: root.hand.y
    z: root.hand.front ? 1 : 0
    rotation: root.hand.angle
    transformOrigin: Item.TopLeft
    Accessible.ignored: true

    Shape {
        width: 52; height: root.artwork.span + 4
        transform: Scale { xScale: root.hand.side }
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: Desk.paint.ink; strokeWidth: 3.2
            joinStyle: ShapePath.RoundJoin
            fillGradient: LinearGradient {
                x1: -6; y1: 12; x2: 12; y2: root.artwork.span
                GradientStop { position: 0; color: Desk.paint.top }
                GradientStop { position: .69; color: Desk.paint.middle }
                GradientStop { position: 1; color: Desk.paint.underside }
            }
            PathSvg { path: root.artwork.shape }
        }
    }
}
