import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: workspace
    required property QtObject page
    property bool macroMode: false
    readonly property var selectedIds: workspace.macroMode
        ? workspace.page.state.selectedStepIds : workspace.page.state.selectedBindingIds
    readonly property bool hasSelection: workspace.selectedIds.length > 0
    readonly property var guideTargets: ({
        profile: profileToolbar, add: addButton, mode: keyTable.guideRow,
        hotkey: hotkeyPanel, run: runPanel, pause: shortcutBar,
        options: optionsLoader.status === Loader.Ready ? optionsLoader.item : null
    })
    readonly property alias dialogAnchor: listCard
    RowLayout {
        anchors.fill: parent
        anchors.leftMargin: Theme.canvasLeftInset
        anchors.rightMargin: Theme.pageMargin
        anchors.topMargin: Theme.canvasTopInset
        anchors.bottomMargin: Theme.canvasBottomInset
        spacing: Theme.cardGap
        QuietCard {
            id: listCard
            watermark: true
            objectName: workspace.visible ? "workspaceDialogAnchor" : ""
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.preferredWidth: 0
            Layout.minimumWidth: 0
            ColumnLayout {
                anchors.fill: parent
                spacing: 9
                ProfileToolbar { id: profileToolbar; Layout.fillWidth: true; page: workspace.page; macroMode: workspace.macroMode }
                Rectangle {
                    Layout.fillWidth: true
                    implicitHeight: 1
                    color: Theme.divider
                    Accessible.ignored: true
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 6
                    QuietHeading {
                        visible: !workspace.hasSelection
                        text: workspace.macroMode ? qsTr("循环列表") : qsTr("按键列表")
                        pageTitle: true
                    }
                    QuietHeading {
                        visible: workspace.hasSelection
                        text: qsTr("已选 %1 项").arg(workspace.selectedIds.length)
                        pageTitle: true
                    }
                    ActionButton {
                        visible: !workspace.macroMode && keyPageModel.state.updateVersion.length > 0
                        text: qsTr("有新版本 V%1").arg(keyPageModel.state.updateVersion)
                        compact: true
                        quiet: true
                        accented: true
                        onClicked: keyPageModel.updateBadgeClicked()
                    }
                    Item { Layout.fillWidth: true }
                    ActionButton {
                        visible: !workspace.hasSelection
                        text: qsTr("按键总览")
                        leadingIcon: "keyboard"
                        compact: true
                        onClicked: workspace.page.overviewRequested()
                    }
                    ActionButton {
                        visible: workspace.hasSelection
                        text: qsTr("修改参数")
                        compact: true
                        enabled: !workspace.page.running
                        onClicked: workspace.page.batchEditRequested()
                    }
                    ActionButton {
                        visible: workspace.hasSelection && workspace.macroMode
                        text: qsTr("复制")
                        compact: true
                        enabled: !workspace.page.running
                        onClicked: workspace.page.batchDuplicateRequested()
                    }
                    ActionButton {
                        visible: workspace.hasSelection
                        Layout.leftMargin: 2
                        text: qsTr("删除")
                        leadingIcon: "delete"
                        compact: true
                        enabled: !workspace.page.running
                        onClicked: workspace.page.batchDeleteRequested()
                    }
                    ActionButton {
                        visible: workspace.hasSelection
                        text: qsTr("取消选择")
                        compact: true
                        quiet: true
                        onClicked: workspace.macroMode
                            ? workspace.page.clearStepSelection()
                            : workspace.page.clearBindingSelection()
                    }
                    ActionButton {
                        visible: workspace.macroMode && !workspace.hasSelection
                        text: qsTr("录制一轮")
                        compact: true
                        enabled: !workspace.page.running
                        onClicked: workspace.page.recordMacroRequested()
                    }
                    ActionButton {
                        id: addButton
                        visible: !workspace.hasSelection
                        text: workspace.macroMode ? qsTr("添加步骤") : qsTr("添加按键")
                        leadingIcon: "add"
                        compact: true
                        accented: true
                        enabled: !workspace.page.running
                        onClicked: Qt.callLater(() => {
                            if (workspace.macroMode) workspace.page.addStepRequested()
                            else workspace.page.addRequested()
                        })
                    }
                }
                WorkspaceTable {
                    id: keyTable
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    Layout.leftMargin: 1 - listCard.leftPadding
                    Layout.rightMargin: 1 - listCard.rightPadding
                    page: workspace.page
                    macroMode: workspace.macroMode
                    contentLeftPadding: Math.max(0, listCard.leftPadding - 1)
                    contentRightPadding: Math.max(0, listCard.rightPadding - 1)
                }
                MacroTimingSummary {
                    id: timingSummary
                    visible: workspace.macroMode
                    Layout.fillWidth: true
                    page: workspace.page
                }
                ShortcutBar { id: shortcutBar; Layout.fillWidth: true; page: workspace.page; macroMode: workspace.macroMode }
            }
        }
        ColumnLayout {
            Layout.fillWidth: false
            Layout.preferredWidth: Theme.controlPanelWidth
            Layout.minimumWidth: Theme.controlPanelWidth
            Layout.maximumWidth: Theme.controlPanelWidth
            Layout.fillHeight: true
            spacing: Theme.cardGap
            RunPanel { id: runPanel; Layout.fillWidth: true; Layout.fillHeight: false; Layout.minimumHeight: implicitHeight; page: workspace.page }
            HotkeyPanel { id: hotkeyPanel; Layout.fillWidth: true; Layout.fillHeight: false; Layout.minimumHeight: implicitHeight; page: workspace.page; panelSlot: workspace.macroMode ? "macro.hotkey" : "keys.hotkey" }
            Loader {
                id: optionsLoader
                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.minimumHeight: implicitHeight
                sourceComponent: workspace.macroMode ? macroOptions : repeatOptions
                Component { id: repeatOptions; RepeatOptions { page: workspace.page } }
                Component { id: macroOptions; MacroOptions { page: workspace.page } }
            }
        }
    }
}
