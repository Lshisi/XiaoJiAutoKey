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
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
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
            onMoved: {
                if (!pressed) root.saveSize()
                else if (root.petWindow.visible) {
                    const next = Size.surfaceMetrics(root.previewWidth, root.displayMode)
                    const opts = { width: next.surfaceWidth, height: next.surfaceHeight, contentInsets: next.insets }
                    if (root.petWindow.width > 0 && root.petWindow.height > 0) {
                        opts.x = root.petWindow.x + Math.round((root.petWindow.width - next.surfaceWidth) / 2)
                        opts.y = root.petWindow.y + (root.petWindow.height - next.surfaceHeight)
                    }
                    root.pluginApi.configureWindow("pet", opts)
                }
            }
            onPressedChanged: if (!pressed) root.saveSize()
        }
        QuietLabel {
            text: qsTr("%1 × %2").arg(Size.modelWidthFor(root.previewWidth, root.displayMode)).arg(Size.heightFor(root.previewWidth, root.displayMode))
            Accessible.name: qsTr("桌宠窗口尺寸，单位为逻辑像素")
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
        text: qsTr("开启鼠标穿透后不遮挡底层点击；按住 Alt 悬停桌宠可临时拖动或右键打开菜单解锁，也可在此关闭开关。开启桌宠后，下次随小叽恢复；关闭桌宠会取消自动恢复。")
    }
}
