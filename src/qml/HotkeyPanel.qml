import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

QuietCard {
    id: root
    required property QtObject page
    required property string panelSlot
    readonly property bool recording: page.state.hotkey === qsTr("录制中")
    readonly property bool hasHotkey: page.state.hotkey.length > 0 && page.state.hotkey !== qsTr("未设置") && !recording
    glass: true
    horizontalPadding: Theme.controlCardPadding
    topPadding: 10
    bottomPadding: 10
    implicitHeight: body.implicitHeight + topPadding + bottomPadding
    ColumnLayout {
        id: body
        anchors.fill: parent
        spacing: 5
        QuietHeading { text: qsTr("启动触发") }
        RowLayout {
            Layout.fillWidth: true
            spacing: 5
            ActionButton {
                Layout.fillWidth: true
                text: root.page.state.hotkey
                accented: root.recording
                font.weight: root.hasHotkey || root.recording ? Theme.headingWeight : Theme.bodyWeight
                enabled: !root.page.state.running
                onClicked: root.page.hotkeyEditClicked()
                hint: qsTr("点击后按下要设置的快捷键")
            }
            IconButton { iconName: "delete"; dangerOnHover: true; hint: qsTr("清除启停快捷键"); enabled: !root.page.state.running && root.hasHotkey; onClicked: root.page.hotkeyClearClicked() }
        }
        Rectangle {
            Layout.fillWidth: true
            implicitHeight: 1
            color: Theme.divider
            Accessible.ignored: true
        }
        RowLayout {
            Layout.fillWidth: true
            spacing: 3
            QuietCheck { text: qsTr("开启提示音"); enabled: !root.page.state.running; checked: root.page.state.beepEnabled; onClicked: root.page.beepToggled(checked) }
            Item { Layout.fillWidth: true }
            IconButton { iconName: "music"; hint: qsTr("提示音设置"); enabled: !root.page.state.running; onClicked: root.page.soundSettingsClicked() }
        }
        PluginPanelSlot {
            Layout.fillWidth: true
            slot: root.panelSlot
            running: root.page.state.running
        }
    }
}
