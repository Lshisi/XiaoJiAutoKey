pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes

Item {
    id: root
    required property var hand
    required property var paint
    required property var art
    property var skin: null
    readonly property PetLayer handPaint: painted.status === Loader.Ready ? painted.item as PetLayer : null
    readonly property bool ready: (!painted.active || (root.handPaint !== null && root.handPaint.status === Image.Ready))
        && (!procedural.active || procedural.status === Loader.Ready)
    readonly property bool failed: painted.status === Loader.Error || procedural.status === Loader.Error
        || (root.handPaint !== null && root.handPaint.status === Image.Error)
    x: root.hand.x; y: root.hand.y
    z: root.hand.front ? 1 : 0
    rotation: root.hand.angle
    transformOrigin: Item.TopLeft
    Accessible.ignored: true

    Loader {
        id: painted
        active: root.skin !== null
        asynchronous: true
        transform: Matrix4x4 {
            id: placement
            readonly property var m: root.hand.paint
            matrix: root.skin ? Qt.matrix4x4(placement.m[0], placement.m[2], 0, placement.m[4],
                                            placement.m[1], placement.m[3], 0, placement.m[5],
                                            0, 0, 1, 0, 0, 0, 0, 1)
                             : Qt.matrix4x4(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
        }
        sourceComponent: Component {
            PetLayer {
                id: handImage
                art: root.art; part: root.skin.part
                x: handImage.bounds[0]; y: handImage.bounds[1]
            }
        }
    }
    Loader {
        id: procedural
        active: root.skin === null
        sourceComponent: Component {
            Item {
                LinearGradient {
                    id: featherFill
                    x1: -6; y1: 12; x2: 12; y2: root.hand.art.span
                    GradientStop { position: 0; color: root.paint.top }
                    GradientStop { position: .69; color: root.paint.middle }
                    GradientStop { position: 1; color: root.paint.underside }
                }
                Shape {
                    width: 52; height: root.hand.art.span + 4
                    transform: Scale { xScale: root.hand.side }
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath {
                        strokeColor: root.paint.ink; strokeWidth: 3.2
                        joinStyle: ShapePath.RoundJoin
                        fillColor: "transparent"; fillGradient: featherFill
                        PathSvg { path: root.hand.art.shape }
                    }
                }
            }
        }
    }
}
