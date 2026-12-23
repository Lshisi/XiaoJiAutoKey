import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Rectangle {
    id: titleBar
    property bool animateColor: true
    signal themeModeRequested(int mode)
    readonly property int stripeHeight: Theme.crispyThemeEnabled ? 2 : 0
    implicitHeight: Math.max(Theme.titleBarHeight, content.implicitHeight + Math.max(2, stripeHeight))
    color: Theme.titleBarBackground
    radius: 10
    bottomLeftRadius: 0
    bottomRightRadius: 0
    Behavior on color {
        enabled: Theme.motionEnabled && titleBar.animateColor
        ColorAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
    }
    RowLayout {
        id: content
        anchors.fill: parent
        anchors.leftMargin: 12
        anchors.rightMargin: 8
        anchors.bottomMargin: titleBar.stripeHeight
        spacing: 4
        Item {
            Layout.fillWidth: true
            Layout.fillHeight: true
            implicitHeight: 32
            RowLayout {
                anchors.fill: parent
                spacing: 8
                Image {
                    Layout.preferredWidth: 20
                    Layout.preferredHeight: 20
                    source: appView.activityIcon
                    sourceSize: Qt.size(20 * Screen.devicePixelRatio, 20 * Screen.devicePixelRatio)
                    fillMode: Image.PreserveAspectFit
                    onStatusChanged: { if (status === Image.Error) console.error("Title icon failed:", source) }
                    Accessible.ignored: true
                }
                QuietLabel {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    text: appView.title
                    font.weight: Theme.headingWeight
                    elide: Text.ElideRight
                    wrapMode: Text.NoWrap
                }
            }
            MouseArea {
                anchors.fill: parent
                acceptedButtons: Qt.LeftButton
                onPressed: appView.startWindowMove()
                onDoubleClicked: mouse => mouse.accepted = true
                Accessible.ignored: true
            }
        }
        PluginPanelSlot {
            slot: "titlebar.trailing"
            horizontal: true
            Layout.alignment: Qt.AlignVCenter
        }
        Button {
            id: themeToggle
            CrispyControlFeedback { targetControl: themeToggle; small: true }
            readonly property string modeHint: Theme.themeMode === 0
                ? (Theme.dark ? qsTr("外观：跟随系统（深色）· 左键切换浅色") : qsTr("外观：跟随系统（浅色）· 左键切换深色"))
                : (Theme.dark ? qsTr("外观：深色 · 左键切换浅色，右键跟随系统") : qsTr("外观：浅色 · 左键切换深色，右键跟随系统"))

            Layout.alignment: Qt.AlignVCenter
            implicitWidth: 32
            implicitHeight: 28
            padding: 0
            hoverEnabled: true
            focusPolicy: Qt.TabFocus
            Accessible.name: modeHint
            onClicked: titleBar.themeModeRequested(Theme.dark ? 1 : 2)

            TapHandler {
                acceptedButtons: Qt.RightButton
                onTapped: titleBar.themeModeRequested(0)
            }

            QuietToolTip {
                visible: themeToggle.hovered && !themeToggle.down
                text: themeToggle.modeHint
            }

            contentItem: Item {
                QuietIcon {
                    anchors.centerIn: parent
                    name: "sun"
                    pixelSize: Theme.iconGlyphSize
                    color: Theme.text
                    opacity: Theme.dark ? 0 : 1
                    rotation: Theme.dark ? 90 : 0
                    scale: Theme.dark ? 0.55 : 1
                    Behavior on opacity {
                        enabled: Theme.motionEnabled && titleBar.visible
                        NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                    }
                    Behavior on rotation {
                        enabled: Theme.motionEnabled && titleBar.visible
                        NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                    }
                    Behavior on scale {
                        enabled: Theme.motionEnabled && titleBar.visible
                        NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                    }
                }
                QuietIcon {
                    anchors.centerIn: parent
                    name: "moon"
                    pixelSize: Theme.iconGlyphSize
                    color: Theme.text
                    opacity: Theme.dark ? 1 : 0
                    rotation: Theme.dark ? 0 : -90
                    scale: Theme.dark ? 1 : 0.55
                    Behavior on opacity {
                        enabled: Theme.motionEnabled && titleBar.visible
                        NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                    }
                    Behavior on rotation {
                        enabled: Theme.motionEnabled && titleBar.visible
                        NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                    }
                    Behavior on scale {
                        enabled: Theme.motionEnabled && titleBar.visible
                        NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                    }
                }
                Rectangle {
                    width: 4
                    height: 4
                    radius: 2
                    anchors.right: parent.right
                    anchors.bottom: parent.bottom
                    anchors.rightMargin: 5
                    anchors.bottomMargin: 5
                    visible: Theme.themeMode === 0
                    color: Theme.accent
                    Accessible.ignored: true
                }
            }

            background: Rectangle {
                radius: Theme.buttonRadius
                color: themeToggle.down
                    ? Theme.accentSoft
                    : (themeToggle.hovered ? Theme.accentSubtle : "transparent")
                border.width: themeToggle.visualFocus ? 2 : 0
                border.color: Theme.accent
            }
        }
        CaptionButton { onClicked: appView.minimizeWindow() }
        CaptionButton { closeAction: true; onClicked: appView.closeWindow() }
    }
    Rectangle {
        anchors.bottom: parent.bottom
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.leftMargin: 10
        anchors.rightMargin: 10
        height: 1
        visible: !Theme.crispyThemeEnabled
        color: Theme.border
        Accessible.ignored: true
    }
    Loader {
        anchors.bottom: parent.bottom
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.leftMargin: 10
        anchors.rightMargin: 10
        height: titleBar.stripeHeight
        active: Theme.crispyThemeEnabled
        visible: active
        sourceComponent: CrispyStripes {
            diagonal: true
            paperColor: Theme.dark ? Theme.titleBarBackground : Theme.crispyCream
        }
    }
}
