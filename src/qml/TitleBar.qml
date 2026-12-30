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
    radius: Theme.windowRadius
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
        anchors.rightMargin: 4
        anchors.bottomMargin: titleBar.stripeHeight
        spacing: 3
        Item {
            Layout.fillHeight: true
            Layout.preferredWidth: brandRow.implicitWidth
            Layout.maximumWidth: Math.max(48, content.width - 260)
            implicitHeight: 30
            RowLayout {
                id: brandRow
                anchors.fill: parent
                spacing: 8
                Image {
                    Layout.preferredWidth: 18
                    Layout.preferredHeight: 18
                    source: appView.activityIcon
                    sourceSize: Qt.size(18 * Screen.devicePixelRatio, 18 * Screen.devicePixelRatio)
                    fillMode: Image.PreserveAspectFit
                    onStatusChanged: { if (status === Image.Error) console.error("Title icon failed:", source) }
                    Accessible.ignored: true
                }
                QuietLabel {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    text: appView.title
                    color: Theme.text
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
        Button {
            id: sidebarToggle
            CrispyControlFeedback { targetControl: sidebarToggle; small: true }
            readonly property bool activeHover: sidebarToggle.enabled && sidebarToggle.visible && sidebarHover.hovered
            readonly property bool animateState: Theme.motionEnabled && titleBar.visible
            readonly property string toggleHint: appView.sidebarCollapsed ? qsTr("展开侧边栏") : qsTr("收起侧边栏")

            Layout.alignment: Qt.AlignVCenter
            Layout.leftMargin: 3
            implicitWidth: 28
            implicitHeight: 26
            padding: 0
            hoverEnabled: true
            focusPolicy: Qt.TabFocus
            scale: sidebarToggle.down && sidebarToggle.enabled ? 0.95 : 1.0
            Accessible.name: toggleHint
            onClicked: appView.toggleSidebarCollapsed()

            Behavior on scale {
                enabled: sidebarToggle.animateState
                NumberAnimation { duration: 90; easing.type: Easing.OutCubic }
            }

            HoverHandler {
                id: sidebarHover
                enabled: sidebarToggle.enabled && sidebarToggle.visible
            }

            QuietToolTip {
                visible: sidebarToggle.activeHover && !sidebarToggle.down
                text: sidebarToggle.toggleHint
            }

            contentItem: Item {
                QuietIcon {
                    anchors.centerIn: parent
                    name: "panel-left"
                    pixelSize: Theme.iconGlyphSize
                    color: (sidebarToggle.activeHover || sidebarToggle.down || sidebarToggle.visualFocus)
                        ? (appView.sidebarCollapsed ? Theme.accentHover : Theme.text)
                        : (appView.sidebarCollapsed ? Theme.accent : Theme.captionIconIdle)
                }
            }

            background: Item {
                id: sidebarToggleBg
                readonly property real padOpacity: (sidebarToggle.down || sidebarToggle.activeHover)
                    ? 1.0
                    : (sidebarToggle.visualFocus ? 0.68 : 0.0)
                Rectangle {
                    visible: opacity > 0.005
                    opacity: sidebarToggle.visualFocus ? 1 : 0
                    anchors.fill: parent
                    anchors.margins: -2
                    radius: Theme.captionRadius + 2
                    color: "transparent"
                    border.width: 2
                    border.color: Theme.captionFocusHalo
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: sidebarToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                }
                Rectangle {
                    visible: opacity > 0.005
                    opacity: sidebarToggle.activeHover && !sidebarToggle.down ? 1 : 0
                    x: 0
                    y: 1
                    width: sidebarToggleBg.width
                    height: sidebarToggleBg.height
                    radius: Theme.captionRadius
                    color: Theme.captionHoverShadow
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: sidebarToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                }
                Rectangle {
                    visible: opacity > 0.005
                    opacity: sidebarToggleBg.padOpacity
                    anchors.fill: parent
                    radius: Theme.captionRadius
                    color: sidebarToggle.down ? Theme.captionPressedFill : Theme.captionHoverFill
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: sidebarToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                    Behavior on color {
                        enabled: sidebarToggle.animateState
                        ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
                    }
                }
                Rectangle {
                    visible: opacity > 0.005
                    opacity: sidebarToggle.visualFocus ? 1 : 0
                    anchors.fill: parent
                    radius: Theme.captionRadius
                    color: "transparent"
                    border.width: 1.5
                    border.color: Theme.accent
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: sidebarToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                }
            }
        }
        Item {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumWidth: 8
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
            Layout.rightMargin: 1
        }
        Button {
            id: themeToggle
            CrispyControlFeedback { targetControl: themeToggle; small: true }
            // 按保存的档位循环，跟随系统时用明暗分屏表示自动，提示中显示当前系统外观。
            readonly property bool automatic: Theme.themeMode === 0
            readonly property int nextMode: automatic ? 2 : Theme.themeMode - 1
            readonly property bool activeHover: themeToggle.enabled && themeToggle.visible && themeHover.hovered
            readonly property bool animateState: Theme.motionEnabled && titleBar.visible
            readonly property string modeHint: automatic
                ? (Theme.dark ? qsTr("跟随系统（当前深色）· 点击固定为深色") : qsTr("跟随系统（当前浅色）· 点击固定为深色"))
                : (Theme.themeMode === 2 ? qsTr("深色 · 点击切换到浅色，右键切换到自动")
                                         : qsTr("浅色 · 点击切换到自动"))

            Layout.alignment: Qt.AlignVCenter
            implicitWidth: 30
            implicitHeight: 26
            padding: 0
            hoverEnabled: true
            focusPolicy: Qt.TabFocus
            scale: themeToggle.down && themeToggle.enabled ? 0.95 : 1.0
            Accessible.name: modeHint
            onClicked: titleBar.themeModeRequested(nextMode)

            Behavior on scale {
                enabled: themeToggle.animateState
                NumberAnimation { duration: 90; easing.type: Easing.OutCubic }
            }

            HoverHandler {
                id: themeHover
                enabled: themeToggle.enabled && themeToggle.visible
            }

            TapHandler {
                acceptedButtons: Qt.RightButton
                onTapped: titleBar.themeModeRequested(0)
            }

            QuietToolTip {
                visible: themeToggle.activeHover && !themeToggle.down
                text: themeToggle.modeHint
            }

            contentItem: Item {
                Repeater {
                    // 与宿主 ThemeMode 的 System、Light、Dark 顺序一致。
                    model: ["theme-auto", "sun", "moon"]
                    delegate: QuietIcon {
                        required property int index
                        required property string modelData
                        readonly property bool currentMode: index === Theme.themeMode
                        anchors.centerIn: parent
                        name: modelData
                        pixelSize: Theme.iconGlyphSize
                        color: (themeToggle.activeHover || themeToggle.down || themeToggle.visualFocus)
                            ? Theme.text
                            : Theme.captionIconIdle
                        opacity: currentMode ? 1 : 0
                        rotation: currentMode ? 0 : (modelData === "moon" ? -90 : 90)
                        scale: currentMode ? 1 : 0.55
                        Behavior on opacity {
                            enabled: themeToggle.animateState
                            NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                        }
                        Behavior on rotation {
                            enabled: themeToggle.animateState
                            NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                        }
                        Behavior on scale {
                            enabled: themeToggle.animateState
                            NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
                        }
                    }
                }
            }

            background: Item {
                id: toggleBg
                readonly property real padOpacity: (themeToggle.down || themeToggle.activeHover)
                    ? 1.0
                    : (themeToggle.visualFocus ? 0.68 : 0.0)
                Rectangle {
                    visible: opacity > 0.005
                    opacity: themeToggle.visualFocus ? 1 : 0
                    anchors.fill: parent
                    anchors.margins: -2
                    radius: Theme.captionRadius + 2
                    color: "transparent"
                    border.width: 2
                    border.color: Theme.captionFocusHalo
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: themeToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                }
                Rectangle {
                    visible: opacity > 0.005
                    opacity: themeToggle.activeHover && !themeToggle.down ? 1 : 0
                    x: 0
                    y: 1
                    width: toggleBg.width
                    height: toggleBg.height
                    radius: Theme.captionRadius
                    color: Theme.captionHoverShadow
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: themeToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                }
                Rectangle {
                    visible: opacity > 0.005
                    opacity: toggleBg.padOpacity
                    anchors.fill: parent
                    radius: Theme.captionRadius
                    color: themeToggle.down ? Theme.captionPressedFill : Theme.captionHoverFill
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: themeToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                    Behavior on color {
                        enabled: themeToggle.animateState
                        ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
                    }
                }
                Rectangle {
                    visible: opacity > 0.005
                    opacity: themeToggle.visualFocus ? 1 : 0
                    anchors.fill: parent
                    radius: Theme.captionRadius
                    color: "transparent"
                    border.width: 1.5
                    border.color: Theme.accent
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: themeToggle.animateState
                        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
                    }
                }
            }
        }
        CaptionButton { onClicked: appView.minimizeWindow() }
        CaptionButton { closeAction: true; onClicked: appView.closeWindow() }
    }
    Loader {
        anchors.bottom: parent.bottom
        anchors.left: parent.left
        anchors.right: parent.right
        height: titleBar.stripeHeight
        active: Theme.crispyThemeEnabled
        visible: active
        sourceComponent: CrispyStripes {
            diagonal: true
            paperColor: Theme.dark ? Theme.titleBarBackground : Theme.crispyCream
        }
    }
}
