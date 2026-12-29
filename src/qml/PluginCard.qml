import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Rectangle {
    id: card
    required property var record
    required property QtObject page
    signal details()
    HoverHandler { id: cardHover }
    radius: Theme.cardRadius
    color: cardHover.hovered ? Theme.hover : Theme.subSurface
    border.width: 1
    border.color: Theme.cardBorder
    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 12
        spacing: 6
        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            Rectangle {
                implicitWidth: 36; implicitHeight: 36
                radius: 9
                color: Theme.surface
                border.width: 1
                border.color: Theme.cardBorder
                QuietIcon { anchors.centerIn: parent; name: card.record.icon || (card.record.hasDriver ? "keyboard" : "puzzle"); pixelSize: 21; color: Theme.accent }
            }
            ColumnLayout {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                spacing: 2
                QuietLabel { Layout.fillWidth: true; Layout.minimumWidth: 0; text: card.record.name; font.weight: Theme.headingWeight; elide: Text.ElideRight; wrapMode: Text.NoWrap }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 6
                    PluginIdentity { visible: !!card.record.official; record: card.record }
                    QuietLabel { visible: !card.record.official; Layout.minimumWidth: 0; Layout.fillWidth: true; text: card.record.publisher || qsTr("未验证"); elide: Text.ElideRight; wrapMode: Text.NoWrap; color: Theme.muted; font.pixelSize: Theme.captionFontSize }
                    QuietLabel { text: card.record.reviewed ? qsTr("已审核") : qsTr("未审核"); color: card.record.reviewed ? Theme.muted : Theme.warning; font.pixelSize: Theme.captionFontSize }
                    Item { visible: !!card.record.official; Layout.fillWidth: true }
                }
            }
            PluginTransfer { id: transfer; record: card.record; page: card.page; onRequested: (op, arg) => card.page.dispatch(op, card.record.id, arg) }
        }
        QuietLabel {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 0
            text: card.record.description || ""
            maximumLineCount: 2
            elide: Text.ElideRight
            color: Theme.bodyText
        }
        RowLayout {
            Layout.fillWidth: true
            QuietLabel {
                Layout.fillWidth: true
                text: (card.record.hasDriver ? qsTr("驱动") : card.record.hasPage ? qsTr("页面") : card.record.hasWindow ? qsTr("窗口") : card.record.hasTheme ? qsTr("主题包") : card.record.hasSound ? qsTr("提示音包") : qsTr("后台")) + "  ·  v" + card.record.version
                color: Theme.muted
                elide: Text.ElideRight
                wrapMode: Text.NoWrap
            }
            QuietLabel { visible: transfer.ready && !transfer.active && !transfer.installed; text: qsTr("已下载"); color: Theme.muted }
            QuietLabel { visible: !!card.record.pending; text: qsTr("待重启"); color: Theme.warning }
            ActionButton { compact: true; quiet: true; text: qsTr("详情"); onClicked: card.details() }
        }
    }
}
