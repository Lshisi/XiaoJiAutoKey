import QtQuick
import QtQuick.Shapes
import "KeyboardLayout.js" as Board

Item {
    id: root
    required property var pose
    required property var palette
    readonly property bool ready: base.status === Image.Ready
    readonly property bool failed: base.status === Image.Error
    x: root.pose.mouseX - width / 2; y: root.pose.mouseY - height / 2
    width: Board.mouse.width; height: Board.mouse.height
    scale: root.pose.board.mouse.width / Board.mouse.width
    rotation: Board.mouse.rotation * 180 / Math.PI
    transformOrigin: Item.Center
    Accessible.ignored: true
    Item {
        x: 22.5; y: 27.5; width: 1; height: 1
        Image {
            id: base
            x: -22.5; y: -27.5; width: 45; height: 55
            source: "../skins/keyboard/kurocat-mouse.svg"
            sourceSize: Qt.size(180, 220)
            asynchronous: true
            smooth: true
            mipmap: true
        }
        Rectangle {
            visible: !!root.palette.mouseColor
            x: -18; y: -22.5; width: 36; height: 45; radius: 18
            color: root.palette.mouseColor || "transparent"
            opacity: .65
        }
        Shape {
            width: 45; height: 55
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                fillColor: Qt.alpha(root.palette.pressedTop, root.pose.mouseLeft); strokeWidth: -1
                startX: 0; startY: 0.5
                PathQuad { controlX: 9.62; controlY: 0.4; x: 18; y: -0.8 }
                PathArc { x: 0; y: 22.5; radiusX: 18; radiusY: 22.5; direction: PathArc.Clockwise }
                PathLine { x: 0; y: 0.5 }
            }
            ShapePath {
                fillColor: Qt.alpha(root.palette.accentTop, root.pose.mouseRight); strokeWidth: -1
                startX: 0; startY: 0.5
                PathQuad { controlX: -9.62; controlY: 0.4; x: -18; y: -0.8 }
                PathArc { x: 0; y: 22.5; radiusX: 18; radiusY: 22.5; direction: PathArc.Counterclockwise }
                PathLine { x: 0; y: 0.5 }
            }
            ShapePath {
                fillColor: "transparent"; strokeColor: "#8f2a2d34"; strokeWidth: 1.25
                startX: -18; startY: -0.8
                PathQuad { controlX: 0; controlY: 1.8; x: 18; y: -0.8 }
            }
            ShapePath {
                fillColor: "transparent"; strokeColor: "#a82a2d34"; strokeWidth: 1.3
                startX: 0; startY: 0.6
                PathLine { x: 0; y: 22.5 }
            }
        }
        Rectangle { x: -2.5; y: 4.2; width: 5; height: 9.4; radius: 2.5; color: "#2d2f36" }
        Rectangle { x: -1.7; y: 5 + root.pose.mouseMiddle * 0.8; width: 3.4; height: 7.6; radius: 1.7; color: Math.max(root.pose.mouseMiddle, root.pose.wheel) > 0.12 ? root.palette.accentTop : "#6b6f78" }
        Rectangle { x: -1; y: 8.8 + root.pose.mouseMiddle * 0.8; width: 2; height: 0.8; color: "#73ffffff" }
        Text {
            x: 2.4; y: 9 + root.pose.mouseLeft * 0.9; width: 10; height: 10
            text: "L"; font.family: "Segoe UI"; font.pixelSize: 8; font.weight: Font.ExtraBold
            horizontalAlignment: Text.AlignHCenter
            color: root.pose.mouseLeft > 0.12 ? root.palette.pressedInk : "#8f484c56"
        }
        Text {
            x: -12.4; y: 9 + root.pose.mouseRight * 0.9; width: 10; height: 10
            text: "R"; font.family: "Segoe UI"; font.pixelSize: 8; font.weight: Font.ExtraBold
            horizontalAlignment: Text.AlignHCenter
            color: root.pose.mouseRight > 0.12 ? root.palette.accentInk : "#8f484c56"
        }
    }
}
