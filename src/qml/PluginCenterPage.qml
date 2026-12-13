import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    readonly property QtObject page: pluginCenterModel
    readonly property bool busy: page.state.busy
    readonly property bool refreshing: page.state.catalogRefreshing
    property int tab: 0
    readonly property bool installedTab: tab === 0
    readonly property bool builtinTab: tab === 1
    readonly property bool discoveryTab: tab === 2
    property var detail: null
    readonly property var rows: {
        if (builtinTab) return page.state.builtin
        const input = discoveryTab ? page.state.discover : page.state.installed
        const query = search.text.trim().toLowerCase()
        return input.filter(row => (!query.length || (row.name + " " + row.author + " " + (row.publisher || "") + " " + row.id).toLowerCase().indexOf(query) >= 0)
            && (kind.currentIndex === 0 || (kind.currentIndex === 1 ? row.hasDriver : kind.currentIndex === 2 ? row.hasPage : kind.currentIndex === 3 ? row.hasBackground
                : kind.currentIndex === 4 ? row.hasWindow : kind.currentIndex === 5 ? row.hasTheme : row.hasSound))
            && (publisher.currentIndex === 0 || (publisher.currentIndex === 1 ? row.official : publisher.currentIndex === 2 ? row.publisherVerified && !row.official : !row.publisherVerified && !row.bundled))
            && (review.currentIndex === 0 || (review.currentIndex === 1 ? row.reviewed : review.currentIndex === 2 ? !row.reviewed && !row.bundled : row.bundled)))
    }
    readonly property int builtinCount: installedTab ? rows.filter(row => row.builtin).length : 0
    property real savedListPosition: 0
    function resetScroll() {
        // 搜索和筛选变化后回到列表开头，并同步保存的位置。
        savedListPosition = 0
        list.positionViewAtBeginning()
    }
    // 切换标签或筛选条件时先清除旧位置，等列表更新后再回到开头。
    function scheduleScrollReset() {
        savedListPosition = 0
        Qt.callLater(root.resetScroll)
    }
    onTabChanged: root.scheduleScrollReset()
    onRowsChanged: {
        const position = root.savedListPosition
        list.restorePending = true
        Qt.callLater(() => {
            list.contentY = Math.min(position, Math.max(0, list.contentHeight - list.height))
            list.restorePending = false
        })
    }
    Component.onCompleted: root.page.dispatch("refresh")
    QuietCard {
        anchors.fill: parent
        anchors.leftMargin: Theme.pageMargin
        anchors.rightMargin: Theme.pageMargin
        anchors.topMargin: Theme.cardGap
        anchors.bottomMargin: Theme.cardGap
        ColumnLayout {
            anchors.fill: parent
            spacing: 10
            RowLayout {
                Layout.fillWidth: true
                spacing: 6
                QuietHeading { text: qsTr("插件中心"); pageTitle: true; Layout.rightMargin: 10; Layout.alignment: Qt.AlignTop }
                Repeater {
                    model: [qsTr("已安装"), qsTr("内置"), qsTr("发现")]
                    delegate: ActionButton {
                        required property string modelData
                        required property int index
                        text: modelData
                        quiet: true
                        accented: root.tab === index
                        onClicked: root.tab = index
                    }
                }
                Item { Layout.fillWidth: true }
                QuietLabel { visible: root.page.state.updates > 0; text: qsTr("%1 个更新").arg(root.page.state.updates); color: Theme.accent }
                ActionButton {
                    text: qsTr("导入")
                    leadingIcon: "import"
                    hint: qsTr("可多选 ZIP 插件包，也可直接拖到主窗口任意页面")
                    enabled: !root.busy
                    onClicked: root.page.dispatch("import")
                }
                IconButton { iconName: "refresh"; hint: qsTr("刷新插件列表与更新信息"); enabled: !root.busy && !root.refreshing; onClicked: root.page.dispatch("refresh") }
            }
            RowLayout {
                Layout.fillWidth: true
                visible: !root.builtinTab
                spacing: 8
                QuietTextField { id: search; onTextChanged: root.scheduleScrollReset(); Layout.fillWidth: true; Layout.minimumWidth: 80; placeholderText: qsTr("搜索名称、发布者或作者"); Accessible.name: qsTr("搜索插件") }
                QuietCombo { id: publisher; onCurrentIndexChanged: root.scheduleScrollReset(); Layout.preferredWidth: 100; model: [qsTr("全部发布者"), qsTr("官方"), qsTr("社区"), qsTr("未验证")]; Accessible.name: qsTr("插件发布者") }
                QuietCombo { id: kind; onCurrentIndexChanged: root.scheduleScrollReset(); Layout.preferredWidth: 88; model: [qsTr("全部类型"), qsTr("驱动"), qsTr("页面"), qsTr("后台"), qsTr("窗口"), qsTr("主题包"), qsTr("提示音包")]; Accessible.name: qsTr("插件类型") }
                QuietCombo { id: review; onCurrentIndexChanged: root.scheduleScrollReset(); Layout.preferredWidth: 100; model: [qsTr("全部审核"), qsTr("已审核"), qsTr("未审核"), qsTr("随程序提供")]; Accessible.name: qsTr("审核状态") }
            }
            ListView {
                id: list
                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.minimumHeight: 0
                boundsBehavior: Flickable.StopAtBounds
                clip: true
                model: root.rows
                property bool restorePending: false
                onContentYChanged: if (!restorePending) root.savedListPosition = contentY
                ScrollBar.vertical: QuietScrollBar { policy: ScrollBar.AlwaysOff }
                delegate: PluginRow {
                    required property int index
                    required property var modelData
                    width: list.width
                    record: modelData
                    discovery: root.discoveryTab
                    sectionTitle: !root.installedTab ? ""
                        : index === 0 && root.builtinCount > 0 ? qsTr("内置插件 · %1").arg(root.builtinCount)
                        : index === root.builtinCount ? qsTr("扩展插件 · %1").arg(root.rows.length - root.builtinCount) : ""
                    busy: root.busy
                    onAction: (operation, pluginId, value) => {
                        if (operation === "details") root.detail = value
                        else root.page.dispatch(operation, pluginId, value)
                    }
                }
                QuietLabel {
                    anchors.centerIn: parent
                    width: parent.width
                    horizontalAlignment: Text.AlignHCenter
                    visible: list.count === 0 && (!root.discoveryTab || (!root.refreshing && root.page.state.discover.length > 0))
                    text: qsTr("没有符合条件的插件。")
                    color: Theme.muted
                }
            }
        }
    }
    Loader {
        active: root.detail !== null
        sourceComponent: PluginDetails {
            parent: Overlay.overlay
            record: {
                if (!root.detail) return ({})
                const installed = root.page.state.installed.find(row => row.id === root.detail.id)
                const builtin = root.page.state.builtin.find(row => row.id === root.detail.id)
                const discovered = root.page.state.discover.find(row => row.id === root.detail.id)
                return installed || builtin || discovered || root.detail
            }
            page: root.page
            Component.onCompleted: open()
            onDismissed: root.detail = null
        }
    }
}
