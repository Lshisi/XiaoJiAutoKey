pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

Rectangle {
    id: picker
    required property real hue
    required property real saturation
    required property real brightness
    signal hsvEdited(real nextHue, real nextSaturation, real nextBrightness, bool commit)

    readonly property var rgbChannels: Defaults.hsvToRgb(hue, saturation, brightness)
    readonly property color pureHueColor: Defaults.pureHueHex(hue)
    readonly property color currentColor: Defaults.hsvToHex(hue, saturation, brightness)

    radius: Theme.buttonRadius
    color: Theme.field
    border.width: 1
    border.color: Theme.border
    implicitHeight: pickerCol.implicitHeight + 16

    function updateSvAt(px, py, commit) {
        const w = Math.max(1, svPad.width)
        const h = Math.max(1, svPad.height)
        const nextS = Math.max(0, Math.min(1, px / w))
        const nextV = Math.max(0, Math.min(1, 1 - py / h))
        picker.hsvEdited(picker.hue, nextS, nextV, commit)
    }

    function updateHueAt(px, commit) {
        const w = Math.max(1, hueTrack.width)
        const ratio = Math.max(0, Math.min(1, px / w))
        const nextH = Math.min(359.99, ratio * 360)
        picker.hsvEdited(nextH, picker.saturation, picker.brightness, commit)
    }

    ColumnLayout {
        id: pickerCol
        anchors.fill: parent
        anchors.margins: 8
        spacing: 7

        Item {
            id: svPad
            Layout.fillWidth: true
            Layout.preferredHeight: 96

            Rectangle {
                anchors.fill: parent
                radius: 6
                border.width: 1
                border.color: Theme.border
                gradient: Gradient {
                    orientation: Gradient.Horizontal
                    GradientStop { position: 0.0; color: "#FFFFFF" }
                    GradientStop { position: 1.0; color: picker.pureHueColor }
                }
                Accessible.ignored: true
            }

            Rectangle {
                anchors.fill: parent
                radius: 6
                gradient: Gradient {
                    orientation: Gradient.Vertical
                    GradientStop { position: 0.0; color: "transparent" }
                    GradientStop { position: 1.0; color: "#000000" }
                }
                Accessible.ignored: true
            }

            Rectangle {
                width: 14
                height: 14
                radius: 7
                x: Math.round(picker.saturation * svPad.width - width * 0.5)
                y: Math.round((1 - picker.brightness) * svPad.height - height * 0.5)
                color: "#FFFFFF"
                border.width: 1
                border.color: Qt.rgba(0, 0, 0, 0.65)
                Accessible.ignored: true

                Rectangle {
                    anchors.fill: parent
                    anchors.margins: 1.5
                    radius: width / 2
                    color: picker.currentColor
                    border.width: 1
                    border.color: Qt.rgba(0, 0, 0, 0.25)
                }
            }

            MouseArea {
                anchors.fill: parent
                cursorShape: Qt.CrossCursor
                acceptedButtons: Qt.LeftButton
                onPressed: mouse => picker.updateSvAt(mouse.x, mouse.y, false)
                onPositionChanged: mouse => { if (pressed) picker.updateSvAt(mouse.x, mouse.y, false) }
                onReleased: mouse => picker.updateSvAt(mouse.x, mouse.y, true)
                onCanceled: picker.hsvEdited(picker.hue, picker.saturation, picker.brightness, true)
                Accessible.role: Accessible.Slider
                Accessible.name: qsTr("二维饱和度与亮度取色板")
            }
        }

        Item {
            id: hueBar
            Layout.fillWidth: true
            Layout.preferredHeight: 16

            Row {
                id: hueTrack
                anchors.verticalCenter: parent.verticalCenter
                width: parent.width
                height: 10
                spacing: 0

                Repeater {
                    model: [
                        { start: "#FF0000", end: "#FFFF00" },
                        { start: "#FFFF00", end: "#00FF00" },
                        { start: "#00FF00", end: "#00FFFF" },
                        { start: "#00FFFF", end: "#0000FF" },
                        { start: "#0000FF", end: "#FF00FF" },
                        { start: "#FF00FF", end: "#FF0000" }
                    ]
                    delegate: Rectangle {
                        id: hueStop
                        required property int index
                        required property var modelData
                        width: hueTrack.width / 6
                        height: hueTrack.height
                        topLeftRadius: index === 0 ? 5 : 0
                        bottomLeftRadius: index === 0 ? 5 : 0
                        topRightRadius: index === 5 ? 5 : 0
                        bottomRightRadius: index === 5 ? 5 : 0
                        gradient: Gradient {
                            orientation: Gradient.Horizontal
                            GradientStop { position: 0.0; color: hueStop.modelData.start }
                            GradientStop { position: 1.0; color: hueStop.modelData.end }
                        }
                        Accessible.ignored: true
                    }
                }
            }

            Rectangle {
                anchors.verticalCenter: parent.verticalCenter
                width: parent.width
                height: 10
                radius: 5
                color: "transparent"
                border.width: 1
                border.color: Qt.rgba(0, 0, 0, 0.18)
                Accessible.ignored: true
            }

            Rectangle {
                width: 15
                height: 15
                radius: 7.5
                anchors.verticalCenter: parent.verticalCenter
                x: Math.round(Math.max(0, Math.min(1, picker.hue / 360)) * hueBar.width - width * 0.5)
                color: "#FFFFFF"
                border.width: 1
                border.color: Qt.rgba(0, 0, 0, 0.55)
                Accessible.ignored: true

                Rectangle {
                    anchors.fill: parent
                    anchors.margins: 1.5
                    radius: width / 2
                    color: picker.pureHueColor
                }
            }

            MouseArea {
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                acceptedButtons: Qt.LeftButton
                onPressed: mouse => picker.updateHueAt(mouse.x, false)
                onPositionChanged: mouse => { if (pressed) picker.updateHueAt(mouse.x, false) }
                onReleased: mouse => picker.updateHueAt(mouse.x, true)
                onCanceled: picker.hsvEdited(picker.hue, picker.saturation, picker.brightness, true)
                Accessible.role: Accessible.Slider
                Accessible.name: qsTr("色相选择滑条")
            }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 8

            QuietLabel {
                text: qsTr("RGB(%1, %2, %3)")
                    .arg(picker.rgbChannels.r)
                    .arg(picker.rgbChannels.g)
                    .arg(picker.rgbChannels.b)
                font.family: Theme.fontFamily
                font.pixelSize: Theme.captionFontSize
                color: Theme.muted
                wrapMode: Text.NoWrap
            }

            Item { Layout.fillWidth: true }

            QuietLabel {
                text: qsTr("色相 %1° · 饱和度 %2% · 亮度 %3%")
                    .arg(Math.round(picker.hue) % 360)
                    .arg(Math.round(picker.saturation * 100))
                    .arg(Math.round(picker.brightness * 100))
                font.family: Theme.fontFamily
                font.pixelSize: Theme.captionFontSize
                color: Theme.muted
                wrapMode: Text.NoWrap
            }
        }
    }
}
