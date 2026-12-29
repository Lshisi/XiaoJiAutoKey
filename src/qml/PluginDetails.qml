import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Popup {
    id: popup
    required property var record
    required property QtObject page
    property bool registered: false
    signal dismissed()
    width: Math.min(430, parent.width - 32)
    height: Math.min(content.implicitHeight + 2 * padding, parent.height - 32)
    x: (parent.width - width) / 2
    y: (parent.height - height) / 2
    padding: Theme.cardPadding
    modal: true
    focus: true
    closePolicy: Popup.CloseOnEscape | Popup.CloseOnPressOutside
    background: Rectangle { radius: Theme.dialogRadius; color: Theme.surface; border.width: 1; border.color: Theme.windowBorder }
    onOpened: { registered = true; page.dispatch("dialog", "", true) }
    function releaseDialog() { if (registered) { registered = false; page.dispatch("dialog", "", false) } }
    onClosed: { releaseDialog(); dismissed() }
    Component.onDestruction: releaseDialog()
    function perform(operation, value) {
        const owner = page
        const pluginId = record.id
        close()
        owner.dispatch(operation, pluginId, value === undefined ? null : value)
    }
    contentItem: QuietScrollView {
        id: scroll
        showScrollBar: false
        contentWidth: availableWidth
        contentHeight: content.implicitHeight
        ColumnLayout {
            id: content
            width: scroll.availableWidth
            spacing: 12
            RowLayout {
                Layout.fillWidth: true
                spacing: 8
                QuietIcon {
                    name: popup.record.icon || (popup.record.hasDriver ? "keyboard" : "puzzle")
                    color: Theme.muted
                    pixelSize: 20
                    Layout.preferredWidth: 20
                    Layout.preferredHeight: 20
                }
                QuietHeading { text: popup.record.name; Layout.fillWidth: true }
                PluginIdentity { record: popup.record }
                CaptionButton { closeAction: true; surfaceHosted: true; hint: qsTr("关闭插件详情"); onClicked: popup.close() }
            }
            QuietLabel { text: popup.record.description; Layout.fillWidth: true; color: Theme.muted }
            QuietLabel { text: qsTr("版本：%1").arg(popup.record.version || "—"); Layout.fillWidth: true }
            QuietLabel { text: qsTr("兼容小叽：%1 起%2").arg(popup.record.minHostVersion || "—").arg(popup.record.maxHostVersion ? qsTr("，至 %1").arg(popup.record.maxHostVersion) : ""); Layout.fillWidth: true }
            QuietLabel { text: qsTr("发布者：%1").arg(popup.record.publisherVerified ? popup.record.publisher : popup.record.bundled ? qsTr("小叽按键随附") : qsTr("发布者未验证")); Layout.fillWidth: true }
            QuietLabel { text: qsTr("作者自述：%1").arg(popup.record.author || "—"); Layout.fillWidth: true; color: Theme.muted }
            QuietLabel { text: popup.record.bundled ? qsTr("审核：随程序提供，不适用独立包审核") : popup.record.reviewed ? qsTr("审核：已审核") : qsTr("审核：未审核"); Layout.fillWidth: true }
            QuietLabel { text: qsTr("安装来源：%1").arg(popup.record.source || "—"); Layout.fillWidth: true }
            QuietLabel { visible: !!popup.record.repository; text: qsTr("发布仓库：%1").arg(popup.record.repository || ""); Layout.fillWidth: true; color: Theme.muted }
            QuietLabel { visible: !!popup.record.error && popup.record.error.length > 0; text: popup.record.error || ""; color: Theme.danger; Layout.fillWidth: true }
            QuietLabel { visible: !!popup.record.disableReason; text: popup.record.disableReason || ""; color: Theme.muted; Layout.fillWidth: true }
            QuietLabel { visible: !!popup.record.removalError; text: popup.record.removalError || ""; color: Theme.warning; Layout.fillWidth: true }
            QuietLabel { visible: !!popup.record.runtimeError; text: popup.record.runtimeError || ""; color: Theme.danger; Layout.fillWidth: true }
            QuietLabel {
                visible: popup.record.hasBackground === true && popup.record.backgroundMode !== "enabled"
                text: popup.record.backgroundRunning ? qsTr("后台运行中。关闭设置页后继续运行，下次启动小叽时恢复。")
                    : popup.record.runtimeStatus === "starting" ? qsTr("后台启动中…") : popup.record.runtimeStatus === "stopping" ? qsTr("后台停止中…")
                    : qsTr("后台未运行。首次安装后需主动启动，停止后不再随小叽恢复。")
                Layout.fillWidth: true
                color: Theme.muted
            }
            QuietLabel {
                visible: popup.record.updateAvailable === true
                text: qsTr("可更新至 %1 · %2").arg(popup.record.latestVersion || "—").arg(popup.record.latestReviewed ? qsTr("已审核") : qsTr("未审核"))
                color: Theme.accent
                Layout.fillWidth: true
            }
            QuietLabel {
                Layout.fillWidth: true
                visible: (popup.record.updateAvailable ? popup.record.latestVersion || "" : popup.record.version || "").includes("-rc.")
                text: qsTr("候选版（RC）供提前试用，部分功能可能不稳定。")
                color: Theme.warning
            }
            QuietLabel { visible: !!popup.record.notes; text: popup.record.notes || ""; color: Theme.muted; Layout.fillWidth: true }
            Flow {
                Layout.fillWidth: true
                spacing: 8
                ActionButton { visible: !!popup.record.repository; text: qsTr("查看发布仓库"); hint: popup.record.repository || ""; onClicked: popup.perform("repository") }
                ActionButton { visible: popup.record.pending === true || (popup.record.integrityError === true && popup.record.repairRequiresRestart === true); text: qsTr("重启应用"); enabled: !popup.page.state.busy; onClicked: popup.perform("restart") }
                PluginTransfer {
                    visible: popup.record.integrityError === true && popup.record.canRepair === true
                    record: popup.record
                    page: popup.page
                    repair: true
                    onRequested: (op, arg) => popup.perform(op, arg)
                }
                PluginTransfer {
                    visible: popup.record.updateAvailable === true || (!popup.record.installed && popup.record.compatible === true)
                    record: popup.record
                    page: popup.page
                    onRequested: (op, arg) => popup.perform(op, arg)
                }
                ActionButton {
                    visible: (popup.record.updateAvailable || (!popup.record.installed && popup.record.compatible === true))
                        && !popup.record.downloaded && popup.page.downloads[popup.record.id] === undefined
                    text: qsTr("仅下载")
                    onClicked: popup.perform("download-only", popup.record.updateAvailable ? popup.record.latestVersion : popup.record.version)
                }
                ActionButton { visible: popup.record.hasManagement === true && popup.record.enabled === true; text: qsTr("安装 / 修复系统驱动"); enabled: !popup.page.state.busy; onClicked: popup.perform("manage") }
                ActionButton { visible: popup.record.hasSystemDriverUninstall === true && popup.record.enabled === true; text: qsTr("卸载系统驱动"); enabled: !popup.page.state.busy; onClicked: popup.perform("uninstall-system") }
                ActionButton { visible: popup.record.enabled !== undefined && popup.record.installed !== false; text: popup.record.removalPendingRestart ? qsTr("继续卸载") : popup.record.removalError ? qsTr("重试卸载") : qsTr("卸载插件"); enabled: !popup.page.state.busy && popup.record.canRemove !== false; onClicked: popup.perform("remove") }
            }
        }
    }
}
