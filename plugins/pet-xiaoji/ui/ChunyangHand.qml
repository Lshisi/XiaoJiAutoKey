import QtQuick
import QtQuick.Shapes

Item {
    id: root
    required property var hand
    required property var paint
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
            strokeColor: root.paint.ink; strokeWidth: 3.2
            joinStyle: ShapePath.RoundJoin
            fillGradient: LinearGradient {
                x1: -6; y1: 12; x2: 12; y2: root.artwork.span
                GradientStop { position: 0; color: root.paint.top }
                GradientStop { position: .69; color: root.paint.middle }
                GradientStop { position: 1; color: root.paint.underside }
            }
            PathSvg { path: root.artwork.shape }
        }
    }
}
