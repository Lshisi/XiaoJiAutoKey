pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "PetAnatomy.js" as Anatomy
import "PetNormal.js" as Normal

Item {
    id: root
    required property var pose
    readonly property var normal: root.pose ? root.pose.normal : null
    readonly property var particles: root.normal ? root.normal.particles : []
    readonly property var bubble: root.normal ? root.normal.bubble : null
    visible: !!root.normal
    Accessible.ignored: true

    Repeater {
        model: root.particles.length
        delegate: Item {
            id: token
            required property int index
            readonly property var item: root.particles[token.index]
            readonly property string kind: token.item ? token.item.kind : ""
            visible: !!token.item && token.item.opacity > 0.02
            x: token.item ? token.item.x : 0
            y: token.item ? token.item.y : 0

            Rectangle {
                visible: token.kind === "mote"
                readonly property real side: token.item ? token.item.size * 2.4 : 0
                x: -side / 2; y: -side / 2
                width: side; height: side
                color: token.item ? Qt.alpha(token.item.color, token.item.opacity) : "transparent"
            }

            Shape {
                visible: token.kind !== "mote"
                scale: token.item ? token.item.size : 1
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    fillColor: token.item ? Qt.alpha(token.item.color, token.item.opacity) : "transparent"
                    strokeWidth: -1
                    PathSvg {
                        path: token.kind === "heart" ? Normal.shapes.heart
                            : token.kind === "dust" ? Normal.shapes.dust
                            : token.kind === "ginkgo" ? Normal.shapes.ginkgo
                            : token.kind === "note" ? Normal.shapes.note
                            : token.kind === "butterfly" ? Normal.shapes.butterfly
                            : Normal.shapes.star
                    }
                }
                ShapePath {
                    fillColor: token.item && token.kind === "heart"
                        ? Qt.alpha(token.item.accent, token.item.opacity) : "transparent"
                    strokeWidth: -1
                    PathSvg { path: Normal.shapes.heartShine }
                }
            }
        }
    }

    Rectangle {
        id: speech
        visible: !!(root.bubble && root.bubble.text.length > 0 && root.bubble.opacity > 0.02)
        x: root.bubble ? Math.max(Anatomy.normalCanvas.left + 12, Math.min(Anatomy.normalCanvas.left + Anatomy.normalCanvas.width - 12 - width, root.bubble.x - width / 2)) : 0
        y: root.bubble ? root.bubble.y - height / 2 : 0
        width: Math.min(340, label.implicitWidth + 24)
        height: 28
        radius: 14
        color: Qt.rgba(0.97, 0.99, 1.0, root.bubble ? root.bubble.opacity * 0.94 : 0)
        border.width: 1.5
        border.color: Qt.rgba(0.45, 0.72, 0.82, root.bubble ? root.bubble.opacity * 0.85 : 0)
        Text {
            id: label
            anchors.centerIn: parent
            width: Math.min(316, implicitWidth)
            text: root.bubble ? root.bubble.text : ""
            color: Qt.rgba(0.14, 0.30, 0.37, root.bubble ? root.bubble.opacity : 0)
            font.pixelSize: 14
            font.weight: Font.Medium
            elide: Text.ElideRight
            Accessible.ignored: true
        }
    }
}
