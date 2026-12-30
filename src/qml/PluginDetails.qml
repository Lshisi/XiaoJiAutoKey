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

    readonly property bool isError: (!!popup.record.error && popup.record.error.length > 0) || !!popup.record.integrityError
    readonly property string kindLabel: popup.record.hasDriver ? qsTr("驱动")
        : popup.record.hasPage ? qsTr("页面")
        : popup.record.hasWindow ? qsTr("浮窗")
        : popup.record.hasTheme ? qsTr("主题包")
        : popup.record.hasSound ? qsTr("提示音包")
        : qsTr("扩展")
    readonly property bool hasFooterActions: !!popup.record.repository
        || popup.record.pending === true
        || (popup.record.integrityError === true && popup.record.repairRequiresRestart === true)
        || (popup.record.integrityError === true && popup.record.canRepair === true)
        || popup.record.updateAvailable === true
        || (!popup.record.installed && popup.record.compatible === true)
        || (popup.record.hasManagement === true && popup.record.enabled === true)
        || (popup.record.hasSystemDriverUninstall === true && popup.record.enabled === true)
        || (popup.record.enabled !== undefined && popup.record.installed !== false)

    width: Math.min(448, (parent ? parent.width : 480) - 32)
    height: Math.min(headerRow.implicitHeight + scrollContent.implicitHeight + (footerBar.visible ? footerBar.implicitHeight + 12 : 0) + 2 * padding + 24, (parent ? parent.height : 520) - 32)
    x: Math.round(((parent ? parent.width : width) - width) / 2)
    y: Math.round(((parent ? parent.height : height) - height) / 2)
    padding: 16
    modal: true
    focus: true
    closePolicy: Popup.CloseOnEscape | Popup.CloseOnPressOutside

    Overlay.modal: Rectangle {
        color: Theme.dark ? Qt.rgba(0, 0, 0, 0.45) : Qt.rgba(0.06, 0.09, 0.16, 0.24)
    }

    background: Item {
        Rectangle {
            x: 2
            y: 4
            width: Math.max(0, parent.width - 4)
            height: parent.height
            radius: Theme.dialogRadius
            color: Theme.cardShadowFar
            Accessible.ignored: true
        }
        Rectangle {
            x: 1
            y: 2
            width: Math.max(0, parent.width - 2)
            height: parent.height
            radius: Theme.dialogRadius
            color: Theme.cardShadowNear
            Accessible.ignored: true
        }
        Rectangle {
            anchors.fill: parent
            radius: Theme.dialogRadius
            color: Theme.surface
            border.width: 1
            border.color: Theme.windowBorder
            Accessible.ignored: true
        }
    }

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

    component MetaRow: ColumnLayout {
        id: metaRow
        required property string label
        required property string value
        property bool mutedValue: false
        property bool showDivider: true

        Layout.fillWidth: true
        spacing: 0

        Rectangle {
            visible: metaRow.showDivider
            Layout.fillWidth: true
            Layout.preferredHeight: 1
            color: Theme.divider
            Accessible.ignored: true
        }

        RowLayout {
            Layout.fillWidth: true
            Layout.leftMargin: 12
            Layout.rightMargin: 12
            Layout.topMargin: 8
            Layout.bottomMargin: 8
            spacing: 12

            QuietLabel {
                Layout.preferredWidth: 66
                Layout.alignment: Qt.AlignTop
                text: metaRow.label
                font.pixelSize: Theme.bodyFontSize
                color: Theme.muted
                wrapMode: Text.NoWrap
            }
            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                text: metaRow.value
                font.pixelSize: Theme.bodyFontSize
                color: metaRow.mutedValue ? Theme.muted : Theme.bodyText
                wrapMode: Text.WrapAnywhere
            }
        }
    }

    component DetailBanner: Rectangle {
        id: banner
        property string title: ""
        property string body: ""
        property color toneColor: Theme.muted
        property bool neutral: false

        visible: title.length > 0 || body.length > 0
        Layout.fillWidth: true
        implicitHeight: bannerCol.implicitHeight + 16
        radius: 8
        color: neutral ? Theme.field : Qt.alpha(toneColor, Theme.dark ? 0.14 : 0.08)
        border.width: 1
        border.color: neutral ? Theme.cardBorder : Qt.alpha(toneColor, Theme.dark ? 0.28 : 0.20)

        ColumnLayout {
            id: bannerCol
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            anchors.leftMargin: 12
            anchors.rightMargin: 12
            spacing: 3

            QuietLabel {
                visible: banner.title.length > 0
                Layout.fillWidth: true
                text: banner.title
                font.pixelSize: Theme.bodyFontSize
                font.weight: Theme.headingWeight
                color: banner.neutral ? Theme.text : banner.toneColor
            }
            QuietLabel {
                visible: banner.body.length > 0
                Layout.fillWidth: true
                text: banner.body
                font.pixelSize: Theme.bodyFontSize
                color: banner.title.length > 0 ? Theme.bodyText : banner.toneColor
            }
        }
    }

    contentItem: ColumnLayout {
        spacing: 12

        RowLayout {
            id: headerRow
            Layout.fillWidth: true
            spacing: 10

            Rectangle {
                Layout.preferredWidth: 38
                Layout.preferredHeight: 38
                Layout.alignment: Qt.AlignTop
                radius: 10
                color: popup.isError
                    ? Qt.alpha(Theme.danger, Theme.dark ? 0.16 : 0.09)
                    : Theme.accentSubtle
                Accessible.ignored: true

                QuietIcon {
                    anchors.centerIn: parent
                    name: popup.record.icon || (popup.record.hasDriver ? "keyboard" : "puzzle")
                    pixelSize: 17
                    color: popup.isError ? Theme.danger : Theme.accent
                }
            }

            ColumnLayout {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                spacing: 3

                QuietHeading {
                    Layout.fillWidth: true
                    text: popup.record.name || ""
                    elide: Text.ElideRight
                    wrapMode: Text.NoWrap
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8

                    PluginIdentity {
                        Layout.alignment: Qt.AlignVCenter
                        record: popup.record
                        showPublisherText: true
                    }
                    QuietLabel {
                        Layout.alignment: Qt.AlignVCenter
                        text: qsTr("%1 · v%2").arg(popup.kindLabel).arg(popup.record.version || "—")
                        font.pixelSize: Theme.captionFontSize
                        color: Theme.muted
                        wrapMode: Text.NoWrap
                    }
                    Item { Layout.fillWidth: true }
                }
            }

            CaptionButton {
                Layout.alignment: Qt.AlignTop
                closeAction: true
                surfaceHosted: true
                hint: qsTr("关闭插件详情")
                onClicked: popup.close()
            }
        }

        QuietScrollView {
            id: scroll
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 0
            showScrollBar: false
            contentWidth: availableWidth
            contentHeight: scrollContent.implicitHeight

            ColumnLayout {
                id: scrollContent
                width: scroll.availableWidth
                spacing: 10

                QuietLabel {
                    visible: text.length > 0
                    Layout.fillWidth: true
                    text: popup.record.description || ""
                    color: Theme.bodyText
                    lineHeight: 1.4
                }

                DetailBanner {
                    body: popup.record.error || ""
                    toneColor: Theme.danger
                }

                DetailBanner {
                    body: popup.record.runtimeError || ""
                    toneColor: Theme.danger
                }

                DetailBanner {
                    body: popup.record.removalError || ""
                    toneColor: Theme.warning
                }

                DetailBanner {
                    body: popup.record.disableReason || ""
                    toneColor: Theme.muted
                    neutral: true
                }

                DetailBanner {
                    visible: popup.record.updateAvailable === true
                    title: qsTr("可更新至 %1 · %2").arg(popup.record.latestVersion || "—").arg(popup.record.latestReviewed ? qsTr("已审核") : qsTr("未审核"))
                    body: popup.record.notes || ""
                    toneColor: Theme.accent
                }

                DetailBanner {
                    visible: (popup.record.updateAvailable ? popup.record.latestVersion || "" : popup.record.version || "").includes("-rc.")
                    body: qsTr("候选版（RC）供提前试用，部分功能可能不稳定。")
                    toneColor: Theme.warning
                }

                DetailBanner {
                    visible: popup.record.hasBackground === true && popup.record.backgroundMode !== "enabled"
                    neutral: true
                    toneColor: Theme.muted
                    body: popup.record.backgroundRunning ? qsTr("后台运行中。关闭设置页后继续运行，下次启动小叽时恢复。")
                        : popup.record.runtimeStatus === "starting" ? qsTr("后台启动中…")
                        : popup.record.runtimeStatus === "stopping" ? qsTr("后台停止中…")
                        : qsTr("后台未运行。首次安装后需主动启动，停止后不再随小叽恢复。")
                }

                Rectangle {
                    Layout.fillWidth: true
                    implicitHeight: metaColumn.implicitHeight
                    radius: 10
                    color: Theme.surfaceTint
                    border.width: 1
                    border.color: Theme.cardBorder

                    ColumnLayout {
                        id: metaColumn
                        anchors.fill: parent
                        spacing: 0

                        MetaRow {
                            showDivider: false
                            label: qsTr("版本")
                            value: qsTr("v%1").arg(popup.record.version || "—")
                        }
                        MetaRow {
                            label: qsTr("兼容小叽")
                            value: qsTr("%1 起%2").arg(popup.record.minHostVersion || "—")
                                .arg(popup.record.maxHostVersion ? qsTr("，至 %1").arg(popup.record.maxHostVersion) : "")
                        }
                        MetaRow {
                            label: qsTr("发布者")
                            value: popup.record.publisherVerified ? popup.record.publisher
                                : popup.record.bundled ? qsTr("小叽按键随附")
                                : qsTr("发布者未验证")
                        }
                        MetaRow {
                            label: qsTr("作者自述")
                            value: popup.record.author || "—"
                            mutedValue: true
                        }
                        MetaRow {
                            label: qsTr("审核状态")
                            value: popup.record.bundled ? qsTr("随程序提供，不适用独立包审核")
                                : popup.record.reviewed ? qsTr("已审核")
                                : qsTr("未审核")
                        }
                        MetaRow {
                            label: qsTr("安装来源")
                            value: popup.record.source || "—"
                        }
                        MetaRow {
                            visible: !!popup.record.repository
                            label: qsTr("发布仓库")
                            value: popup.record.repository || ""
                            mutedValue: true
                        }
                    }
                }

                DetailBanner {
                    visible: !!popup.record.notes && popup.record.updateAvailable !== true
                    neutral: true
                    title: qsTr("版本说明")
                    body: popup.record.notes || ""
                }
            }
        }

        ColumnLayout {
            id: footerBar
            visible: popup.hasFooterActions
            Layout.fillWidth: true
            spacing: 10

            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: 1
                color: Theme.divider
                Accessible.ignored: true
            }

            Flow {
                Layout.fillWidth: true
                spacing: 8

                ActionButton {
                    visible: !!popup.record.repository
                    compact: true
                    text: qsTr("查看发布仓库")
                    hint: popup.record.repository || ""
                    onClicked: popup.perform("repository")
                }
                ActionButton {
                    visible: popup.record.hasManagement === true && popup.record.enabled === true
                    compact: true
                    text: qsTr("安装 / 修复系统驱动")
                    enabled: !popup.page.state.busy
                    onClicked: popup.perform("manage")
                }
                ActionButton {
                    visible: popup.record.hasSystemDriverUninstall === true && popup.record.enabled === true
                    compact: true
                    text: qsTr("卸载系统驱动")
                    enabled: !popup.page.state.busy
                    onClicked: popup.perform("uninstall-system")
                }
                ActionButton {
                    visible: popup.record.enabled !== undefined && popup.record.installed !== false
                    compact: true
                    text: popup.record.removalPendingRestart ? qsTr("继续卸载")
                        : popup.record.removalError ? qsTr("重试卸载")
                        : qsTr("卸载插件")
                    enabled: !popup.page.state.busy && popup.record.canRemove !== false
                    onClicked: popup.perform("remove")
                }
                ActionButton {
                    visible: (popup.record.updateAvailable || (!popup.record.installed && popup.record.compatible === true))
                        && !popup.record.downloaded && popup.page.downloads[popup.record.id] === undefined
                    compact: true
                    text: qsTr("仅下载")
                    onClicked: popup.perform("download-only", popup.record.updateAvailable ? popup.record.latestVersion : popup.record.version)
                }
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
                    visible: popup.record.pending === true || (popup.record.integrityError === true && popup.record.repairRequiresRestart === true)
                    compact: true
                    primary: true
                    text: qsTr("重启应用")
                    enabled: !popup.page.state.busy
                    onClicked: popup.perform("restart")
                }
            }
        }
    }
}
