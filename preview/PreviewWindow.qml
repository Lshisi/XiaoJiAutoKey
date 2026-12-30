pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Window {
    id: preview
    width: 780
    height: 600
    minimumWidth: 780
    minimumHeight: 600
    maximumHeight: 740
    flags: Qt.Window | Qt.FramelessWindowHint
    visible: false
    title: qsTr("小叽按键 · 全界面预览")
    color: "transparent"

    DropArea {
        anchors.fill: parent
        enabled: !dialogModel.visible && !overviewDialogModel.visible
        // 预览只统计本地 ZIP 数量，不打开或传递真实文件。
        function packageCount(event) {
            let count = 0
            for (const url of event.urls) {
                if (/^file:\/\/\/[a-z]:\/.*\.zip$/i.test(url.toString())) ++count
            }
            return count
        }
        onEntered: drag => { drag.accepted = packageCount(drag) > 0 && !!(drag.supportedActions & Qt.CopyAction) }
        onDropped: drop => {
            const count = packageCount(drop)
            if (!count) return
            drop.accept(Qt.CopyAction)
            pluginCenterModel.dispatch("import", "", count)
        }
    }
    ColumnLayout {
        anchors.fill: parent
        spacing: 0
        AppShell {
            id: appShell
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 560
            bottomCornerRadius: 0
        }
        Rectangle {
            Layout.fillWidth: true
            Layout.minimumHeight: 40
            implicitHeight: Math.max(40, previewFooterRow.implicitHeight + 8)
            radius: Theme.windowRadius
            topLeftRadius: 0
            topRightRadius: 0
            color: Theme.surfaceTint
            Behavior on color {
                enabled: Theme.motionEnabled
                ColorAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
            Rectangle {
                anchors.top: parent.top
                anchors.left: parent.left
                anchors.right: parent.right
                height: 1
                color: Theme.divider
                Accessible.ignored: true
            }
            RowLayout {
                id: previewFooterRow
                anchors.fill: parent
                anchors.leftMargin: Theme.pageMargin
                anchors.rightMargin: Theme.pageMargin
                spacing: Theme.cardGap
                QuietLabel {
                    Layout.fillWidth: true
                    text: qsTr("界面预览 · 操作仅修改示例数据")
                    color: Theme.muted
                    font.pixelSize: Theme.captionFontSize
                }
                QuietCheck { text: qsTr("深色"); checked: Theme.dark; onToggled: appShell.applyThemeModeAnimated(checked ? 2 : 1) }
                QuietCheck { text: qsTr("示例数据"); checked: appView.demoData; onToggled: appView.setDemoData(checked) }
                QuietCheck {
                    text: qsTr("暂停示例")
                    checked: keyPageModel.state.overviewPaused
                    enabled: keyPageModel.state.running || macroPageModel.state.running
                    onClicked: {
                        keyPageModel.setOverviewPaused(checked)
                        macroPageModel.setOverviewPaused(checked)
                    }
                }
                QuietCombo {
                    Layout.preferredWidth: 132
                    model: [qsTr("其它窗口预览…"), qsTr("关闭确认"), qsTr("导入配置"), qsTr("更新下载"),
                        qsTr("分享提示"), qsTr("新手引导"), qsTr("坐标拾取"),
                        qsTr("脆皮山庄出餐单"), qsTr("脆皮山庄主题"), qsTr("灵动岛流光试炼台")]
                    onActivated: { appView.showExample(currentIndex); currentIndex = 0 }
                    Accessible.name: qsTr("选择其它窗口预览")
                }
            }
        }
    }
    Rectangle {
        anchors.fill: parent
        radius: Theme.windowRadius
        color: "transparent"
        border.width: 1
        border.color: Theme.windowBorder
        z: 998
        enabled: false
        Accessible.ignored: true
    }
    Loader {
        id: overviewLoader
        active: overviewDialogModel.visible
        sourceComponent: PreviewDialogWindow {
            model: overviewDialogModel
            ownerWindow: preview
            anchorItem: appShell.workspaceDialogAnchor
        }
    }
    Loader {
        active: dialogModel.visible
        sourceComponent: PreviewDialogWindow {
            readonly property bool fromOverview: dialogModel.dialogState.overviewChild === true && overviewLoader.status === Loader.Ready
            ownerWindow: fromOverview ? (overviewLoader.item as Window) : preview
            sizeReferenceWindow: preview
            anchorItem: fromOverview ? null : appShell.workspaceDialogAnchor
        }
    }
    Loader {
        active: appView.pickerVisible
        sourceComponent: PreviewPickerWindow { ownerWindow: preview }
    }
}
