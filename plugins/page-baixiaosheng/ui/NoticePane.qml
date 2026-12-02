import QtQuick
import QtQuick.Controls.Basic as Controls
import QtQuick.Layouts
import XiaoJi.UI

// 江湖公告: three visible tabs instead of a dropdown, each rendered as picture cards.
ColumnLayout {
    id: root
    required property var book
    required property bool previewMode
    signal weiboSettingsRequested()
    readonly property var channels: ["maintenance", "news", "weibo"]
    spacing: Theme.cardGap
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        AlmanacTabs {
            Layout.fillWidth: true
            labels: [qsTr("维护更新"), qsTr("官方资讯"), qsTr("官方微博")]
            selectedIndex: root.channels.indexOf(root.book.channel)
            Accessible.name: qsTr("公告分类")
            onActivated: index => root.book.channel = root.channels[index]
        }
        IconButton {
            Layout.preferredWidth: Theme.buttonHeight
            Layout.preferredHeight: Theme.buttonHeight
            iconName: "refresh"
            hint: qsTr("刷新")
            enabled: !root.book.busy
            onClicked: root.book.refresh(true)
        }
    }
    ListView {
        id: results
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        clip: true
        spacing: 8
        reuseItems: true
        // Only cards near the viewport exist, so their pictures cannot be requested early.
        cacheBuffer: 0
        model: root.book.rows
        onModelChanged: positionViewAtBeginning()
        Controls.ScrollBar.vertical: QuietScrollBar {}
        delegate: root.book.channel === "weibo" ? weiboCard : noticeCard
        Component {
            id: noticeCard
            NoticeCard {
                required property var modelData
                required property int index
                width: ListView.view.width - 12
                title: modelData.title || ""
                summary: modelData.summary || ""
                meta: modelData.detail || ""
                image: modelData.image || ""
                interactive: false
                trailing: ActionButton {
                    visible: !!(modelData.url && modelData.url.length > 0)
                    quiet: true; compact: true
                    text: qsTr("查看原文")
                    enabled: !root.previewMode
                    onClicked: Qt.openUrlExternally(modelData.url)
                }
            }
        }
        Component {
            id: weiboCard
            NoticeCard {
                id: weibo
                required property var modelData
                required property int index
                readonly property var media: modelData.images || []
                width: ListView.view.width - 12
                title: modelData.title || ""
                summary: modelData.summary || ""
                meta: modelData.detail || ""
                interactive: false
                trailingAlignment: Qt.AlignTop
                trailing: ActionButton {
                    visible: !!(modelData.url && modelData.url.length > 0)
                    quiet: true; compact: true
                    text: qsTr("查看原文")
                    enabled: !root.previewMode
                    onClicked: Qt.openUrlExternally(modelData.url)
                }
                Grid {
                    id: pictures
                    Layout.fillWidth: true
                    visible: media.length > 0
                    // One picture gets a wide banner; a grid keeps square tiles (2 and 4 in two columns, otherwise three).
                    columns: media.length === 1 ? 1 : media.length === 2 || media.length === 4 ? 2 : 3
                    spacing: 6
                    Repeater {
                        model: media
                        delegate: RemoteImage {
                            required property url modelData
                            // Only tiles on a card that scrolled into view start their download.
                            active: weibo.inViewport
                            width: pictures.columns === 1 ? Math.min(320, pictures.width) : Math.floor((pictures.width - 6 * (pictures.columns - 1)) / pictures.columns)
                            height: pictures.columns === 1 ? Math.round(width * 0.56) : width
                            source: modelData
                        }
                    }
                }
            }
        }
        QuietLabel {
            anchors.centerIn: parent
            width: parent.width
            horizontalAlignment: Text.AlignHCenter
            visible: !results.count
            color: Theme.muted
            text: root.book.busy ? qsTr("更新中…") : root.book.errorText ? root.book.errorText : qsTr("暂无记录")
        }
    }
    RowLayout {
        Layout.fillWidth: true
        visible: root.book.channel === "weibo"
        ActionButton { text: qsTr("官博提醒"); compact: true; quiet: true; onClicked: root.weiboSettingsRequested() }
        Item { Layout.fillWidth: true }
        ActionButton { enabled: !root.previewMode; text: qsTr("官博主页"); compact: true; quiet: true; onClicked: Qt.openUrlExternally("https://weibo.com/1761587065/profile") }
    }
}
