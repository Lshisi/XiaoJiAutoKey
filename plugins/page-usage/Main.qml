import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "ui"
import "ui/UsageData.js" as UsageData

Item {
    id: root
    required property QtObject pluginApi
    property var document: ({})
    property string loadError: ""
    property string backgroundError: ""
    readonly property string error: loadError.length ? loadError : backgroundError
    property string pendingRequest: ""
    property bool accumulating: false
    property bool reloadPending: true
    readonly property bool backgroundRunning: pluginApi.runtime.backgroundRunning === true
    readonly property QtObject page: UsageModel {
        dailyMs: UsageData.combinedDays(root.document)
        running: root.backgroundRunning && root.accumulating
    }

    function load() {
        const result = pluginApi.readData("usage")
        if (!result.ok || !result.exists || !UsageData.validDocument(result.data)) {
            loadError = result.error || qsTr("统计文件格式无效，已保留原文件，请备份后检查。")
            return
        }
        document = result.data
        loadError = ""
        if (backgroundRunning && !pendingRequest.length) pendingRequest = pluginApi.request("snapshot")
    }

    function applySnapshot(snapshot) {
        if (UsageData.validDays(snapshot.dailyUsageMs)) {
            const days = Object.assign({}, document.dailyUsageMs || {}, snapshot.dailyUsageMs)
            document = Object.assign({}, document, {dailyUsageMs: days})
        }
        accumulating = snapshot.running === true
        backgroundError = snapshot.error || ""
        if (UsageData.dateKey(page.today) !== UsageData.dateKey(new Date())) page.refreshDate()
    }

    function refreshVisible() {
        if (!visible || !pluginApi.active) return
        if (UsageData.dateKey(page.today) !== UsageData.dateKey(new Date())) page.refreshDate()
        if (!reloadPending) return
        reloadPending = false
        load()
    }
    function scheduleLoad() {
        reloadPending = true
        if (visible) Qt.callLater(refreshVisible)
    }
    Component.onCompleted: scheduleLoad()
    onVisibleChanged: if (visible) Qt.callLater(refreshVisible)
    Connections {
        target: root.pluginApi
        function onDataChanged(name) { if (name === "usage") root.scheduleLoad() }
        function onRuntimeChanged() { root.pendingRequest = ""; root.scheduleLoad() }
        function onEventReceived(topic, payload) {
            if (topic !== "usage.changed") return
            if (!root.visible) { root.reloadPending = true; return }
            if (root.loadError.length) root.load()
            root.applySnapshot(payload)
        }
        function onRequestFinished(requestId, ok, result, error) {
            if (requestId !== root.pendingRequest) return
            root.pendingRequest = ""
            if (!root.visible) { root.reloadPending = true; return }
            if (ok) root.applySnapshot(result)
            else root.backgroundError = error
        }
    }
    Timer {
        interval: 60000
        running: root.visible
        repeat: true
        onTriggered: { root.page.refreshDate(); root.load() }
    }

    ColumnLayout {
        anchors.fill: parent
        QuietCard {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 0
            implicitHeight: body.implicitHeight + topPadding + bottomPadding
            ColumnLayout {
                id: body
                anchors.fill: parent
                spacing: 10
                RowLayout {
                    Layout.fillWidth: true
                    QuietHeading { Layout.fillWidth: true; text: qsTr("使用统计"); pageTitle: true; Layout.alignment: Qt.AlignTop }
                    QuietLabel { visible: root.page.state.running; text: qsTr("正在累计"); color: Theme.accent }
                }
                QuietLabel {
                    Layout.fillWidth: true
                    visible: root.error.length > 0
                    text: root.error
                    color: Theme.danger
                }
                RowLayout {
                    Layout.fillWidth: true
                    Layout.topMargin: 4
                    Layout.bottomMargin: 4
                    spacing: Theme.cardGap
                    uniformCellSizes: true
                    Repeater {
                        model: [
                            { title: qsTr("今日使用"), value: root.page.state.todayDuration },
                            { title: qsTr("累计使用"), value: root.page.state.totalDuration }
                        ]
                        delegate: ColumnLayout {
                            id: summary
                            required property var modelData
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            spacing: 4
                            QuietLabel { Layout.fillWidth: true; text: summary.modelData.title; color: Theme.muted }
                            QuietHeading { Layout.fillWidth: true; text: summary.modelData.value; pageTitle: true }
                        }
                    }
                }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider; Accessible.ignored: true }
                RowLayout {
                    Layout.fillWidth: true
                    QuietHeading { Layout.fillWidth: true; text: qsTr("最近%1天").arg(root.page.state.rangeDays) }
                    QuietLabel {
                        text: root.page.state.periodLabel
                        color: Theme.muted
                        font.pixelSize: Theme.captionFontSize
                    }
                }
                UsageHeatmap {
                    Layout.fillWidth: true
                    days: root.page.state.days
                    months: root.page.state.months
                    weeks: root.page.state.weeks
                    periodLabel: root.page.state.periodLabel
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 4
                    QuietLabel {
                        Layout.fillWidth: true
                        text: root.page.state.hasUsage
                            ? qsTr("使用%1天 · %2").arg(root.page.state.activeDays).arg(root.page.state.periodDuration)
                            : qsTr("最近%1天暂无使用记录。").arg(root.page.state.rangeDays)
                        color: Theme.muted
                        font.pixelSize: Theme.captionFontSize
                    }
                    QuietLabel { text: qsTr("少"); color: Theme.muted; font.pixelSize: Theme.captionFontSize }
                    Repeater {
                        model: Theme.usageHeatmapColors
                        delegate: Rectangle {
                            required property color modelData
                            implicitWidth: 10
                            implicitHeight: 10
                            radius: 2
                            color: modelData
                            Accessible.ignored: true
                        }
                    }
                    QuietLabel { text: qsTr("多"); color: Theme.muted; font.pixelSize: Theme.captionFontSize }
                }
                Rectangle {
                    Layout.fillWidth: true
                    Layout.topMargin: 4
                    Layout.bottomMargin: 4
                    implicitHeight: 1
                    color: Theme.divider
                    Accessible.ignored: true
                }
                UsageMonthlyTrend {
                    Layout.fillWidth: true
                    Layout.minimumHeight: implicitHeight
                    Layout.maximumHeight: implicitHeight
                    months: root.page.state.monthlyUsage
                    ticks: root.page.state.monthlyTicks
                    years: root.page.state.years
                    yearIndex: root.page.state.yearIndex
                    onYearSelected: year => root.page.selectYear(year)
                }
                Item { Layout.fillHeight: true; Layout.minimumHeight: 0 }
            }
        }
    }
}
