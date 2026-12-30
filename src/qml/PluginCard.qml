import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: card
    required property var record
    required property QtObject page
    property bool showDivider: true
    signal details()

    readonly property bool isError: (!!card.record.error && card.record.error.length > 0) || !!card.record.integrityError
    readonly property string kindLabel: card.record.hasDriver ? qsTr("驱动")
        : card.record.hasPage ? qsTr("页面")
        : card.record.hasWindow ? qsTr("浮窗")
        : card.record.hasTheme ? qsTr("主题包")
        : card.record.hasSound ? qsTr("提示音包")
        : qsTr("扩展")

    implicitHeight: Math.max(66, bodyRow.implicitHeight + 18)
    activeFocusOnTab: true
    Accessible.role: Accessible.Button
    Accessible.name: qsTr("%1，点击查看详情").arg(card.record.name || "")
    Keys.onReturnPressed: card.details()
    Keys.onEnterPressed: card.details()
    Keys.onSpacePressed: card.details()

    HoverHandler { id: cardHover }

    Rectangle {
        anchors.fill: parent
        radius: 10
        color: cardHover.hovered ? Theme.rowHover : "transparent"
        border.width: card.activeFocus ? 2 : 0
        border.color: Theme.accent
        Accessible.ignored: true

        Behavior on color {
            enabled: Theme.motionEnabled && card.visible
            ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
        }
    }

    MouseArea {
        anchors.fill: parent
        cursorShape: Qt.PointingHandCursor
        onClicked: card.details()
        Accessible.ignored: true
    }

    RowLayout {
        id: bodyRow
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.verticalCenter: parent.verticalCenter
        anchors.leftMargin: 8
        anchors.rightMargin: 8
        spacing: 10

        Rectangle {
            Layout.preferredWidth: 34
            Layout.preferredHeight: 34
            Layout.alignment: Qt.AlignVCenter
            radius: 9
            color: card.isError
                ? Qt.alpha(Theme.danger, Theme.dark ? 0.16 : 0.09)
                : cardHover.hovered
                    ? Theme.accentSubtle
                    : Theme.field
            Accessible.ignored: true

            Behavior on color {
                enabled: Theme.motionEnabled && card.visible
                ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
            }

            QuietIcon {
                anchors.centerIn: parent
                name: card.record.icon || (card.record.hasDriver ? "keyboard" : "puzzle")
                pixelSize: 15
                color: card.isError ? Theme.danger : (cardHover.hovered ? Theme.accent : Theme.muted)
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            spacing: 2

            RowLayout {
                id: titleRow
                Layout.fillWidth: true
                spacing: 6

                QuietLabel {
                    text: card.record.name || ""
                    font.pixelSize: Theme.bodyFontSize + 1
                    font.weight: Theme.headingWeight
                    color: Theme.text
                    Layout.minimumWidth: 0
                    Layout.maximumWidth: Math.max(48, titleRow.width - (identity.visible ? identity.implicitWidth + 6 : 0) - 4)
                    elide: Text.ElideRight
                    wrapMode: Text.NoWrap
                }
                PluginIdentity {
                    id: identity
                    Layout.alignment: Qt.AlignVCenter
                    record: card.record
                    compact: true
                    showBundled: false
                    showPublisherText: true
                }
                Item { Layout.fillWidth: true }
            }

            QuietLabel {
                Layout.fillWidth: true
                text: card.record.description || ""
                font.pixelSize: Theme.bodyFontSize
                color: Theme.muted
                maximumLineCount: 1
                elide: Text.ElideRight
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                QuietLabel {
                    text: qsTr("%1 · v%2").arg(card.kindLabel).arg(card.record.version || "—")
                    font.pixelSize: Theme.captionFontSize
                    color: Theme.muted
                    wrapMode: Text.NoWrap
                }
                QuietLabel {
                    visible: !!card.record.builtin
                    text: qsTr("内置项")
                    font.pixelSize: Theme.captionFontSize
                    color: Theme.muted
                    wrapMode: Text.NoWrap
                }
                QuietLabel {
                    visible: transfer.ready && !transfer.active && !transfer.installed
                    text: qsTr("已下载")
                    font.pixelSize: Theme.captionFontSize
                    color: Theme.accent
                    wrapMode: Text.NoWrap
                }
                QuietLabel {
                    visible: !!card.record.pending
                    text: qsTr("待重启")
                    font.pixelSize: Theme.captionFontSize
                    color: Theme.warning
                    wrapMode: Text.NoWrap
                }
                Item { Layout.fillWidth: true }
            }
        }

        PluginTransfer {
            id: transfer
            Layout.alignment: Qt.AlignVCenter
            pill: true
            compactChipWhenInstalled: true
            record: card.record
            page: card.page
            onRequested: (op, arg) => card.page.dispatch(op, card.record.id, arg)
        }
    }

    Rectangle {
        visible: card.showDivider && !cardHover.hovered
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        anchors.leftMargin: 52
        anchors.rightMargin: 8
        height: 1
        color: Theme.divider
        Accessible.ignored: true
    }
}
