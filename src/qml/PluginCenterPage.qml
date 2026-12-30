import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    readonly property QtObject page: pluginCenterModel
    readonly property bool busy: page.state.busy
    readonly property bool refreshing: page.state.catalogRefreshing
    property int tab: 2
    readonly property bool installedTab: tab === 2
    readonly property bool builtinTab: tab === 0
    readonly property bool discoveryTab: tab === 1
    property var detail: null
    readonly property var rows: {
        if (builtinTab) return page.builtinPlugins
        const input = discoveryTab ? page.discoverPlugins : page.installedPlugins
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
        grid.savedPosition = 0
        grid.positionViewAtBeginning()
    }
    // 切换标签或筛选条件时先清除旧位置，等列表更新后再回到开头。
    function scheduleScrollReset() {
        savedListPosition = 0
        Qt.callLater(root.resetScroll)
    }
    // 只在插件 ID 增删或排序变化时调整委托，安装状态变化不打断其他按钮的按压。
    ListModel { id: rowsModel }
    readonly property var rowsById: {
        const result = Object.create(null)
        for (const row of root.rows) result[row.id] = row
        return result
    }
    function syncRows() {
        for (let index = 0; index < root.rows.length; ++index) {
            const row = root.rows[index]
            let found = index
            while (found < rowsModel.count && rowsModel.get(found).pluginId !== row.id) ++found
            if (found === rowsModel.count) rowsModel.insert(index, { pluginId: row.id })
            else if (found !== index) rowsModel.move(found, index, 1)
        }
        if (rowsModel.count > root.rows.length) rowsModel.remove(root.rows.length, rowsModel.count - root.rows.length)
    }
    onTabChanged: root.scheduleScrollReset()
    onRowsChanged: {
        root.syncRows()
        if (root.discoveryTab) {
            const offset = grid.savedPosition
            grid.restoring = true
            Qt.callLater(() => {
                grid.contentY = Math.min(offset, Math.max(0, grid.contentHeight - grid.height))
                grid.restoring = false
            })
            return
        }
        const position = root.savedListPosition
        list.restorePending = true
        Qt.callLater(() => {
            list.contentY = Math.min(position, Math.max(0, list.contentHeight - list.height))
            list.restorePending = false
        })
    }
    property bool pendingCatalogRefresh: true
    function refreshCatalogIfVisible() {
        if (!root.visible || !root.pendingCatalogRefresh) return
        root.pendingCatalogRefresh = false
        Qt.callLater(() => {
            if (root && root.page) root.page.dispatch("refresh")
        })
    }
    onVisibleChanged: {
        if (root.visible) root.refreshCatalogIfVisible()
    }
    Component.onCompleted: {
        root.syncRows()
        root.refreshCatalogIfVisible()
    }
    QuietCard {
        watermark: true
        anchors.fill: parent
        anchors.leftMargin: Theme.canvasLeftInset
        anchors.rightMargin: Theme.pageMargin
        anchors.topMargin: Theme.canvasTopInset
        anchors.bottomMargin: Theme.canvasBottomInset
        ColumnLayout {
            anchors.fill: parent
            spacing: 10
            RowLayout {
                Layout.fillWidth: true
                spacing: 6
                Rectangle {
                    implicitWidth: tabs.implicitWidth + 6
                    implicitHeight: tabs.implicitHeight + 6
                    radius: Theme.buttonRadius
                    color: Theme.subSurface
                    Row {
                        id: tabs
                        anchors.centerIn: parent
                        spacing: 2
                        Repeater {
                            model: 3
                            delegate: ActionButton {
                                id: segment
                                required property int index
                                readonly property bool selected: root.tab === index
                                text: index === 0 ? qsTr("内置") : index === 1 ? qsTr("发现")
                                    : qsTr("已安装 · %1").arg(root.page.installedPlugins.length)
                                compact: true
                                leftPadding: 11
                                rightPadding: 11
                                font.weight: selected ? Theme.headingWeight : Theme.bodyWeight
                                Accessible.role: Accessible.PageTab
                                Accessible.selected: selected
                                background: Rectangle {
                                    radius: Math.max(4, Theme.buttonRadius - 2)
                                    color: segment.selected ? Theme.surface : (segment.down ? Theme.accentSoft : segment.hovered ? Theme.hover : "transparent")
                                    border.width: segment.visualFocus ? 2 : (segment.selected ? 1 : 0)
                                    border.color: segment.visualFocus ? Theme.accent : Theme.cardBorder
                                }
                                onClicked: root.tab = index
                            }
                        }
                    }
                }
                Item { Layout.fillWidth: true; Layout.minimumWidth: 0 }
                IconButton { iconName: "import"; hint: qsTr("导入插件包（可多选 ZIP 或拖到主窗口）"); enabled: !root.busy; onClicked: root.page.dispatch("import") }
                IconButton { iconName: "refresh"; hint: qsTr("刷新插件列表与更新信息"); enabled: !root.busy && !root.refreshing; onClicked: root.page.dispatch("refresh") }
                QuietTextField {
                    id: search
                    visible: !root.builtinTab
                    Layout.preferredWidth: 238
                    Layout.minimumWidth: 96
                    Layout.fillWidth: true
                    Layout.maximumWidth: 260
                    leftPadding: 31
                    rightPadding: text.length ? 32 : 10
                    placeholderText: qsTr("搜索插件、发布者或作者")
                    Accessible.name: qsTr("搜索插件")
                    onTextChanged: root.scheduleScrollReset()
                    QuietIcon { x: 10; anchors.verticalCenter: parent.verticalCenter; name: "search"; color: Theme.muted; pixelSize: 14 }
                    IconButton {
                        anchors.right: parent.right
                        anchors.verticalCenter: parent.verticalCenter
                        visible: search.text.length > 0
                        iconName: "close"
                        hint: qsTr("清空搜索")
                        onClicked: { search.clear(); search.forceActiveFocus() }
                    }
                }
            }
            RowLayout {
                Layout.fillWidth: true
                visible: !root.builtinTab
                spacing: 8
                QuietHeading { text: root.discoveryTab ? qsTr("发现") : qsTr("已安装") }
                QuietLabel { text: root.rows.length; color: Theme.muted }
                QuietLabel { visible: root.page.state.updates > 0; text: qsTr("%1 个更新").arg(root.page.state.updates); color: Theme.accent }
                Item { Layout.fillWidth: true }
                QuietCombo { id: publisher; onCurrentIndexChanged: root.scheduleScrollReset(); Layout.preferredWidth: 100; model: [qsTr("全部发布者"), qsTr("官方"), qsTr("社区"), qsTr("未验证")]; Accessible.name: qsTr("插件发布者") }
                QuietCombo { id: kind; onCurrentIndexChanged: root.scheduleScrollReset(); Layout.preferredWidth: 88; model: [qsTr("全部类型"), qsTr("驱动"), qsTr("页面"), qsTr("后台"), qsTr("窗口"), qsTr("主题包"), qsTr("提示音包")]; Accessible.name: qsTr("插件类型") }
                QuietCombo { id: review; onCurrentIndexChanged: root.scheduleScrollReset(); Layout.preferredWidth: 100; model: [qsTr("全部审核"), qsTr("已审核"), qsTr("未审核"), qsTr("随程序提供")]; Accessible.name: qsTr("审核状态") }
            }
            GridView {
                id: grid
                visible: root.discoveryTab
                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.minimumHeight: 0
                Layout.rightMargin: -10
                clip: true
                boundsBehavior: Flickable.StopAtBounds
                cellWidth: width / Math.max(1, Math.floor(width / 294))
                cellHeight: Math.max(150, 6 * Theme.bodyFontSize + 78)
                model: root.discoveryTab ? rowsModel : null
                property real savedPosition: 0
                property bool restoring: false
                onContentYChanged: if (!restoring) savedPosition = contentY
                delegate: Item {
                    id: tile
                    required property string pluginId
                    width: grid.cellWidth
                    height: grid.cellHeight
                    PluginCard {
                        anchors.fill: parent
                        anchors.rightMargin: 10
                        anchors.bottomMargin: 10
                        page: root.page
                        record: root.rowsById[tile.pluginId] || ({})
                        onDetails: root.detail = record
                    }
                }
                QuietLabel {
                    anchors.centerIn: parent
                    visible: !grid.count && !root.refreshing && root.page.discoverPlugins.length > 0
                    text: qsTr("没有符合条件的插件。")
                    color: Theme.muted
                }
            }
            ListView {
                visible: !root.discoveryTab
                id: list
                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.minimumHeight: 0
                boundsBehavior: Flickable.StopAtBounds
                clip: true
                model: root.discoveryTab ? null : rowsModel
                property bool restorePending: false
                onContentYChanged: if (!restorePending) root.savedListPosition = contentY
                ScrollBar.vertical: QuietScrollBar { policy: ScrollBar.AlwaysOff }
                delegate: PluginRow {
                    required property int index
                    required property string pluginId
                    width: list.width
                    record: root.rowsById[pluginId] || ({})
                    page: root.page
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
                    visible: list.count === 0 && (!root.discoveryTab || (!root.refreshing && root.page.discoverPlugins.length > 0))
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
                const installed = root.page.installedPlugins.find(row => row.id === root.detail.id)
                const builtin = root.page.builtinPlugins.find(row => row.id === root.detail.id)
                const discovered = root.page.discoverPlugins.find(row => row.id === root.detail.id)
                return installed || discovered || builtin || root.detail
            }
            page: root.page
            Component.onCompleted: open()
            onDismissed: root.detail = null
        }
    }
}
