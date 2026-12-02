import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

// 区服状态: servers grouped by zone in a uniform equal-width grid so every column and right edge align.
ColumnLayout {
    id: root
    required property var book
    spacing: Theme.cardGap
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietTextField {
            id: searchBox
            Layout.preferredWidth: Math.min(180, root.width)
            Layout.preferredHeight: Theme.buttonHeight
            maximumLength: 80
            placeholderText: qsTr("搜索区服")
            Accessible.name: placeholderText
            onTextEdited: root.book.search = text.trim()
        }
        QuietCombo {
            Layout.preferredWidth: 110
            Layout.preferredHeight: Theme.buttonHeight
            model: root.book.zones
            currentIndex: model.indexOf(root.book.zone)
            Accessible.name: qsTr("大区")
            onActivated: index => root.book.zone = model[index]
        }
        Item { Layout.fillWidth: true }
        IconButton {
            Layout.preferredWidth: Theme.buttonHeight
            Layout.preferredHeight: Theme.buttonHeight
            iconName: "refresh"
            hint: qsTr("刷新")
            enabled: !root.book.busy
            onClicked: root.book.refresh(true)
        }
    }
    SectionHead {
        Layout.fillWidth: true
        title: qsTr("区服状态")
        meta: root.book.records.length ? qsTr("共 %1 个区服 · %2 个在线").arg(root.book.records.length).arg(root.book.records.filter(row => root.online(row.status)).length) : ""
    }
    QuietScrollView {
        id: scroll
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        readonly property int gridColumns: Math.max(2, Math.floor((availableWidth + 8) / 168))
        readonly property real tileWidth: Math.max(120, Math.floor((availableWidth - 8 * (gridColumns - 1)) / gridColumns))
        ColumnLayout {
            width: scroll.availableWidth
            spacing: 12
            Repeater {
                model: root.book.zones.filter(zone => zone !== qsTr("全部大区") && root.book.rows.some(row => row.zone === zone))
                delegate: ColumnLayout {
                    id: zone
                    required property string modelData
                    readonly property var servers: root.book.rows.filter(row => row.zone === zone.modelData)
                    Layout.fillWidth: true
                    spacing: 6
                    QuietLabel { text: zone.modelData; font.weight: Theme.headingWeight; color: Theme.muted }
                    Grid {
                        Layout.fillWidth: true
                        columns: scroll.gridColumns
                        spacing: 8
                        Repeater {
                            model: zone.servers
                            delegate: Rectangle {
                                id: server
                                required property var modelData
                                readonly property bool up: root.online(modelData.status)
                                // 爆满 and 拥挤 are both live; only maintenance/closed states count as down.
                                readonly property string tint: !server.up ? "danger" : String(modelData.status || "").indexOf("爆满") >= 0 ? "warning" : "success"
                                width: scroll.tileWidth
                                height: serverRow.implicitHeight + 14
                                radius: Theme.buttonRadius
                                color: Theme.field
                                border.color: Theme.border
                                Accessible.role: Accessible.ListItem
                                Accessible.name: modelData.title + " " + modelData.status
                                RowLayout {
                                    id: serverRow
                                    anchors.left: parent.left
                                    anchors.right: parent.right
                                    anchors.verticalCenter: parent.verticalCenter
                                    anchors.leftMargin: 10
                                    anchors.rightMargin: 10
                                    spacing: 6
                                    Rectangle {
                                        Layout.preferredWidth: 8
                                        Layout.preferredHeight: 8
                                        radius: 4
                                        color: server.tint === "success" ? Theme.success : server.tint === "warning" ? Theme.warning : Theme.danger
                                        Accessible.ignored: true
                                    }
                                    QuietLabel {
                                        Layout.fillWidth: true
                                        Layout.minimumWidth: 0
                                        text: server.modelData.title
                                        elide: Text.ElideRight
                                        wrapMode: Text.NoWrap
                                    }
                                    QuietLabel {
                                        text: server.modelData.status
                                        color: Theme.muted
                                        font.pixelSize: Theme.captionFontSize
                                        horizontalAlignment: Text.AlignRight
                                        wrapMode: Text.NoWrap
                                    }
                                }
                            }
                        }
                    }
                }
            }
            QuietLabel {
                Layout.fillWidth: true
                horizontalAlignment: Text.AlignHCenter
                visible: !root.book.rows.length
                color: Theme.muted
                text: root.book.busy ? qsTr("更新中…") : root.book.errorText ? root.book.errorText : qsTr("暂无匹配区服")
            }
        }
    }
    function online(status) { return !!status && String(status).indexOf("维护") < 0 && String(status).indexOf("关闭") < 0 }
}
