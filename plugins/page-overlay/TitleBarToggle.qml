pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "ui/OverlayDefaults.js" as Defaults

Button {
    id: toggle
    CrispyControlFeedback { targetControl: toggle }
    required property QtObject pluginApi
    required property var panelContext

    readonly property var options: Defaults.settings(pluginApi.settings)
    readonly property bool islandOpen: Defaults.islandVisible(options)
    readonly property bool islandBusy: pluginApi.state.repeatRunning === true || pluginApi.state.macroRunning === true
    readonly property bool islandFault: {
        const s = pluginApi.state || ({})
        const selected = (typeof s.driverId === "string" && s.driverId.length > 0)
            || (typeof s.driver === "string" && s.driver.length > 0)
        return selected && s.driverReady === false
    }
    readonly property color emeraldColor: "#34D399"
    readonly property color dotColor: islandFault ? Theme.danger
        : (islandOpen && islandBusy) ? emeraldColor
        : islandOpen ? Theme.accent
        : Qt.alpha(Theme.muted, 0.60)
    readonly property bool activeHover: toggle.enabled && toggle.visible && toggleHover.hovered
    readonly property bool animateState: Theme.motionEnabled && toggle.visible
    readonly property color resolvedCaptionIconIdle: toggle.resolvedCaptionIconIdle !== undefined
        ? toggle.resolvedCaptionIconIdle
        : (Theme.crispyThemeEnabled ? (Theme.dark ? "#cbbeb5" : "#5c5048") : (Theme.dark ? "#b4bccb" : "#4b5362"))
    readonly property color resolvedCaptionFocusHalo: toggle.resolvedCaptionFocusHalo !== undefined
        ? toggle.resolvedCaptionFocusHalo
        : Qt.alpha(Theme.accent, Theme.dark ? 0.22 : 0.15)
    readonly property color resolvedCaptionHoverShadow: toggle.resolvedCaptionHoverShadow !== undefined
        ? toggle.resolvedCaptionHoverShadow
        : (Theme.dark ? Qt.rgba(0, 0, 0, 0.28) : Qt.rgba(0.06, 0.09, 0.16, 0.065))
    readonly property color resolvedCaptionHoverFill: toggle.resolvedCaptionHoverFill !== undefined
        ? toggle.resolvedCaptionHoverFill
        : (Theme.crispyThemeEnabled ? (Theme.dark ? "#302727" : "#fffdf9") : (Theme.dark ? "#282c36" : "#ffffff"))
    readonly property color resolvedCaptionPressedFill: toggle.resolvedCaptionPressedFill !== undefined
        ? toggle.resolvedCaptionPressedFill
        : (Theme.crispyThemeEnabled ? Theme.accentSoft : (Theme.dark ? "#313644" : "#e3e7f0"))
    readonly property color resolvedCaptionFocusBaseFill: toggle.resolvedCaptionFocusBaseFill !== undefined
        ? toggle.resolvedCaptionFocusBaseFill
        : (Theme.dark ? Qt.rgba(1, 1, 1, 0.045) : Qt.rgba(1, 1, 1, 0.68))
    readonly property string hintText: islandOpen
        ? qsTr("左键关闭灵动岛浮窗 · 右键打开浮窗设置")
        : qsTr("左键开启灵动岛浮窗 · 右键打开浮窗设置")

    implicitHeight: 24
    implicitWidth: contentRow.implicitWidth + 18
    leftPadding: 9
    rightPadding: 9
    topPadding: 0
    bottomPadding: 0
    hoverEnabled: true
    focusPolicy: Qt.TabFocus
    scale: toggle.down && toggle.enabled ? 0.96 : 1.0
    Accessible.role: Accessible.CheckBox
    Accessible.name: hintText
    Accessible.checked: islandOpen

    Behavior on scale {
        enabled: toggle.animateState
        NumberAnimation { duration: 90; easing.type: Easing.OutCubic }
    }

    HoverHandler {
        id: toggleHover
        enabled: toggle.enabled && toggle.visible
    }

    onClicked: pluginApi.saveSetting("visible", !islandOpen)

    TapHandler {
        acceptedButtons: Qt.RightButton
        onTapped: {
            if (toggle.pluginApi.saveSetting("tab", 0))
                toggle.pluginApi.showWindow("settings")
        }
    }

    QuietToolTip {
        visible: toggle.activeHover && !toggle.down && toggle.hintText.length > 0
        text: toggle.hintText
    }

    contentItem: RowLayout {
        id: contentRow
        spacing: 6
        Rectangle {
            Layout.preferredWidth: 7
            Layout.preferredHeight: 7
            Layout.alignment: Qt.AlignVCenter
            radius: 3.5
            color: toggle.dotColor
            Accessible.ignored: true
            Behavior on color {
                enabled: toggle.animateState
                ColorAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
        }
        QuietLabel {
            Layout.alignment: Qt.AlignVCenter
            text: qsTr("灵动岛浮窗")
            font.family: Theme.fontFamily
            font.pixelSize: Theme.captionFontSize
            font.weight: Theme.headingWeight
            color: (toggle.islandOpen || toggle.activeHover || toggle.visualFocus) ? Theme.text : toggle.resolvedCaptionIconIdle
            wrapMode: Text.NoWrap
            Behavior on color {
                enabled: toggle.animateState
                ColorAnimation { duration: 115; easing.type: Easing.OutCubic }
            }
        }
    }

    background: Item {
        id: toggleBg
        Rectangle {
            id: haloRect
            visible: opacity > 0.005
            opacity: toggle.visualFocus ? 1 : 0
            anchors.fill: parent
            anchors.margins: -2
            radius: haloRect.height / 2
            color: "transparent"
            border.width: 2
            border.color: toggle.resolvedCaptionFocusHalo
            Accessible.ignored: true
            Behavior on opacity {
                enabled: toggle.animateState
                NumberAnimation { duration: 115; easing.type: Easing.OutCubic }
            }
        }
        Rectangle {
            id: shadowRect
            visible: opacity > 0.005
            opacity: !toggle.islandOpen && toggle.activeHover && !toggle.down ? 1 : 0
            x: 0
            y: 1
            width: toggleBg.width
            height: toggleBg.height
            radius: shadowRect.height / 2
            color: toggle.resolvedCaptionHoverShadow
            Accessible.ignored: true
            Behavior on opacity {
                enabled: toggle.animateState
                NumberAnimation { duration: 115; easing.type: Easing.OutCubic }
            }
        }
        Rectangle {
            id: fillRect
            anchors.fill: parent
            radius: fillRect.height / 2
            color: toggle.down
                ? (toggle.islandOpen ? Qt.tint(Theme.surfaceTint, Qt.alpha(Theme.accent, Theme.dark ? 0.30 : 0.22)) : toggle.resolvedCaptionPressedFill)
                : toggle.activeHover
                    ? (toggle.islandOpen ? Qt.tint(Theme.surfaceTint, Qt.alpha(Theme.accent, Theme.dark ? 0.24 : 0.16)) : toggle.resolvedCaptionHoverFill)
                    : (toggle.islandOpen
                        ? Qt.tint(Theme.surfaceTint, Qt.alpha(Theme.accent, Theme.dark ? 0.16 : 0.11))
                        : (toggle.visualFocus
                            ? Qt.tint(Theme.surfaceTint, toggle.resolvedCaptionFocusBaseFill)
                            : Qt.tint(Theme.surfaceTint, Qt.rgba(Theme.hover.r, Theme.hover.g, Theme.hover.b, Theme.hover.a * 0.72))))
            border.width: toggle.visualFocus ? 1.5 : (toggle.islandOpen ? 1 : 0)
            border.color: toggle.visualFocus
                ? Theme.accent
                : Qt.alpha(Theme.accent, 0.34)
            Accessible.ignored: true
            Behavior on color {
                enabled: toggle.animateState
                ColorAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
        }
    }
}
