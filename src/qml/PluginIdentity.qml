import QtQuick
import XiaoJi.UI

Item {
    id: badge
    required property var record
    property bool compact: false
    property bool showBundled: true
    property bool showPublisherText: false
    property bool showUnreviewedTag: true

    readonly property bool bundled: !!record.bundled
    readonly property bool certified: !!record.official && !!record.publisherVerified && !bundled
    readonly property bool community: !bundled && !certified && !!record.publisherVerified
    readonly property bool unverified: !bundled && !certified && !community
    readonly property bool unreviewed: !bundled && record.reviewed === false
    readonly property string publisherText: {
        const raw = String(record.publisher || "")
        if (!raw.length) return ""
        return raw.replace(/^(github|gitee):/i, "")
    }
    readonly property bool visibleAny: certified || (bundled && showBundled) || community || unverified || (unreviewed && showUnreviewedTag)

    visible: visibleAny
    implicitWidth: visibleAny ? contentRow.implicitWidth : 0
    implicitHeight: visibleAny ? Math.max(18, contentRow.implicitHeight) : 0

    Row {
        id: contentRow
        anchors.verticalCenter: parent.verticalCenter
        spacing: 5

        // 官方认证：无背景框，只留清透绿勾与绿字
        Row {
            visible: badge.certified
            anchors.verticalCenter: parent.verticalCenter
            spacing: 3
            QuietIcon {
                anchors.verticalCenter: parent.verticalCenter
                name: "check"
                pixelSize: 11
                width: 11
                height: 11
                color: Theme.success
            }
            QuietLabel {
                anchors.verticalCenter: parent.verticalCenter
                text: badge.compact ? qsTr("官方") : qsTr("小叽官方")
                color: Theme.success
                font.pixelSize: Theme.captionFontSize
                font.weight: Theme.headingWeight
                wrapMode: Text.NoWrap
            }
        }

        // 内置副本：极轻浅灰文字，无框
        QuietLabel {
            visible: badge.bundled && badge.showBundled
            anchors.verticalCenter: parent.verticalCenter
            text: qsTr("内置")
            color: Theme.muted
            font.pixelSize: Theme.captionFontSize
            wrapMode: Text.NoWrap
        }

        // 社区已验证：按需显示发布账号或简洁标注
        QuietLabel {
            visible: badge.community
            anchors.verticalCenter: parent.verticalCenter
            text: badge.showPublisherText && badge.publisherText.length > 0 ? badge.publisherText : qsTr("社区")
            color: Theme.muted
            font.pixelSize: Theme.captionFontSize
            wrapMode: Text.NoWrap
            elide: Text.ElideRight
            width: Math.min(implicitWidth, badge.compact ? 84 : 136)
        }

        // 未验证或未审核提醒：极轻暖色小圆点 + 微标签
        Rectangle {
            visible: badge.unverified || (badge.unreviewed && badge.showUnreviewedTag)
            anchors.verticalCenter: parent.verticalCenter
            width: warnRow.implicitWidth + 10
            height: Math.max(17, warnRow.implicitHeight + 2)
            radius: 5
            color: Qt.alpha(Theme.warning, Theme.dark ? 0.16 : 0.09)
            border.width: 1
            border.color: Qt.alpha(Theme.warning, Theme.dark ? 0.30 : 0.20)

            Row {
                id: warnRow
                anchors.centerIn: parent
                spacing: 4
                Rectangle {
                    width: 4
                    height: 4
                    radius: 2
                    anchors.verticalCenter: parent.verticalCenter
                    color: Theme.warning
                    Accessible.ignored: true
                }
                QuietLabel {
                    anchors.verticalCenter: parent.verticalCenter
                    text: badge.unverified ? qsTr("未验证") : qsTr("未审核")
                    color: Theme.warning
                    font.pixelSize: Theme.captionFontSize
                    wrapMode: Text.NoWrap
                }
            }
        }
    }
}
