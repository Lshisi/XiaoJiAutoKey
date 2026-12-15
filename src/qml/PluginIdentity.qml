import QtQuick
import XiaoJi.UI

Rectangle {
    id: badge
    required property var record
    readonly property bool certified: !!record.official && !!record.publisherVerified && !record.bundled
    implicitWidth: label.implicitWidth + (certified ? 12 : 0)
    implicitHeight: label.implicitHeight + 4
    radius: 5
    color: certified ? Qt.rgba(Theme.success.r, Theme.success.g, Theme.success.b, Theme.dark ? 0.18 : 0.10) : "transparent"
    Row {
        id: label
        anchors.centerIn: parent
        spacing: 3
        QuietIcon { visible: badge.certified; anchors.verticalCenter: parent.verticalCenter; name: "check"; pixelSize: 12; width: 12; height: 12; color: Theme.success }
        QuietLabel {
            text: badge.record.bundled ? qsTr("内置") : badge.certified ? qsTr("小叽官方") : badge.record.publisherVerified ? qsTr("社区发布") : qsTr("未验证")
            color: badge.certified ? Theme.success : Theme.muted
            font.pixelSize: Theme.captionFontSize
        }
    }
}
