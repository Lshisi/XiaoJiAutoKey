pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "KeyboardLayout.js" as Board
import "KeyboardArtwork.js" as Artwork

Item {
    id: root
    required property var pose
    required property var theme
    readonly property var palette: Artwork.palette(root.theme.primaryFill, root.theme.primaryPressed, root.theme.primaryForeground)
    readonly property url artworkSource: Artwork.source(root.palette)
    readonly property bool ready: base.status === Image.Ready && mouse.ready
    readonly property bool failed: base.status === Image.Error || mouse.failed
    signal keyTapped(var key)
    Accessible.ignored: true

    Item {
        x: Board.deck.centerX - 226
        y: Board.deck.centerY + root.pose.keyboardBounce - 68
        width: 452; height: 136
        rotation: Board.deck.tilt
        transformOrigin: Item.Center
        Image {
            id: base
            anchors.fill: parent
            source: root.artworkSource
            sourceSize: Qt.size(1356, 408)
            asynchronous: true
            smooth: true
            Accessible.ignored: true
        }
        Repeater {
            model: Board.keys
            delegate: Item {
                id: cap
                required property var modelData
                readonly property var key: cap.modelData
                readonly property var geometry: cap.key.geometry
                readonly property var paint: Artwork.keyColors(cap.key, root.palette)
                readonly property real press: root.pose.keys[cap.key.index].depth
                readonly property bool pressedColor: cap.press > 0.14
                x: 226 + cap.geometry.x; y: 68 + cap.geometry.y
                width: cap.geometry.width; height: cap.geometry.height
                Accessible.role: Accessible.Button
                Accessible.name: qsTr("%1 键，点击查看按压反馈").arg(cap.key.bubble)
                Item {
                    visible: cap.press > 0.01
                    Rectangle { x: -0.4; y: -0.4; width: cap.width + 0.8; height: cap.height + 3.8; color: root.palette.plate }
                    Rectangle {
                        y: cap.press * 2 + 1.4; width: cap.width; height: cap.height; radius: 1.8
                        color: cap.pressedColor ? root.palette.pressedSide : cap.paint.side
                    }
                    Rectangle {
                        y: cap.press * 2; width: cap.width; height: cap.height - 0.9; radius: 1.8
                        color: cap.pressedColor ? root.palette.pressedTop : cap.paint.top
                        Text {
                            anchors.centerIn: parent
                            text: cap.geometry.legend
                            rotation: 180
                            font.family: "Segoe UI"
                            font.pixelSize: cap.geometry.fontSize
                            font.weight: Font.Bold
                            color: cap.pressedColor ? root.palette.pressedInk : cap.paint.ink
                            Accessible.ignored: true
                        }
                    }
                }
                TapHandler { acceptedButtons: Qt.LeftButton; onTapped: root.keyTapped(cap.key) }
            }
        }
        Shape {
            x: 226; y: 68; width: 452; height: 136
            visible: root.pose.privacy
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                fillColor: "#bd0f1420"; strokeColor: "#73f472b6"; strokeWidth: 1.4
                PathSvg { path: Board.privacyOutline }
            }
        }
        Text {
            x: 46; y: 60; width: 360; height: 16
            visible: root.pose.privacy
            text: qsTr("输入保护中，键位已隐藏")
            horizontalAlignment: Text.AlignHCenter
            color: "#fbcfe8"; font.pixelSize: 11.5; font.weight: Font.Bold
            Accessible.ignored: true
        }
    }
    PetMouse { id: mouse; pose: root.pose; palette: root.palette }
}
