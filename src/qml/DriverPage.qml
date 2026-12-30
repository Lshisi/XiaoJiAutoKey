import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    readonly property QtObject page: driverPageModel
    readonly property bool busy: page.state.busy || page.state.pluginBusy
    readonly property var guideTargets: ({ driver: driverChoice })

    QuietCard {
        watermark: true
        padding: 0
        anchors.fill: parent
        anchors.leftMargin: Theme.canvasLeftInset
        anchors.rightMargin: Theme.pageMargin
        anchors.topMargin: Theme.canvasTopInset
        anchors.bottomMargin: Theme.canvasBottomInset

        QuietScrollView {
            id: scroll
            anchors.fill: parent
            anchors.margins: 1
            autoHideScrollBar: true
            scrollBarMargin: 3
            contentWidth: availableWidth
            contentHeight: Math.max(body.implicitHeight + 2 * (Theme.cardPadding - 1), availableHeight)

            Item {
                width: scroll.availableWidth
                height: Math.max(body.implicitHeight + 2 * (Theme.cardPadding - 1), scroll.availableHeight)

                ColumnLayout {
                    id: body
                    anchors.fill: parent
                    anchors.margins: Theme.cardPadding - 1
                    spacing: 10
                QuietHeading { text: qsTr("驱动管理"); pageTitle: true }
                QuietLabel { Layout.fillWidth: true; text: qsTr("从已启用的驱动插件中选择，状态和管理操作随当前插件显示。"); color: Theme.muted }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider }
                QuietHeading { text: qsTr("运行模式") }
                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel { text: qsTr("使用驱动"); Layout.fillWidth: true }
                    QuietCombo {
                        id: driverChoice
                        Layout.preferredWidth: 190
                        model: root.page.state.providers
                        textRole: "name"
                        valueRole: "id"
                        displayText: currentIndex >= 0 ? currentText : count > 0 ? qsTr("请选择驱动") : qsTr("暂无可用驱动")
                        currentIndex: root.page.state.providerIndex
                        enabled: !root.busy
                        onActivated: root.page.selectProvider(currentValue)
                        Accessible.name: qsTr("使用驱动")
                    }
                    ActionButton {
                        visible: root.page.state.installAvailable
                        text: root.page.state.installText
                        enabled: !root.busy
                        onClicked: root.page.selectProvider(root.page.state.providerId)
                    }
                    ActionButton { visible: root.page.state.pluginManagement; text: qsTr("安装 / 修复"); enabled: !root.busy; onClicked: root.page.managePlugin("repair") }
                }
                ColumnLayout {
                    Layout.fillWidth: true
                    visible: root.page.state.touchpadVisible
                    spacing: 4
                    RowLayout {
                        Layout.fillWidth: true
                        QuietLabel { Layout.fillWidth: true; text: qsTr("笔记本键鼠兼容模式") }
                        ActionButton {
                            text: qsTr("触摸板设置")
                            enabled: !root.busy
                            onClicked: root.page.touchpadSettingsRequested()
                        }
                        QuietSwitch {
                            visible: root.page.state.touchpadAdjustable || root.page.state.touchpadCompatibility
                            enabled: !root.busy
                            checked: root.page.state.touchpadCompatibility
                            Accessible.name: qsTr("笔记本键鼠兼容模式")
                            // 点击和拖动只提交用户选择，是否生效以宿主保存后的状态为准。
                            onToggled: {
                                const requested = checked
                                checked = Qt.binding(() => root.page.state.touchpadCompatibility)
                                root.page.touchpadCompatibilityToggled(requested)
                            }
                        }
                    }
                    QuietLabel {
                        Layout.fillWidth: true
                        color: Theme.muted
                        text: root.page.state.touchpadAdjustable
                            ? qsTr("键盘连发时鼠标点击失效，可开启此项。按键连发期间会将系统触摸板灵敏度临时调至最高，打字时可能误触。")
                            : qsTr("当前系统无法自动调整。若键盘连发时鼠标点击失效，请在触摸板设置中将灵敏度调至最高。")
                    }
                    QuietLabel {
                        Layout.fillWidth: true
                        text: root.page.state.touchpadNotice
                        visible: text.length > 0
                        color: Theme.warning
                    }
                }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8
                    QuietHeading { text: qsTr("当前状态"); Layout.fillWidth: true }
                    ActionButton { visible: root.page.state.diagnosticsAvailable; text: qsTr("诊断信息"); enabled: !root.busy; onClicked: root.page.diagnosticsRequested() }
                    ActionButton { visible: root.page.state.selfCheckAvailable; text: qsTr("一键自检"); enabled: !root.busy; onClicked: root.page.runSelfCheck() }
                }
                Flow {
                    Layout.fillWidth: true
                    spacing: 8
                    visible: root.page.state.hidInstalled || root.page.state.systemDriverUninstall
                    ActionButton { visible: root.page.state.systemDriverUninstall; text: qsTr("卸载当前驱动"); enabled: !root.busy; onClicked: root.page.managePlugin("uninstall") }
                    ActionButton { visible: root.page.state.hidInstalled; text: qsTr("卸载HID"); enabled: !root.busy; onClicked: root.page.uninstallRetiredHid() }
                }
                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel { text: qsTr("概要") }
                    QuietLabel { Layout.fillWidth: true; text: root.page.state.summary; font.weight: Theme.headingWeight; horizontalAlignment: Text.AlignRight }
                }
                QuietTextArea {
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    Layout.minimumHeight: root.page.state.touchpadVisible ? 140 : 210
                    autoHideScrollBar: true
                    text: root.page.state.details
                    readOnly: true
                    background: Rectangle {
                        radius: Theme.inputRadius
                        color: Qt.alpha(Theme.inputFill, Theme.dark ? 0.72 : 0.76)
                        border.width: 1
                        border.color: Theme.divider
                    }
                    Accessible.name: qsTr("驱动详细状态")
                }
                }
            }
        }
    }
}
