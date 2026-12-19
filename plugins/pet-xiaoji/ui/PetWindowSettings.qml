pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetSize.js" as Size

ColumnLayout {
    id: root
    required property QtObject pluginApi
    readonly property var petWindow: {
        const windows = root.pluginApi.runtime.windows || []
        for (let i = 0; i < windows.length; ++i)
            if (windows[i].id === "pet") return windows[i]
        return { open: false, visible: false, topmost: true, clickThrough: false }
    }
    readonly property int previewWidth: Math.round(sizeSlider.value)
    function saveSize() {
        if (root.previewWidth !== Size.widthFor(root.pluginApi.settings.size))
            root.pluginApi.saveSetting("size", root.previewWidth / Size.pixelsPerUnit)
    }
    spacing: 12
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("桌宠大小"); Layout.fillWidth: true }
        QuietSlider {
            id: sizeSlider
            Layout.preferredWidth: 150
            from: Size.minWidth
            to: Size.maxWidth
            stepSize: 1
            value: Size.widthFor(root.pluginApi.settings.size)
            Accessible.name: qsTr("桌宠大小")
            // 拖动时由桌宠按当前角色边界预览，松手才保存整体大小。
            onMoved: {
                if (!pressed) root.saveSize()
                else if (root.petWindow.visible) {
                    root.pluginApi.publish("pet.resize", {width: root.previewWidth})
                }
            }
            onPressedChanged: if (!pressed) root.saveSize()
        }
        QuietLabel {
            Layout.preferredWidth: 42
            horizontalAlignment: Text.AlignRight
            color: Theme.accent
            text: qsTr("%1%").arg(Size.percent(root.previewWidth))
        }
        QuietLabel {
            Layout.preferredWidth: 78
            horizontalAlignment: Text.AlignRight
            text: qsTr("%1 × %2").arg(root.previewWidth).arg(Size.heightFor(root.previewWidth))
            Accessible.name: qsTr("桌宠窗口尺寸，单位为逻辑像素")
        }
    }
    RowLayout {
        Layout.fillWidth: true
        spacing: 5
        Item { Layout.fillWidth: true }
        Repeater {
            model: Size.presets
            delegate: ActionButton {
                id: preset
                required property int modelData
                compact: true
                accented: root.previewWidth === Math.round(Size.defaultWidth * preset.modelData / 100)
                text: qsTr("%1%").arg(preset.modelData)
                onClicked: Size.applyPercent(root.pluginApi, preset.modelData)
            }
        }
        ActionButton {
            compact: true
            text: qsTr("恢复默认")
            leadingIcon: "refresh"
            enabled: root.previewWidth !== Size.defaultWidth
            onClicked: Size.applyPercent(root.pluginApi, 100)
        }
    }
    PetDockSettings {
        Layout.fillWidth: true
        pluginApi: root.pluginApi
        petVisible: root.petWindow.visible === true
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
            onToggled: root.pluginApi.configureWindow("pet", { clickThrough: checked, altUnlockClickThrough: true })
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        wrapMode: Text.WordWrap
        color: Theme.muted
        text: qsTr("开启鼠标穿透后不遮挡底层点击；按住 Alt 悬停桌宠可临时拖动或右键打开菜单解锁，也可从托盘的桌宠菜单解锁。开启桌宠后，下次随主程序启动；关闭桌宠会取消自动恢复。")
    }
}
