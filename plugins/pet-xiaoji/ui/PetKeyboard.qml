pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "KeyboardLayout.js" as Board
import "KeyboardArtwork.js" as Artwork

Item {
    id: root
    required property var pose
    required property var theme
    required property string keyboardLayout
    required property string keyboardFacing
    readonly property var board: Board.resolve(root.keyboardLayout, root.keyboardFacing)
    readonly property var palette: Artwork.palette(root.theme.primaryFill, root.theme.primaryPressed, root.theme.primaryForeground)
    readonly property var pressedKeys: root.pose.pressedKeys
    readonly property bool ready: mouse.ready
    readonly property bool failed: mouse.failed
    signal keyTapped(var key)
    Accessible.ignored: true

    component Keycap: Item {
        id: cap
        required property var key
        required property var colors
        required property var deck
        required property real legendRotation
        property real press: 0
        readonly property var geometry: cap.key.geometry
        readonly property var paint: Artwork.keyColors(cap.key, cap.colors)
        readonly property bool pressedColor: cap.press > 0.14
        x: cap.deck.cacheWidth / 2 + cap.geometry.x; y: cap.deck.cacheHeight / 2 + cap.geometry.y
        width: cap.geometry.width; height: cap.geometry.height
        Rectangle {
            y: cap.press * 2 + 1.4; width: cap.width; height: cap.height; radius: 1.8
            color: cap.pressedColor ? cap.colors.pressedSide : cap.paint.side
        }
        Rectangle {
            y: cap.press * 2; width: cap.width; height: cap.height - 0.9; radius: 1.8
            color: cap.pressedColor ? cap.colors.pressedTop : cap.paint.top
            Text {
                anchors.centerIn: parent
                text: cap.geometry.legend
                rotation: cap.legendRotation
                font.family: "Segoe UI"
                font.pixelSize: Math.round(cap.geometry.fontSize)
                font.weight: Font.Bold
                color: cap.pressedColor ? cap.colors.pressedInk : cap.paint.ink
                Accessible.ignored: true
            }
        }
    }

    Item {
        id: deck
        x: root.board.deck.centerX - width / 2
        y: root.board.deck.centerY + root.pose.keyboardBounce - height / 2
        width: root.board.deck.cacheWidth; height: root.board.deck.cacheHeight
        rotation: root.board.deck.tilt
        transformOrigin: Item.Center
        Item {
            anchors.fill: parent
            layer.enabled: true
            layer.smooth: true
            layer.mipmap: true
            Shape {
                x: deck.width / 2; y: deck.height / 2; width: deck.width; height: deck.height
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    fillColor: root.palette.rim; strokeWidth: -1
                    PathSvg { path: root.board.rimPath }
                }
                ShapePath {
                    fillColor: root.palette.shell; strokeColor: root.palette.outline; strokeWidth: 1.1
                    PathSvg { path: root.board.shellPath }
                }
                ShapePath {
                    fillColor: root.palette.plate; strokeWidth: -1
                    PathSvg { path: root.board.platePath }
                }
            }
            Repeater {
                model: root.board.keys
                delegate: Keycap {
                    id: baseKey
                    required property var modelData
                    key: baseKey.modelData
                    colors: root.palette
                    deck: root.board.deck
                    legendRotation: root.board.legendRotation
                    Accessible.role: Accessible.Button
                    Accessible.name: qsTr("%1 键，点击查看按压反馈").arg(baseKey.key.bubble)
                    TapHandler { acceptedButtons: Qt.LeftButton; onTapped: root.keyTapped(baseKey.key) }
                }
            }
        }
        Repeater {
            model: root.pressedKeys.length
            delegate: Keycap {
                id: overlayKey
                required property int index
                readonly property var keyPose: root.pressedKeys[overlayKey.index]
                readonly property bool validKey: root.pose.boardKey === root.board.cacheKey
                    && !!overlayKey.keyPose && overlayKey.keyPose.index >= 0 && overlayKey.keyPose.index < root.board.keys.length
                visible: overlayKey.validKey
                key: root.board.keys[overlayKey.validKey ? overlayKey.keyPose.index : 0]
                press: overlayKey.validKey ? overlayKey.keyPose.depth : 0
                colors: root.palette
                deck: root.board.deck
                legendRotation: root.board.legendRotation
                Accessible.ignored: true
                // Cover the resting key in the cached layer before drawing the depressed cap.
                Rectangle {
                    z: -1; width: overlayKey.width; height: overlayKey.height + 1.4; radius: 1.8
                    color: root.palette.plate
                }
            }
        }
        Shape {
            x: deck.width / 2; y: deck.height / 2; width: deck.width; height: deck.height
            visible: root.pose.privacy
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                fillColor: "#bd0f1420"; strokeColor: "#73f472b6"; strokeWidth: 1.4
                PathSvg { path: root.board.privacyOutline }
            }
        }
        Text {
            x: (deck.width - width) / 2; y: deck.height / 2 - 8
            width: Math.max(180, root.board.deck.width - 28); height: 16
            visible: root.pose.privacy
            text: qsTr("输入保护中，键位已隐藏")
            horizontalAlignment: Text.AlignHCenter
            color: "#fbcfe8"; font.pixelSize: 12; font.weight: Font.Bold
            Accessible.ignored: true
        }
    }
    PetMouse { id: mouse; pose: root.pose; palette: root.palette }
}
