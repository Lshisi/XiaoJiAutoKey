import QtQuick
import QtQuick.Controls.Basic as Controls
import QtQuick.Layouts
import XiaoJi.UI
import "AlmanacData.js" as Data

ColumnLayout {
    id: root
    required property int section
    required property string dungeon
    required property QtObject pluginApi
    required property bool previewMode
    required property var samples
    signal weiboSettingsRequested()
    spacing: Theme.cardGap
    LibraryModel { id: book; section: root.section; pluginApi: root.pluginApi; previewMode: root.previewMode; samples: root.samples }
    QuietLabel { visible: root.section === 6 && !!root.dungeon; Layout.fillWidth: true; text: root.dungeon }
    Flow {
        id: filters
        Layout.fillWidth: true
        Layout.fillHeight: false
        spacing: 8
        readonly property real controlHeight: Math.max(Theme.buttonHeight, searchBox.implicitHeight, serverBox.implicitHeight)
        QuietTextField {
            id: searchBox
            visible: [1, 4, 5].includes(root.section)
            width: Math.min(220, filters.width)
            height: filters.controlHeight
            maximumLength: 80
            placeholderText: root.section === 1 ? qsTr("输入科举题干或拼音，回车查询") : root.section === 4 ? qsTr("搜索区服") : qsTr("搜索奇遇名称")
            Accessible.name: placeholderText
            onTextEdited: { if (root.section !== 1) book.search = text.trim(); else if (!text.trim()) book.exam = "" }
            onAccepted: {
                if (root.section !== 1) return
                const subject = text.trim()
                if (book.exam !== subject) book.exam = subject
                else if (subject) book.refresh()
            }
        }
        QuietCombo {
            visible: root.section === 2
            width: 118
            height: filters.controlHeight
            model: [qsTr("维护更新"), qsTr("官方资讯"), qsTr("官方微博")]
            readonly property var channels: ["maintenance", "news", "weibo"]
            currentIndex: channels.indexOf(book.channel)
            Accessible.name: qsTr("公告分类")
            onActivated: index => book.channel = channels[index]
        }
        QuietCombo {
            visible: root.section === 3
            width: 140
            height: filters.controlHeight
            model: [qsTr("全门派公告"), qsTr("我的关注")].concat(Data.schools)
            currentIndex: model.indexOf(book.school)
            Accessible.name: qsTr("技改范围")
            onActivated: index => book.school = model[index]
        }
        QuietCombo {
            visible: root.section === 4
            width: 110
            height: filters.controlHeight
            model: book.zones
            currentIndex: model.indexOf(book.zone)
            Accessible.name: qsTr("大区")
            onActivated: index => book.zone = model[index]
        }
        QuietCombo {
            visible: root.section === 5
            width: 114
            height: filters.controlHeight
            model: [qsTr("全部奇遇"), qsTr("绝世奇遇"), qsTr("世界奇遇"), qsTr("宠物奇遇")]
            currentIndex: model.indexOf(book.category)
            Accessible.name: qsTr("奇遇类别")
            onActivated: index => book.category = model[index]
        }
        QuietCombo {
            visible: root.section === 6
            width: 128
            height: filters.controlHeight
            model: book.foodNames
            currentIndex: model.indexOf(book.kungfu)
            Accessible.name: qsTr("心法")
            onActivated: index => book.kungfu = model[index]
        }
        QuietCombo {
            visible: root.section === 6
            width: 86
            height: filters.controlHeight
            model: [qsTr("紫色"), qsTr("蓝色")]
            currentIndex: book.quality === "紫" ? 0 : 1
            Accessible.name: qsTr("小药品质")
            onActivated: index => book.quality = index === 0 ? "紫" : "蓝"
        }
        QuietTextField {
            id: serverBox
            visible: root.section === 7
            width: Math.min(148, filters.width)
            height: filters.controlHeight
            maximumLength: 32
            text: book.server
            placeholderText: qsTr("输入区服，回车查询")
            Accessible.name: qsTr("鲜花区服，回车查询")
            onAccepted: root.selectServer()
        }
        QuietCombo {
            visible: root.section === 7
            width: 136
            height: filters.controlHeight
            model: book.homeMaps
            currentIndex: model.indexOf(book.homeMap)
            Accessible.name: qsTr("家园地图")
            onActivated: index => book.homeMap = model[index]
        }
        QuietCombo {
            visible: root.section === 7
            width: 105
            height: filters.controlHeight
            model: book.flowerNames
            currentIndex: model.indexOf(book.flower)
            Accessible.name: qsTr("花种")
            onActivated: index => book.flower = model[index]
        }
        IconButton {
            width: filters.controlHeight
            height: filters.controlHeight
            visible: root.section !== 1 && root.section !== 7
            iconName: "refresh"
            hint: qsTr("刷新")
            enabled: !!book.url && !book.busy
            onClicked: book.refresh(true)
        }
    }
    ListView {
        id: results
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        clip: true
        reuseItems: true
        model: book.rows
        onModelChanged: positionViewAtBeginning()
        Controls.ScrollBar.vertical: QuietScrollBar {}
        delegate: ColumnLayout {
            id: row
            required property var modelData
            width: ListView.view.width - 12
            spacing: 3
            QuietLabel { Layout.fillWidth: true; Layout.topMargin: 6; text: row.modelData.title; font.weight: Theme.headingWeight }
            QuietLabel { Layout.fillWidth: true; text: (row.modelData.date ? row.modelData.date + "　" : "") + row.modelData.detail; color: Theme.muted }
            RowLayout {
                visible: !!row.modelData.url
                ActionButton {
                    quiet: true; compact: true
                    text: book.source === "adventure" ? qsTr("魔盒攻略") : qsTr("查看原文")
                    enabled: !root.previewMode
                    onClicked: Qt.openUrlExternally(row.modelData.url)
                }
                ActionButton {
                    visible: book.source === "extracts"
                    quiet: true; compact: true
                    text: book.pins.includes(row.modelData.school + "/" + row.modelData.title) ? qsTr("取消关注") : qsTr("关注招式")
                    onClicked: book.togglePin(row.modelData)
                }
            }
            Rectangle { Layout.fillWidth: true; Layout.topMargin: 4; implicitHeight: 1; color: Theme.divider; Accessible.ignored: true }
        }
        QuietLabel {
            anchors.centerIn: parent
            width: parent.width
            horizontalAlignment: Text.AlignHCenter
            visible: !results.count
            color: Theme.muted
            text: {
                if (book.busy) return qsTr("更新中…")
                if (book.errorText) return book.errorText
                if (root.section === 1 && !book.exam) return qsTr("输入题干关键词查询答案")
                return qsTr("暂无匹配记录")
            }
        }
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel {
            Layout.fillWidth: true; color: Theme.muted; font.pixelSize: Theme.captionFontSize
            text: {
                if (results.count && book.errorText) return book.errorText
                if (book.source === "weibo") return qsTr("@剑网3官方微博 · RSSHub 社区源")
                return root.section === 5 ? qsTr("数据来自剑网3魔盒") : qsTr("数据来自 JX3API")
            }
        }
        ActionButton { visible: book.source === "weibo"; text: qsTr("官博提醒"); compact: true; quiet: true; onClicked: root.weiboSettingsRequested() }
        ActionButton { visible: book.source === "weibo"; enabled: !root.previewMode; text: qsTr("官博主页"); compact: true; quiet: true; onClicked: Qt.openUrlExternally(Data.profile) }
    }
    function selectServer() {
        const name = serverBox.text.trim()
        if (!name) return
        if (name === book.server) {
            book.refresh()
            return
        }
        book.flower = qsTr("全部花种")
        book.homeMap = qsTr("全部家园")
        root.pluginApi.saveSetting("flowerServer", name)
    }
    onSectionChanged: { if (searchBox) searchBox.text = section === 1 ? book.exam : "" }
}
