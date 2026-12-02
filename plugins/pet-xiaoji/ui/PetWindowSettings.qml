import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    required property QtObject pluginApi
    readonly property var petWindow: {
        const windows = root.pluginApi.runtime.windows || []
        for (let i = 0; i < windows.length; ++i)
            if (windows[i].id === "pet") return windows[i]
        return { open: false, visible: false, topmost: true, clickThrough: false }
    }
    PetSizing { id: sizing; storedSize: root.pluginApi.settings.size }
    spacing: 12
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("桌宠大小"); Layout.fillWidth: true }
        QuietCombo {
            Layout.preferredWidth: 160
            model: [qsTr("小"), qsTr("中"), qsTr("大")]
            currentIndex: sizing.selectedIndex
            Accessible.name: qsTr("桌宠大小")
            onActivated: index => root.pluginApi.saveSetting("size", sizing.sizes[index])
        }
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("窗口置顶"); Layout.fillWidth: true }
        QuietSwitch {
            enabled: root.petWindow.open
            checked: root.petWindow.topmost === true
            Accessible.name: qsTr("窗口置顶")
            onToggled: root.pluginApi.configureWindow("pet", { topmost: checked })
        }
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("鼠标穿透"); Layout.fillWidth: true }
        QuietSwitch {
            enabled: root.petWindow.open
            checked: root.petWindow.clickThrough === true
            Accessible.name: qsTr("鼠标穿透")
            onToggled: root.pluginApi.configureWindow("pet", { clickThrough: checked })
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        wrapMode: Text.WordWrap
        color: Theme.muted
        text: qsTr("关闭鼠标穿透可恢复交互。开启桌宠后，下次随小叽恢复；关闭桌宠会取消自动恢复。")
    }
}
