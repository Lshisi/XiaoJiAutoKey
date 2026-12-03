import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    required property QtObject pluginApi
    spacing: 12
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("当前角色"); Layout.fillWidth: true }
        QuietCombo {
            Layout.preferredWidth: 140
            model: [qsTr("纯阳小叽"), qsTr("七秀小叽")]
            currentIndex: root.pluginApi.settings.character === "qixiu" ? 1 : 0
            Accessible.name: qsTr("当前角色")
            onActivated: index => root.pluginApi.saveSetting("character", index === 1 ? "qixiu" : "chunyang")
        }
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("跟随日常打字"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.observeTyping !== false
            Accessible.name: qsTr("跟随日常打字")
            onToggled: root.pluginApi.saveSetting("observeTyping", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: qsTr("随键盘和鼠标活动互动；识别到密码输入框时隐藏键位反馈。输入活动不保存。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("跟随连发与循环输出"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.linkRunning !== false
            Accessible.name: qsTr("跟随连发与循环输出")
            onToggled: root.pluginApi.saveSetting("linkRunning", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: qsTr("实际输出的键位会亮起，双手跟随敲击；暂停或等待游戏时停止输出反馈。键盘配色跟随主程序当前门派。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: text.length > 0
        text: root.pluginApi.inputActivity.error || ""
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
}
