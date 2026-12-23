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
    focusPolicy: Qt.StrongFocus
    Accessible.role: Accessible.CheckBox
    Accessible.name: hintText
    Accessible.checked: islandOpen

    onClicked: pluginApi.saveSetting("visible", !islandOpen)

    TapHandler {
        acceptedButtons: Qt.RightButton
        onTapped: {
            if (toggle.pluginApi.saveSetting("tab", 0))
                toggle.pluginApi.showWindow("settings")
        }
    }

    QuietToolTip {
        visible: toggle.hovered && toggle.hintText.length > 0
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
        }
        QuietLabel {
            Layout.alignment: Qt.AlignVCenter
            text: qsTr("灵动岛浮窗")
            font.family: Theme.fontFamily
            font.pixelSize: Theme.captionFontSize
            font.weight: Theme.headingWeight
            color: toggle.islandOpen ? Theme.text : Theme.muted
            wrapMode: Text.NoWrap
        }
    }

    background: Rectangle {
        radius: height / 2
        color: toggle.down
            ? Qt.alpha(Theme.accent, Theme.dark ? 0.28 : 0.22)
            : toggle.hovered
                ? (toggle.islandOpen ? Qt.alpha(Theme.accent, Theme.dark ? 0.24 : 0.18) : Theme.hover)
                : (toggle.islandOpen
                    ? Qt.alpha(Theme.accent, Theme.dark ? 0.16 : 0.12)
                    : Qt.rgba(Theme.hover.r, Theme.hover.g, Theme.hover.b, Theme.hover.a * 0.55))
        border.width: toggle.visualFocus ? 2 : 1
        border.color: toggle.visualFocus
            ? Theme.accent
            : (toggle.islandOpen ? Qt.alpha(Theme.accent, 0.45) : Theme.border)
    }
}
