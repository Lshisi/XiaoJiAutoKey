pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes

Item {
    id: root
    required property var pose
    readonly property var m: root.pose.plate.matrix
    readonly property var pe: root.pose.pixelEyes
    readonly property bool ready: true
    readonly property bool failed: false
    transform: Matrix4x4 {
        matrix: Qt.matrix4x4(root.m[0], root.m[2], 0, root.m[4], root.m[1], root.m[3], 0, root.m[5],
                             0, 0, 1, 0, 0, 0, 0, 1)
    }
    Accessible.ignored: true

    Repeater {
        model: root.pe ? root.pe.eyes.length : 0
        delegate: Item {
            id: eyeToken
            required property int index
            readonly property var eye: root.pe.eyes[eyeToken.index]
            x: eyeToken.eye.cx
            y: eyeToken.eye.cy
            transform: Scale { xScale: eyeToken.eye.sx; yScale: eyeToken.eye.sy }
            Shape {
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.pe.colors.ink
                    PathSvg { path: eyeToken.eye.ink }
                }
            }
            Shape {
                visible: !!eyeToken.eye.iris
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: eyeToken.eye.irisColor || root.pe.colors.ink
                    PathSvg { path: eyeToken.eye.iris || "" }
                }
            }
            Shape {
                x: eyeToken.eye.wx; y: eyeToken.eye.wy
                width: 1; height: 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeWidth: -1
                    fillColor: root.pe.colors.white
                    PathSvg { path: eyeToken.eye.white }
                }
            }
        }
    }
}
