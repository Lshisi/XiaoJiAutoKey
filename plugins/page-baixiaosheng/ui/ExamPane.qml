import QtQuick
import QtQuick.Controls.Basic as Controls
import QtQuick.Layouts
import XiaoJi.UI

// 科举: shows real in-game exam questions with answers on entry; typing a keyword filters by subject.
ColumnLayout {
    id: root
    required property var book
    required property bool previewMode
    spacing: Theme.cardGap
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietTextField {
            id: searchBox
            Layout.preferredWidth: Math.min(280, root.width)
            Layout.preferredHeight: Theme.buttonHeight
            maximumLength: 80
            placeholderText: qsTr("输入题干或拼音，回车查答案")
            Accessible.name: placeholderText
            // The pane is rebuilt on every section switch; bring back the keyword the model still holds.
            Component.onCompleted: text = root.book.exam
            onTextEdited: { if (!text.trim()) root.book.exam = "" }
            onAccepted: {
                const subject = text.trim()
                if (root.book.exam !== subject) root.book.exam = subject
                else if (subject) root.book.refresh()
            }
        }
        ActionButton {
            visible: root.book.examSearching
            quiet: true
            compact: true
            text: qsTr("清除搜索")
            onClicked: { searchBox.text = ""; root.book.exam = "" }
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
    ListView {
        id: results
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        clip: true
        spacing: 8
        reuseItems: true
        cacheBuffer: 0
        model: root.book.rows
        onModelChanged: positionViewAtBeginning()
        Controls.ScrollBar.vertical: QuietScrollBar {}
        delegate: NoticeCard {
            required property var modelData
            required property int index
            width: ListView.view.width - 12
            title: (index + 1) + ". " + (modelData.title || "")
            summary: modelData.detail || ""
            interactive: false
        }
        QuietLabel {
            anchors.centerIn: parent
            width: parent.width
            horizontalAlignment: Text.AlignHCenter
            visible: !results.count
            color: Theme.muted
            text: {
                if (root.book.busy) return qsTr("更新中…")
                if (root.book.errorText) return root.book.errorText
                return root.book.examSearching ? qsTr("没有匹配的题目") : qsTr("暂时拿不到题库，请稍后刷新")
            }
        }
    }
}
