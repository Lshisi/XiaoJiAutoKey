pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "PetNormal.js" as Normal

Item {
    id: root
    required property var pose
    readonly property var normal: root.pose ? root.pose.normal : null
    readonly property var particles: root.normal ? root.normal.particles : []
    visible: !!root.normal
    Accessible.ignored: true

    Repeater {
        model: 24
        delegate: Item {
            id: token
            required property int index
            readonly property var item: token.index < root.particles.length ? root.particles[token.index] : null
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
                visible: token.kind !== "" && token.kind !== "mote"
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
                            : token.kind === "diamond" ? Normal.shapes.diamond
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
}
