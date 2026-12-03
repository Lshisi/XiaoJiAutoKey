import QtQuick
import QtQuick.Shapes
import "PetRig.js" as Rig

Item {
    id: root
    required property var pose
    readonly property var m: root.pose.plate.matrix
    readonly property var gaze: root.pose.parts.eyesOpen
    readonly property bool ready: ink.status === Image.Ready && closed.status === Image.Ready
    readonly property bool failed: ink.status === Image.Error || closed.status === Image.Error
    transform: Matrix4x4 {
        matrix: Qt.matrix4x4(root.m[0], root.m[2], 0, root.m[4], root.m[1], root.m[3], 0, root.m[5],
                             0, 0, 1, 0, 0, 0, 0, 1)
    }
    Accessible.ignored: true
    ChunyangLayer { id: ink; art: root.pose.art; part: "eyesOpen" }
    ShaderEffectSource {
        id: pigment
        sourceItem: ink
        hideSource: true
        width: 0; height: 0
        smooth: true
    }
    Shape {
        x: ink.bounds[0]; y: ink.bounds[1]
        width: ink.width; height: ink.height
        visible: root.pose.eyeOpen > .02 && root.ready
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeWidth: -1
            fillColor: "transparent"
            fillItem: pigment
            fillTransform: Qt.matrix4x4(1, 0, 0, root.gaze[1], 0, 1, 0, root.gaze[2],
                                       0, 0, 1, 0, 0, 0, 0, 1)
            PathSvg { path: root.pose.lidPath }
        }
    }
    ChunyangLayer {
        id: closed
        art: root.pose.art
        part: "eyesClosed"
        x: bounds[0]; y: bounds[1]
        opacity: 1 - Rig.smooth(.04, .22, root.pose.eyeOpen)
        visible: opacity > 0
    }
}
