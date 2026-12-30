pragma ComponentBehavior: Bound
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
    property string categoryId: "all"
    property int publisherIndex: 0
    property int reviewIndex: 0
    readonly property var publisherOptions: [qsTr("全部"), qsTr("官方"), qsTr("社区"), qsTr("未验证")]
    readonly property var reviewOptions: [qsTr("全部"), qsTr("已审核"), qsTr("未审核"), qsTr("随程序提供")]
    readonly property var categoryDefs: [
        { id: "all", label: qsTr("全部") },
        { id: "driver", label: qsTr("驱动") },
        { id: "feature", label: qsTr("扩展功能") },
        { id: "pack", label: qsTr("资源包") }
    ]
    property var detail: null

    readonly property var tabBaseRows: builtinTab ? page.builtinPlugins
        : discoveryTab ? page.discoverPlugins
        : page.installedPlugins
    readonly property bool hasSearchQuery: search.text.trim().length > 0
    readonly property bool hasActiveFilters: categoryId !== "all" || publisherIndex > 0 || reviewIndex > 0 || hasSearchQuery

    function matchesCategory(row, id) {
        if (id === "all") return true
        if (id === "driver") return row.hasDriver === true
        if (id === "pack") return !row.hasDriver && (row.hasTheme === true || row.hasSound === true)
        return !row.hasDriver && !row.hasTheme && !row.hasSound
    }

    function matchesSearchAndFacet(row) {
        const query = search.text.trim().toLowerCase()
        if (query.length && (row.name + " " + row.author + " " + (row.publisher || "") + " " + row.id).toLowerCase().indexOf(query) < 0)
            return false
        if (publisherIndex === 1 && !row.official) return false
        if (publisherIndex === 2 && !(row.publisherVerified && !row.official)) return false
        if (publisherIndex === 3 && !(!row.publisherVerified && !row.bundled)) return false
        if (reviewIndex === 1 && !row.reviewed) return false
        if (reviewIndex === 2 && !(!row.reviewed && !row.bundled)) return false
        if (reviewIndex === 3 && !row.bundled) return false
        return true
    }

    readonly property var preCategoryRows: builtinTab ? tabBaseRows : tabBaseRows.filter(row => matchesSearchAndFacet(row))
    readonly property var visibleCategories: {
        if (builtinTab) return []
        const result = []
        for (const def of categoryDefs) {
            if (def.id === "all" || tabBaseRows.some(row => matchesCategory(row, def.id))) {
                const count = def.id === "all" ? preCategoryRows.length : preCategoryRows.filter(row => matchesCategory(row, def.id)).length
                result.push({ id: def.id, label: def.label, count: count })
            }
        }
        return result
    }
    readonly property string effectiveCategory: {
        if (categoryId === "all") return "all"
        return visibleCategories.some(item => item.id === categoryId) ? categoryId : "all"
    }
    readonly property var rows: {
        if (builtinTab) return page.builtinPlugins
        const cat = effectiveCategory
        return preCategoryRows.filter(row => matchesCategory(row, cat))
    }
    readonly property int builtinCount: installedTab ? rows.filter(row => row.builtin).length : 0

    readonly property var discoveryGroups: {
        if (!discoveryTab || !rows.length) return []
        if (effectiveCategory === "all" && !hasSearchQuery) {
            const groups = []
            for (const def of categoryDefs) {
                if (def.id === "all") continue
                const items = rows.filter(row => matchesCategory(row, def.id))
                if (items.length > 0) groups.push({ id: def.id, title: def.label, items: items })
            }
            return groups
        }
        const currentDef = categoryDefs.find(def => def.id === effectiveCategory)
        return [{
            id: effectiveCategory,
            title: effectiveCategory !== "all" && currentDef ? currentDef.label : qsTr("搜索结果"),
            items: rows
        }]
    }

    property real savedListPosition: 0

    function resetFilters() {
        categoryId = "all"
        publisherIndex = 0
        reviewIndex = 0
        search.clear()
        scheduleScrollReset()
    }

    function resetScroll() {
        // 搜索和筛选变化后回到列表开头，并同步保存的位置。
        savedListPosition = 0
        list.positionViewAtBeginning()
        discoveryFlick.savedPosition = 0
        discoveryFlick.contentY = 0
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

    onTabChanged: {
        if (categoryId !== "all" && !tabBaseRows.some(row => matchesCategory(row, categoryId))) {
            categoryId = "all"
        }
        root.scheduleScrollReset()
    }
    onCategoryIdChanged: root.scheduleScrollReset()
    onPublisherIndexChanged: root.scheduleScrollReset()
    onReviewIndexChanged: root.scheduleScrollReset()

    onRowsChanged: {
        root.syncRows()
        if (root.discoveryTab) {
            const offset = discoveryFlick.savedPosition
            discoveryFlick.restoring = true
            Qt.callLater(() => {
                discoveryFlick.contentY = Math.min(offset, Math.max(0, discoveryFlick.contentHeight - discoveryFlick.height))
                discoveryFlick.restoring = false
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

    component CompactFilterMenu: Button {
        id: filterTrigger
        CrispyControlFeedback { targetControl: filterTrigger; small: true }
        required property string prefix
        required property var options
        required property int currentIndex
        signal picked(int index)

        readonly property bool activeFilter: currentIndex > 0
        readonly property string currentLabel: options && currentIndex >= 0 && currentIndex < options.length ? options[currentIndex] : ""

        implicitHeight: Theme.compactButtonHeight
        implicitWidth: triggerRow.implicitWidth + leftPadding + rightPadding
        leftPadding: 9
        rightPadding: 9
        topPadding: 0
        bottomPadding: 0
        hoverEnabled: true
        focusPolicy: Qt.TabFocus
        Accessible.role: Accessible.ComboBox
        Accessible.name: prefix + " " + currentLabel
        onClicked: {
            if (menuPopup.visible) menuPopup.close()
            else menuPopup.open()
        }

        contentItem: RowLayout {
            id: triggerRow
            spacing: 5
            QuietLabel {
                Layout.alignment: Qt.AlignVCenter
                text: filterTrigger.prefix
                font.pixelSize: Theme.bodyFontSize
                color: Theme.muted
                wrapMode: Text.NoWrap
            }
            QuietLabel {
                Layout.alignment: Qt.AlignVCenter
                text: filterTrigger.currentLabel
                font.pixelSize: Theme.bodyFontSize
                font.weight: Theme.headingWeight
                color: filterTrigger.activeFilter ? Theme.accent : Theme.text
                wrapMode: Text.NoWrap
            }
            QuietIcon {
                Layout.alignment: Qt.AlignVCenter
                Layout.preferredWidth: 11
                Layout.preferredHeight: 11
                name: "chevron-down"
                pixelSize: 11
                color: filterTrigger.hovered || menuPopup.visible ? Theme.bodyText : Theme.muted
                rotation: menuPopup.visible ? 180 : 0
                Behavior on rotation {
                    enabled: Theme.motionEnabled && filterTrigger.visible
                    RotationAnimator { duration: Theme.toggleDuration; easing.type: Easing.OutCubic }
                }
            }
        }

        background: Rectangle {
            radius: Theme.buttonRadius
            color: filterTrigger.down ? Theme.accentSoft
                : filterTrigger.hovered ? Theme.field
                : Theme.surface
            border.width: filterTrigger.visualFocus ? 2 : 1
            border.color: filterTrigger.visualFocus ? Theme.accent
                : (menuPopup.visible || filterTrigger.activeFilter || filterTrigger.hovered) ? Theme.accentBorder
                : Theme.cardBorder
        }

        Popup {
            id: menuPopup
            parent: filterTrigger
            width: Math.max(filterTrigger.width, 114)
            x: filterTrigger.width - width
            y: filterTrigger.height + 5
            padding: 5
            focus: true
            closePolicy: Popup.CloseOnEscape | Popup.CloseOnPressOutsideParent

            enter: Transition {
                enabled: Theme.motionEnabled
                OpacityAnimator { from: 0.0; to: 1.0; duration: Theme.popupEnterDuration; easing.type: Easing.OutCubic }
            }
            exit: Transition {
                enabled: Theme.motionEnabled
                OpacityAnimator { from: 1.0; to: 0.0; duration: Theme.popupExitDuration }
            }

            background: Item {
                Rectangle {
                    x: 1
                    y: 2
                    width: Math.max(0, parent.width - 2)
                    height: parent.height
                    radius: Theme.dialogRadius
                    color: Theme.cardShadowNear
                    Accessible.ignored: true
                }
                Rectangle {
                    anchors.fill: parent
                    radius: Theme.dialogRadius
                    color: Theme.surface
                    border.width: 1
                    border.color: Theme.windowBorder
                    Accessible.ignored: true
                }
            }

            contentItem: ColumnLayout {
                spacing: 2
                Repeater {
                    model: filterTrigger.options
                    delegate: Button {
                        id: optBtn
                        CrispyControlFeedback { targetControl: optBtn; small: true }
                        required property int index
                        required property string modelData
                        readonly property bool selected: filterTrigger.currentIndex === index

                        Layout.fillWidth: true
                        implicitHeight: Math.max(28, optRow.implicitHeight + topPadding + bottomPadding)
                        leftPadding: 9
                        rightPadding: 9
                        topPadding: 5
                        bottomPadding: 5
                        hoverEnabled: true
                        focusPolicy: Qt.TabFocus
                        Accessible.role: Accessible.MenuItem
                        Accessible.name: modelData
                        Accessible.checked: selected
                        onClicked: {
                            filterTrigger.picked(index)
                            menuPopup.close()
                        }

                        contentItem: RowLayout {
                            id: optRow
                            spacing: 6
                            QuietLabel {
                                Layout.fillWidth: true
                                Layout.alignment: Qt.AlignVCenter
                                text: optBtn.modelData
                                font.pixelSize: Theme.bodyFontSize
                                font.weight: optBtn.selected ? Theme.headingWeight : Theme.bodyWeight
                                color: optBtn.selected ? Theme.accent : Theme.bodyText
                                wrapMode: Text.NoWrap
                            }
                            QuietIcon {
                                visible: optBtn.selected
                                Layout.alignment: Qt.AlignVCenter
                                Layout.preferredWidth: 12
                                Layout.preferredHeight: 12
                                name: "check"
                                pixelSize: 12
                                color: Theme.accent
                            }
                        }

                        background: Rectangle {
                            radius: Math.max(5, Theme.buttonRadius - 2)
                            color: optBtn.down ? Theme.accentSoft
                                : optBtn.selected ? Theme.accentSoft
                                : optBtn.hovered ? Theme.accentSubtle
                                : "transparent"
                        }
                    }
                }
            }
        }
    }

    QuietCard {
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
                spacing: 8

                Rectangle {
                    id: tabBar
                    readonly property Item activeSegment: tabRepeater.count > root.tab ? tabRepeater.itemAt(root.tab) : null
                    Layout.preferredWidth: tabRow.implicitWidth + 6
                    Layout.preferredHeight: Theme.buttonHeight
                    Layout.alignment: Qt.AlignVCenter
                    radius: Theme.buttonRadius
                    color: Theme.field
                    border.width: 1
                    border.color: Theme.cardBorder

                    Item {
                        id: activePill
                        x: tabBar.activeSegment ? (tabBar.activeSegment.x + 3) : 3
                        y: 3
                        width: tabBar.activeSegment ? tabBar.activeSegment.width : 0
                        height: Math.max(0, tabBar.height - 6)
                        visible: width > 0
                        Accessible.ignored: true

                        Rectangle {
                            x: 0
                            y: 1
                            width: activePill.width
                            height: activePill.height
                            radius: Math.max(4, Theme.buttonRadius - 2)
                            color: Theme.navActiveShadow
                            Accessible.ignored: true
                        }
                        Rectangle {
                            anchors.fill: parent
                            radius: Math.max(4, Theme.buttonRadius - 2)
                            color: Theme.surface
                            border.width: 1
                            border.color: Theme.cardBorder
                            Accessible.ignored: true
                        }

                        Behavior on x {
                            enabled: Theme.motionEnabled && root.visible && tabBar.width > 0
                            NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                        }
                        Behavior on width {
                            enabled: Theme.motionEnabled && root.visible && tabBar.width > 0
                            NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                        }
                    }

                    Row {
                        id: tabRow
                        x: 3
                        y: 3
                        spacing: 2

                        Repeater {
                            id: tabRepeater
                            model: 3
                            delegate: Button {
                                id: segment
                                CrispyControlFeedback { targetControl: segment; small: true }
                                required property int index
                                readonly property bool selected: root.tab === index

                                height: tabBar.height - 6
                                implicitWidth: segLabel.implicitWidth + 22
                                padding: 0
                                hoverEnabled: true
                                focusPolicy: Qt.TabFocus
                                Accessible.role: Accessible.PageTab
                                Accessible.name: segLabel.text
                                Accessible.selected: selected
                                onClicked: root.tab = index

                                contentItem: QuietLabel {
                                    id: segLabel
                                    text: segment.index === 0 ? qsTr("内置")
                                        : segment.index === 1 ? qsTr("发现")
                                        : qsTr("已安装 · %1").arg(root.page.installedPlugins.length)
                                    font.pixelSize: Theme.bodyFontSize
                                    font.weight: segment.selected ? Theme.headingWeight : Theme.bodyWeight
                                    color: segment.selected ? Theme.accent : (segment.hovered ? Theme.text : Theme.bodyText)
                                    horizontalAlignment: Text.AlignHCenter
                                    verticalAlignment: Text.AlignVCenter
                                    wrapMode: Text.NoWrap
                                }

                                background: Rectangle {
                                    radius: Math.max(4, Theme.buttonRadius - 2)
                                    color: segment.selected
                                        ? "transparent"
                                        : (segment.down ? Theme.accentSoft : segment.hovered ? Theme.accentSubtle : "transparent")
                                    border.width: segment.visualFocus ? 2 : 0
                                    border.color: Theme.accent
                                }
                            }
                        }
                    }
                }

                ActionButton {
                    visible: root.page.state.updates > 0
                    Layout.alignment: Qt.AlignVCenter
                    compact: true
                    quiet: true
                    accented: true
                    text: qsTr("%1 个可更新").arg(root.page.state.updates)
                    hint: qsTr("查看可更新的已安装插件")
                    onClicked: {
                        root.tab = 2
                        root.resetFilters()
                    }
                }

                Item { Layout.fillWidth: true; Layout.minimumWidth: 4 }

                QuietTextField {
                    id: search
                    visible: !root.builtinTab
                    Layout.alignment: Qt.AlignVCenter
                    Layout.preferredWidth: 212
                    Layout.minimumWidth: 100
                    Layout.fillWidth: true
                    Layout.maximumWidth: 244
                    leftPadding: 30
                    rightPadding: text.length ? 30 : 10
                    placeholderText: qsTr("搜索插件、发布者或作者")
                    Accessible.name: qsTr("搜索插件")
                    onTextChanged: root.scheduleScrollReset()

                    QuietIcon {
                        x: 10
                        anchors.verticalCenter: parent.verticalCenter
                        name: "search"
                        color: search.activeFocus ? Theme.accent : Theme.muted
                        pixelSize: 13
                    }

                    IconButton {
                        anchors.right: parent.right
                        anchors.rightMargin: 2
                        anchors.verticalCenter: parent.verticalCenter
                        visible: search.text.length > 0
                        compact: true
                        iconName: "close"
                        hint: qsTr("清空搜索")
                        onClicked: { search.clear(); search.forceActiveFocus() }
                    }
                }

                IconButton {
                    Layout.alignment: Qt.AlignVCenter
                    iconName: "import"
                    hint: qsTr("导入插件包（可多选 ZIP 或拖到主窗口）")
                    enabled: !root.busy
                    onClicked: root.page.dispatch("import")
                }

                IconButton {
                    id: refreshBtn
                    Layout.alignment: Qt.AlignVCenter
                    iconName: "refresh"
                    hint: qsTr("刷新插件列表与更新信息")
                    enabled: !root.busy && !root.refreshing
                    onClicked: root.page.dispatch("refresh")
                    contentItem: Item {
                        QuietIcon {
                            id: refreshIcon
                            anchors.centerIn: parent
                            name: "refresh"
                            pixelSize: refreshBtn.iconPixelSize
                            color: refreshBtn.foregroundColor
                            RotationAnimator on rotation {
                                running: root.visible && root.refreshing && Theme.motionEnabled
                                from: 0
                                to: 360
                                duration: 900
                                loops: Animation.Infinite
                                onStopped: refreshIcon.rotation = 0
                            }
                        }
                    }
                }
            }

            RowLayout {
                Layout.fillWidth: true
                visible: !root.builtinTab
                spacing: 8

                Row {
                    Layout.alignment: Qt.AlignVCenter
                    spacing: 4
                    Repeater {
                        model: root.visibleCategories
                        delegate: Button {
                            id: catBtn
                            CrispyControlFeedback { targetControl: catBtn; small: true }
                            required property var modelData
                            readonly property bool selected: root.effectiveCategory === modelData.id

                            implicitHeight: Theme.compactButtonHeight
                            implicitWidth: catRow.implicitWidth + leftPadding + rightPadding
                            leftPadding: 9
                            rightPadding: 9
                            topPadding: 0
                            bottomPadding: 0
                            hoverEnabled: true
                            focusPolicy: Qt.TabFocus
                            Accessible.role: Accessible.RadioButton
                            Accessible.name: qsTr("%1，%2 项").arg(modelData.label).arg(modelData.count)
                            Accessible.checked: selected
                            onClicked: root.categoryId = modelData.id

                            contentItem: RowLayout {
                                id: catRow
                                spacing: 5
                                QuietLabel {
                                    Layout.alignment: Qt.AlignVCenter
                                    text: catBtn.modelData.label
                                    font.pixelSize: Theme.bodyFontSize
                                    font.weight: catBtn.selected ? Theme.headingWeight : Theme.bodyWeight
                                    color: catBtn.selected ? Theme.accent : (catBtn.hovered ? Theme.text : Theme.bodyText)
                                    wrapMode: Text.NoWrap
                                }
                                QuietLabel {
                                    Layout.alignment: Qt.AlignVCenter
                                    text: String(catBtn.modelData.count)
                                    font.pixelSize: Theme.captionFontSize
                                    color: catBtn.selected ? Theme.accent : Theme.muted
                                    wrapMode: Text.NoWrap
                                }
                            }

                            background: Rectangle {
                                radius: Theme.buttonRadius
                                color: catBtn.selected
                                    ? Theme.accentSoft
                                    : catBtn.down
                                        ? Theme.accentSoft
                                        : catBtn.hovered
                                            ? Theme.rowHover
                                            : "transparent"
                                border.width: catBtn.visualFocus ? 2 : (catBtn.selected ? 1 : 0)
                                border.color: catBtn.visualFocus ? Theme.accent : Theme.accentBorder
                            }
                        }
                    }
                }

                Item { Layout.fillWidth: true }

                CompactFilterMenu {
                    Layout.alignment: Qt.AlignVCenter
                    prefix: qsTr("来源")
                    options: root.publisherOptions
                    currentIndex: root.publisherIndex
                    onPicked: idx => root.publisherIndex = idx
                }

                CompactFilterMenu {
                    Layout.alignment: Qt.AlignVCenter
                    prefix: qsTr("审核")
                    options: root.reviewOptions
                    currentIndex: root.reviewIndex
                    onPicked: idx => root.reviewIndex = idx
                }
            }

            Flickable {
                id: discoveryFlick
                readonly property int columnCount: width >= 530 ? 2 : 1
                visible: root.discoveryTab
                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.minimumHeight: 0
                clip: true
                contentWidth: width
                contentHeight: discoveryColumn.implicitHeight + 6
                boundsBehavior: Flickable.StopAtBounds
                ScrollBar.vertical: QuietScrollBar { policy: ScrollBar.AlwaysOff }
                property real savedPosition: 0
                property bool restoring: false
                onContentYChanged: if (!restoring) savedPosition = contentY

                ColumnLayout {
                    id: discoveryColumn
                    width: discoveryFlick.width
                    spacing: 16

                    Repeater {
                        model: root.discoveryGroups
                        delegate: ColumnLayout {
                            id: groupSection
                            required property var modelData
                            Layout.fillWidth: true
                            spacing: 6

                            RowLayout {
                                Layout.fillWidth: true
                                Layout.leftMargin: 8
                                Layout.rightMargin: 8
                                spacing: 6

                                QuietLabel {
                                    text: groupSection.modelData.title
                                    font.pixelSize: Theme.bodyFontSize + 1
                                    font.weight: Theme.headingWeight
                                    color: Theme.text
                                    wrapMode: Text.NoWrap
                                }
                                QuietLabel {
                                    text: String(groupSection.modelData.items.length)
                                    font.pixelSize: Theme.captionFontSize
                                    color: Theme.muted
                                    wrapMode: Text.NoWrap
                                }
                                Item { Layout.fillWidth: true }
                            }

                            GridLayout {
                                Layout.fillWidth: true
                                columns: discoveryFlick.columnCount
                                columnSpacing: 20
                                rowSpacing: 0

                                Repeater {
                                    model: groupSection.modelData.items
                                    delegate: PluginCard {
                                        id: cardTile
                                        required property int index
                                        required property var modelData
                                        Layout.fillWidth: true
                                        Layout.preferredWidth: 1
                                        page: root.page
                                        record: modelData
                                        showDivider: index + discoveryFlick.columnCount < groupSection.modelData.items.length
                                        onDetails: root.detail = cardTile.record
                                    }
                                }
                            }
                        }
                    }
                }

                ColumnLayout {
                    anchors.centerIn: parent
                    visible: root.discoveryGroups.length === 0 && !root.refreshing && root.page.discoverPlugins.length > 0
                    spacing: 8

                    QuietLabel {
                        Layout.alignment: Qt.AlignHCenter
                        text: qsTr("没有符合条件的插件。")
                        color: Theme.muted
                    }
                    ActionButton {
                        Layout.alignment: Qt.AlignHCenter
                        visible: root.hasActiveFilters
                        compact: true
                        text: qsTr("清空筛选")
                        onClicked: root.resetFilters()
                    }
                }
            }

            ListView {
                id: list
                visible: !root.discoveryTab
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
                    sectionTitle: root.builtinTab
                        ? (index === 0 ? qsTr("随程序提供") : "")
                        : index === 0 && root.builtinCount > 0 ? qsTr("内置插件")
                        : index === root.builtinCount ? qsTr("扩展插件") : ""
                    sectionCount: root.builtinTab
                        ? (index === 0 ? root.rows.length : -1)
                        : index === 0 && root.builtinCount > 0 ? root.builtinCount
                        : index === root.builtinCount ? (root.rows.length - root.builtinCount) : -1
                    sectionTopGap: root.installedTab && index === root.builtinCount && root.builtinCount > 0
                    showDivider: index < list.count - 1 && !(root.installedTab && root.builtinCount > 0 && index === root.builtinCount - 1)
                    busy: root.busy
                    onAction: (operation, pluginId, value) => {
                        if (operation === "details") root.detail = value
                        else root.page.dispatch(operation, pluginId, value)
                    }
                }

                ColumnLayout {
                    anchors.centerIn: parent
                    visible: list.count === 0 && (!root.discoveryTab || (!root.refreshing && root.page.discoverPlugins.length > 0))
                    spacing: 8

                    QuietLabel {
                        Layout.alignment: Qt.AlignHCenter
                        text: qsTr("没有符合条件的插件。")
                        color: Theme.muted
                    }
                    ActionButton {
                        Layout.alignment: Qt.AlignHCenter
                        visible: !root.builtinTab && root.hasActiveFilters
                        compact: true
                        text: qsTr("清空筛选")
                        onClicked: root.resetFilters()
                    }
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
