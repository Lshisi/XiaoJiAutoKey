pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "KeyBubbles.js" as Feedback

Item {
    id: root
    required property var bubbles
    required property var palette
    Accessible.ignored: true

    Repeater {
        model: Feedback.limit + Feedback.clickLimit
        delegate: Item {
            id: cap
            required property int index
            readonly property var bubble: root.bubbles[cap.index]
            readonly property int button: cap.bubble && cap.bubble.button ? cap.bubble.button : 0
            visible: !!cap.bubble
            width: cap.bubble ? cap.bubble.width : 0
            height: cap.button ? 19 : 24
            x: cap.bubble ? cap.bubble.x - width / 2 : 0
            y: cap.bubble ? cap.bubble.y - height / 2 : 0
            scale: cap.bubble ? cap.bubble.scale : 1
            opacity: cap.bubble ? cap.bubble.opacity : 0
            rotation: cap.bubble ? cap.bubble.tilt : 0
            Rectangle { y: cap.button ? 1.6 : 2.2; width: cap.width; height: cap.height; radius: 5.5; color: cap.button ? "#22242a" : "#c8cac6" }
            Rectangle {
                width: cap.width; height: cap.height - 1.3; radius: 5.5
                color: cap.button === 1 ? root.palette.pressedTop : cap.button ? root.palette.accentTop : "#ffffff"
                border.color: "#6b26282e"; border.width: 1
                Text {
                    anchors.centerIn: parent
                    text: cap.bubble && !cap.bubble.space ? cap.bubble.label : ""
                    color: cap.button === 1 ? root.palette.pressedInk : cap.button ? root.palette.accentInk : "#1e2025"
                    font.family: "Segoe UI"; font.pixelSize: cap.button ? 10 : 12
                    font.bold: true; Accessible.ignored: true
                }
                Shape {
                    anchors.centerIn: parent
                    width: 18; height: 3; visible: !!cap.bubble && cap.bubble.space === true
                    ShapePath {
                        fillColor: "transparent"; strokeColor: "#222429"; strokeWidth: 1.55; capStyle: ShapePath.RoundCap
                        PathSvg { path: "M0 0V3H18V0" }
                    }
                }
            }
        }
    }
}
