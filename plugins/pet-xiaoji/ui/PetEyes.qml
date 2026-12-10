pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "PetExpression.js" as Face
import "PetRig.js" as Rig

Item {
    id: root
    required property var pose
    readonly property var m: root.pose.plate.matrix
    readonly property bool isPixel: !!root.pose.art.pixelEyes
    readonly property var pe: root.pose.pixelEyes
    readonly property Item legacyItem: legacyLoader.status === Loader.Ready ? legacyLoader.item : null
    readonly property bool ready: root.isPixel || (root.legacyItem !== null && root.legacyItem.ready)
    readonly property bool failed: !root.isPixel && (legacyLoader.status === Loader.Error
        || (root.legacyItem !== null && root.legacyItem.failed))
    transform: Matrix4x4 {
        matrix: Qt.matrix4x4(root.m[0], root.m[2], 0, root.m[4], root.m[1], root.m[3], 0, root.m[5],
                             0, 0, 1, 0, 0, 0, 0, 1)
    }
    Accessible.ignored: true

    Loader {
        active: root.isPixel && root.pe !== null
        sourceComponent: Component {
            Item {
                Accessible.ignored: true
                Repeater {
                    model: root.pe.eyes.length
                    Item {
                        required property int index
                        readonly property var eye: root.pe.eyes[index]
                        x: eye.cx
                        y: eye.cy
                        transform: Scale { xScale: eye.sx; yScale: eye.sy }
                        Shape {
                            width: 1; height: 1
                            preferredRendererType: Shape.CurveRenderer
                            ShapePath {
                                strokeWidth: -1
                                fillColor: root.pe.colors.ink
                                PathSvg { path: eye.ink }
                            }
                        }
                        Shape {
                            visible: !!eye.iris
                            width: 1; height: 1
                            preferredRendererType: Shape.CurveRenderer
                            ShapePath {
                                strokeWidth: -1
                                fillColor: eye.irisColor || root.pe.colors.ink
                                PathSvg { path: eye.iris || "" }
                            }
                        }
                        Shape {
                            x: eye.wx; y: eye.wy
                            width: 1; height: 1
                            preferredRendererType: Shape.CurveRenderer
                            ShapePath {
                                strokeWidth: -1
                                fillColor: root.pe.colors.white
                                PathSvg { path: eye.white }
                            }
                        }
                    }
                }
            }
        }
    }

    Loader {
        id: legacyLoader
        active: !root.isPixel
        sourceComponent: Component {
            Item {
                readonly property var gaze: root.pose.parts.eyesOpen
                readonly property var sourceSize: root.pose.art.eyePart ? root.pose.art.sourceSizes[root.pose.art.eyePart] : [120, 124]
                readonly property bool ready: ink.status === Image.Ready
                readonly property bool failed: ink.status === Image.Error
                Accessible.ignored: true
                Image {
                    id: ink
                    width: root.pose.art.eyeSize[0]; height: root.pose.art.eyeSize[1]
                    source: root.pose.art.eyePart
                        ? Qt.resolvedUrl("../skins/" + root.pose.art.id + "/hd/" + root.pose.art.eyePart + ".png")
                        : Qt.resolvedUrl("../skins/common/eye.png")
                    sourceSize: Qt.size(sourceSize[0], sourceSize[1])
                    asynchronous: true
                    smooth: true
                    mipmap: true
                }
                ShaderEffectSource { id: pigment; sourceItem: ink; hideSource: true; width: 0; height: 0; smooth: true }
                Repeater {
                    model: root.pose.art.eyeCenters
                    Shape {
                        required property var modelData
                        x: modelData[0] - root.pose.art.eyeSize[0] / 2
                        y: modelData[1] - root.pose.art.eyeSize[1] / 2
                        width: root.pose.art.eyeSize[0]; height: root.pose.art.eyeSize[1]
                        visible: root.pose.eyeOpen > .02 && ready
                        preferredRendererType: Shape.CurveRenderer
                        ShapePath {
                            strokeWidth: -1; fillColor: "transparent"; fillItem: pigment
                            fillTransform: Qt.matrix4x4(1, 0, 0, gaze[1], 0, 1, 0, gaze[2],
                                                       0, 0, 1, 0, 0, 0, 0, 1)
                            PathSvg { path: Face.eyeAperture(root.pose.art, root.pose.eyeOpen) }
                        }
                    }
                }
                Shape {
                    width: 260; height: 180
                    opacity: 1 - Rig.smooth(.04, .22, root.pose.eyeOpen)
                    visible: opacity > 0
                    preferredRendererType: Shape.CurveRenderer
                    ShapePath {
                        fillColor: "transparent"; strokeColor: "#35231f"; strokeWidth: 3.1
                        capStyle: ShapePath.RoundCap
                        PathSvg { path: Face.closedEyes(root.pose.art) }
                    }
                }
            }
        }
    }
}
