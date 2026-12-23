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
            // 按保存的档位循环，日月表示实际明暗，右上角 A 表示跟随系统。
            readonly property bool automatic: Theme.themeMode === 0
            readonly property int nextMode: automatic ? 2 : Theme.themeMode - 1
            readonly property string modeHint: automatic
                ? (Theme.dark ? qsTr("自动（系统深色）· 点击固定为深色") : qsTr("自动（系统浅色）· 点击固定为深色"))
                : (Theme.themeMode === 2 ? qsTr("深色 · 点击切换到浅色，右键切换到自动")
                                         : qsTr("浅色 · 点击切换到自动"))

            Layout.alignment: Qt.AlignVCenter
            implicitWidth: 32
            implicitHeight: 28
            padding: 0
            hoverEnabled: true
            focusPolicy: Qt.TabFocus
            Accessible.name: modeHint
            onClicked: titleBar.themeModeRequested(nextMode)

            TapHandler {
                acceptedButtons: Qt.RightButton
                onTapped: titleBar.themeModeRequested(0)
            }

            QuietToolTip {
                visible: themeToggle.hovered && !themeToggle.down
                text: themeToggle.modeHint
            }

            contentItem: Item {
                Repeater {
                    model: ["sun", "moon"]
                    delegate: QuietIcon {
                        required property string modelData
                        readonly property bool isMoon: modelData === "moon"
                        readonly property bool currentMode: isMoon === Theme.dark
                        anchors.centerIn: parent
                        anchors.horizontalCenterOffset: themeToggle.automatic ? -2 : 0
                        anchors.verticalCenterOffset: themeToggle.automatic ? 1 : 0
                        name: modelData
                        pixelSize: Theme.iconGlyphSize
                        color: Theme.text
                        opacity: currentMode ? 1 : 0
                        rotation: currentMode ? 0 : (isMoon ? -90 : 90)
                        scale: currentMode ? 1 : 0.55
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
                }
                QuietIcon {
                    anchors.centerIn: parent
                    anchors.horizontalCenterOffset: 8
                    anchors.verticalCenterOffset: -6
                    visible: themeToggle.automatic
                    name: "theme-auto"
                    pixelSize: 10
                    color: Theme.text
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
