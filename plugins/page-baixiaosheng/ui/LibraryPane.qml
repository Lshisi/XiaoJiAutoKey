import QtQuick
import QtQuick.Controls.Basic as Controls
import QtQuick.Layouts
import XiaoJi.UI
import "AlmanacData.js" as Data

// 资料栏目 dispatcher: each section with its own layout gets a dedicated pane; the rest share the card list.
ColumnLayout {
    id: root
    required property int section
    required property string dungeon
    required property QtObject pluginApi
    required property bool previewMode
    required property var samples
    signal weiboSettingsRequested()
    spacing: Theme.cardGap
    readonly property bool dedicated: [1, 2, 4, 6, 7].includes(root.section)
    // Keep the model id distinct from the child panes' `book` property so QML never self-shadows it.
    LibraryModel { id: library; section: root.section; pluginApi: root.pluginApi; previewMode: root.previewMode; samples: root.samples }
    QuietLabel { visible: root.section === 6 && !!root.dungeon; Layout.fillWidth: true; text: root.dungeon }
    Loader {
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        active: root.dedicated
        visible: root.dedicated
        sourceComponent: root.section === 1 ? examPane : root.section === 2 ? noticePane : root.section === 4 ? serverPane : root.section === 6 ? foodPane : root.section === 7 ? flowerPane : null
    }
    // 技改 and 奇遇 keep a filter row above a shared card list.
    ColumnLayout {
        visible: !root.dedicated
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        spacing: Theme.cardGap
        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            QuietTextField {
                visible: root.section === 5
                Layout.preferredWidth: Math.min(220, root.width)
                Layout.preferredHeight: Theme.buttonHeight
                maximumLength: 80
                placeholderText: qsTr("搜索奇遇名称")
                Accessible.name: placeholderText
                onTextEdited: library.search = text.trim()
            }
            QuietCombo {
                visible: root.section === 3
                Layout.preferredWidth: 140
                Layout.preferredHeight: Theme.buttonHeight
                model: [qsTr("全门派公告"), qsTr("我的关注")].concat(Data.schools)
                currentIndex: model.indexOf(library.school)
                Accessible.name: qsTr("技改范围")
                onActivated: index => library.school = model[index]
            }
            QuietCombo {
                visible: root.section === 5
                Layout.preferredWidth: 114
                Layout.preferredHeight: Theme.buttonHeight
                model: [qsTr("全部奇遇"), qsTr("绝世奇遇"), qsTr("世界奇遇"), qsTr("宠物奇遇")]
                currentIndex: model.indexOf(library.category)
                Accessible.name: qsTr("奇遇类别")
                onActivated: index => library.category = model[index]
            }
            Item { Layout.fillWidth: true }
            IconButton {
                Layout.preferredWidth: Theme.buttonHeight
                Layout.preferredHeight: Theme.buttonHeight
                iconName: "refresh"
                hint: qsTr("刷新")
                enabled: !!library.url && !library.busy
                onClicked: library.refresh(true)
            }
        }
        SectionHead {
            Layout.fillWidth: true
            title: root.section === 5 ? qsTr("奇遇图鉴") : qsTr("武学技改")
            meta: root.section === 5 && library.rows.length ? qsTr("共 %1 项").arg(library.rows.length) : ""
            note: root.section === 3 && library.school !== qsTr("全门派公告") && library.school !== qsTr("我的关注") ? library.school : ""
        }
        ListView {
            id: results
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 0
            clip: true
            spacing: 8
            reuseItems: true
            // Lazy-load adventure artwork: do not instantiate or fetch rows outside the viewport.
            cacheBuffer: 0
            model: library.rows
            onModelChanged: positionViewAtBeginning()
            Controls.ScrollBar.vertical: QuietScrollBar {}
            delegate: NoticeCard {
                id: row
                required property var modelData
                width: ListView.view.width - 12
                // 奇遇 shows its artwork on the left and its category chip under the title.
                image: root.section === 5 ? (row.modelData.image || "") : ""
                title: row.modelData.title || ""
                summary: root.section === 5 ? "" : (row.modelData.detail || "")
                meta: root.section === 5 ? "" : (row.modelData.date || "")
                interactive: false
                Chip {
                    visible: root.section === 5
                    text: row.modelData.detail || ""
                    tint: row.modelData.detail === qsTr("绝世奇遇") ? "warning" : row.modelData.detail === qsTr("宠物奇遇") ? "success" : "accent"
                }
                Chip {
                    visible: root.section === 3 && library.source === "extracts" && !!(row.modelData.school)
                    text: row.modelData.school || ""
                    tint: "accent"
                }
                trailing: [
                    ActionButton {
                        visible: library.source === "extracts"
                        quiet: true; compact: true
                        text: library.pins.includes((row.modelData.school || "") + "/" + row.modelData.title) ? qsTr("取消关注") : qsTr("关注招式")
                        onClicked: library.togglePin(row.modelData)
                    },
                    ActionButton {
                        visible: !!(row.modelData.url)
                        quiet: true; compact: true
                        text: root.section === 5 ? qsTr("魔盒攻略") : qsTr("查看原文")
                        enabled: !root.previewMode
                        onClicked: Qt.openUrlExternally(row.modelData.url)
                    }
                ]
            }
            QuietLabel {
                anchors.centerIn: parent
                width: parent.width
                horizontalAlignment: Text.AlignHCenter
                visible: !results.count
                color: Theme.muted
                text: library.busy ? qsTr("更新中…") : library.errorText ? library.errorText : qsTr("暂无匹配记录")
            }
        }
    }
    Component {
        id: examPane
        ExamPane { book: library; previewMode: root.previewMode }
    }
    Component {
        id: noticePane
        NoticePane { book: library; previewMode: root.previewMode; onWeiboSettingsRequested: root.weiboSettingsRequested() }
    }
    Component {
        id: serverPane
        ServerPane { book: library }
    }
    Component {
        id: foodPane
        FoodPane { book: library }
    }
    Component {
        id: flowerPane
        FlowerPane { book: library; pluginApi: root.pluginApi }
    }
}
