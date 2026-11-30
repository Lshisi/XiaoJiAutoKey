import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    required property QtObject pluginApi
    spacing: 12
    PetSkin { id: skin; requestedId: root.pluginApi.settings.skinId || "cangjian" }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("桌宠皮肤"); Layout.fillWidth: true }
        QuietCombo {
            Layout.preferredWidth: 160
            model: skin.available
            textRole: "name"
            enabled: root.pluginApi.settings.followFaction !== true
            currentIndex: {
                for (let i = 0; i < skin.available.length; ++i)
                    if (skin.available[i].id === skin.current.id) return i
                return 0
            }
            Accessible.name: qsTr("桌宠皮肤")
            onActivated: root.pluginApi.saveSetting("skinId", skin.available[currentIndex].id)
        }
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("跟随主界面门派"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.followFaction === true
            Accessible.name: qsTr("跟随主界面门派")
            onToggled: root.pluginApi.saveSetting("followFaction", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: qsTr("21 个门派各有自己的小叽；跟随主界面门派时随主题切换。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    QuietLabel {
        Layout.fillWidth: true
        text: skin.fallback ? qsTr("当前门派没有对应形象，先由藏剑小叽陪伴。") : ""
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("跟随运行状态练功"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.linkRunning !== false
            Accessible.name: qsTr("跟随运行状态练功")
            onToggled: root.pluginApi.saveSetting("linkRunning", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: qsTr("连发或循环运行时练剑，暂停时驻剑，全部停止后收工。关闭联动不影响闲时的小动作和打盹。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
}
