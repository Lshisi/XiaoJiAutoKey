pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes

Item {
    id: root
    required property var hand
    required property var art
    readonly property var geom: root.hand.art
    readonly property var colors: root.art.chubbyArm.colors
    readonly property var blobSprite: root.hand.art.blob
    readonly property var palmSprite: root.hand.art.palm
    readonly property bool ready: true
    readonly property bool failed: false
    x: root.hand.x; y: root.hand.y
    z: root.hand.front ? 1 : 0
    rotation: root.hand.angle
    transformOrigin: Item.TopLeft
    Accessible.ignored: true

    // Pass 1: Unified silhouette ink (open-root arm side edges + palm outline)
    Repeater {
        model: root.geom.edges.length
        Shape {
            id: edgeShape
            required property int index
            visible: root.geom.hasArm
            x: root.geom.edges[edgeShape.index][0]
            y: root.geom.edges[edgeShape.index][1]
            width: 1; height: 1
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeWidth: -1
                fillColor: root.colors.ink
                PathSvg { path: root.blobSprite.edge }
            }
        }
    }
    Shape {
        x: root.geom.palmX
        y: root.geom.palmY
        width: 1; height: 1
        transform: Scale { xScale: root.geom.palmSx; yScale: root.geom.palmSy }
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.ink
            PathSvg { path: root.palmSprite.ink }
        }
    }
    // Pass 2: Arm interior fill & shading (bridges shoulder root and fuses wrist cleanly)
    Item {
        visible: root.geom.hasArm
        Repeater {
            model: root.geom.joints.length
            Shape {
                id: armBaseShape
                required property int index
                x: root.geom.joints[armBaseShape.index][0]
                y: root.geom.joints[armBaseShape.index][1]
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.armBase
                    PathSvg { path: root.blobSprite.base }
                }
            }
        }
        Repeater {
            model: root.geom.joints.length
            Shape {
                id: armLightShape
                required property int index
                visible: armLightShape.index > 0
                x: root.geom.joints[armLightShape.index][0] + root.geom.lightOffset[0]
                y: root.geom.joints[armLightShape.index][1] + root.geom.lightOffset[1]
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.armLight
                    PathSvg { path: root.blobSprite.pip }
                }
            }
        }
        Repeater {
            model: root.geom.joints.length
            Shape {
                id: armShadeShape
                required property int index
                visible: armShadeShape.index > 0
                x: root.geom.joints[armShadeShape.index][0] - root.geom.lightOffset[0]
                y: root.geom.joints[armShadeShape.index][1] - root.geom.lightOffset[1]
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.colors.armShade
                    PathSvg { path: root.blobSprite.pip }
                }
            }
        }
    }
    // Pass 3: Palm interior fill & pixel highlights/shadows
    Shape {
        x: root.geom.palmX
        y: root.geom.palmY
        width: 1; height: 1
        transform: Scale { xScale: root.geom.palmSx; yScale: root.geom.palmSy }
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.palmBase
            PathSvg { path: root.palmSprite.base }
        }
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.palmLight
            PathSvg { path: root.palmSprite.light }
        }
        ShapePath {
            strokeWidth: -1
            fillColor: root.colors.palmShade
            PathSvg { path: root.palmSprite.shade }
        }
    }
}
