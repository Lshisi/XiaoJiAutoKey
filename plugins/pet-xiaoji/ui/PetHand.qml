pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes

Item {
    id: root
    required property var hand
    required property var paint
    required property var art
    property var skin: null
    readonly property bool isChubby: !!root.art.chubbyArm
    readonly property PetLayer handPaint: painted.status === Loader.Ready ? painted.item as PetLayer : null
    readonly property bool ready: (!painted.active || (root.handPaint !== null && root.handPaint.status === Image.Ready))
        && (!chubby.active || chubby.status === Loader.Ready)
        && (!procedural.active || procedural.status === Loader.Ready)
    readonly property bool failed: painted.status === Loader.Error || chubby.status === Loader.Error || procedural.status === Loader.Error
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
        sourceComponent: Component {
            PetLayer {
                id: handImage
                readonly property var m: root.skin.matrix
                art: root.art; part: root.skin.part
                transform: Matrix4x4 {
                    matrix: Qt.matrix4x4(handImage.m[0], handImage.m[2], 0, handImage.m[4],
                                         handImage.m[1], handImage.m[3], 0, handImage.m[5],
                                         0, 0, 1, 0, 0, 0, 0, 1)
                }
            }
        }
    }
    Loader {
        id: chubby
        active: root.skin === null && root.isChubby
        sourceComponent: chubbyPalm
    }
    Loader {
        id: procedural
        active: root.skin === null && !root.isChubby
        sourceComponent: smoothPalm
    }
    Component {
        id: chubbyPalm
        Item {
            id: chubbyRig
            readonly property var geom: root.hand.art
            readonly property var colors: root.art.chubbyArm.colors
            readonly property var blobSprite: root.hand.art.blob
            readonly property var palmSprite: root.hand.art.palm
            // Pass 1: Unified silhouette ink (open-root arm side edges + palm outline)
            Repeater {
                model: chubbyRig.geom.edges.length
                Shape {
                    required property int index
                    visible: chubbyRig.geom.hasArm
                    x: chubbyRig.geom.edges[index][0]
                    y: chubbyRig.geom.edges[index][1]
                    width: 1; height: 1
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath {
                        strokeWidth: -1
                        fillColor: chubbyRig.colors.ink
                        PathSvg { path: chubbyRig.blobSprite.edge }
                    }
                }
            }
            Shape {
                x: chubbyRig.geom.palmX
                y: chubbyRig.geom.palmY
                width: 1; height: 1
                transform: Scale { xScale: chubbyRig.geom.palmSx; yScale: chubbyRig.geom.palmSy }
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: chubbyRig.colors.ink
                    PathSvg { path: chubbyRig.palmSprite.ink }
                }
            }
            // Pass 2: Arm interior fill & shading (bridges shoulder root and fuses wrist cleanly)
            Item {
                visible: chubbyRig.geom.hasArm
                Repeater {
                    model: chubbyRig.geom.joints.length
                    Shape {
                        required property int index
                        x: chubbyRig.geom.joints[index][0]
                        y: chubbyRig.geom.joints[index][1]
                        width: 1; height: 1
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            strokeWidth: -1
                            fillColor: chubbyRig.colors.armBase
                            PathSvg { path: chubbyRig.blobSprite.base }
                        }
                    }
                }
                Repeater {
                    model: chubbyRig.geom.joints.length
                    Shape {
                        required property int index
                        visible: index > 0
                        x: chubbyRig.geom.joints[index][0] + chubbyRig.geom.lightOffset[0]
                        y: chubbyRig.geom.joints[index][1] + chubbyRig.geom.lightOffset[1]
                        width: 1; height: 1
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            strokeWidth: -1
                            fillColor: chubbyRig.colors.armLight
                            PathSvg { path: chubbyRig.blobSprite.pip }
                        }
                    }
                }
                Repeater {
                    model: chubbyRig.geom.joints.length
                    Shape {
                        required property int index
                        visible: index > 0
                        x: chubbyRig.geom.joints[index][0] - chubbyRig.geom.lightOffset[0]
                        y: chubbyRig.geom.joints[index][1] - chubbyRig.geom.lightOffset[1]
                        width: 1; height: 1
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            strokeWidth: -1
                            fillColor: chubbyRig.colors.armShade
                            PathSvg { path: chubbyRig.blobSprite.pip }
                        }
                    }
                }
            }
            // Pass 3: Palm interior fill & pixel highlights/shadows
            Shape {
                x: chubbyRig.geom.palmX
                y: chubbyRig.geom.palmY
                width: 1; height: 1
                transform: Scale { xScale: chubbyRig.geom.palmSx; yScale: chubbyRig.geom.palmSy }
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: chubbyRig.colors.palmBase
                    PathSvg { path: chubbyRig.palmSprite.base }
                }
                ShapePath {
                    strokeWidth: -1
                    fillColor: chubbyRig.colors.palmLight
                    PathSvg { path: chubbyRig.palmSprite.light }
                }
                ShapePath {
                    strokeWidth: -1
                    fillColor: chubbyRig.colors.palmShade
                    PathSvg { path: chubbyRig.palmSprite.shade }
                }
            }
        }
    }
    Component {
        id: smoothPalm
        Item {
            LinearGradient {
                id: featherFill
                x1: -6; y1: 12; x2: 12; y2: root.hand.art.shadeSpan
                GradientStop { position: 0; color: root.paint.top }
                GradientStop { position: .69; color: root.paint.middle }
                GradientStop { position: 1; color: root.paint.underside }
            }
            Shape {
                width: 52; height: root.hand.art.span + 4
                transform: Scale { xScale: root.hand.side }
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: root.paint.ink; strokeWidth: root.paint.strokeWidth || 3.2
                    joinStyle: root.art.pixelArt ? ShapePath.MiterJoin : ShapePath.RoundJoin
                    fillColor: "transparent"; fillGradient: featherFill
                    PathSvg { path: root.hand.art.shape }
                }
            }
        }
    }
}
