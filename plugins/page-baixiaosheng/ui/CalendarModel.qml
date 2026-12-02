import QtQuick
import "CalendarData.js" as Data

QtObject {
    id: root
    required property QtObject pluginApi
    property bool active: true
    property bool previewMode: false
    property var previewPayload: null
    property bool initialized: false
    property bool refreshPending: true
    property bool followToday: true
    property string today: Data.gameDay()
    property string selectedDate: Data.gameDay()
    property string viewMonth: Data.monthStart(selectedDate)
    property string requestedWeek: ""
    property var days: ({})
    property var singleDays: ({})
    property var weeks: ({})
    readonly property bool loading: listQuery.busy || weekQuery.busy
    readonly property string dailyError: listQuery.errorText || (!entry ? weeklyError : "")
    readonly property string weeklyError: requestedWeek === Data.weekStart(selectedDate) ? weekQuery.errorText : ""
    readonly property string minimumDate: Data.addDays(today, -15)
    readonly property string maximumDate: Data.addDays(today, 15)
    readonly property string monthLabel: qsTr("%1年%2月").arg(Number(viewMonth.slice(0, 4))).arg(Number(viewMonth.slice(5, 7)))
    readonly property bool canPreviousMonth: viewMonth > Data.monthStart(minimumDate)
    readonly property bool canNextMonth: viewMonth < Data.monthStart(maximumDate)
    readonly property var monthCells: Data.monthCells(viewMonth, today, selectedDate, minimumDate, maximumDate)
    readonly property string selectedLabel: qsTr("%1月%2日 · 周%3").arg(Number(selectedDate.slice(5, 7))).arg(Number(selectedDate.slice(8))).arg(Data.weekday(selectedDate))
    readonly property var entry: days[selectedDate] || null
    readonly property var weekly: weeks[Data.weekStart(selectedDate)] || null
    readonly property var dailyActivities: entry ? [
        { title: qsTr("大战"), value: entry.war },
        { title: qsTr("战场"), value: entry.battle },
        { title: qsTr("矿车"), value: entry.orecar },
        { title: qsTr("门派活动"), value: entry.school },
        { title: qsTr("驰援"), value: entry.rescue },
        { title: qsTr("秘境"), value: entry.card },
        { title: qsTr("福缘宠物"), value: entry.lucky },
        { title: qsTr("美人图"), value: entry.draw },
        { title: qsTr("世界首领"), value: entry.leader }
    ].filter(row => row.value.length > 0) : []
    readonly property var weeklyActivities: weekly ? [
        { title: qsTr("公共任务"), value: weekly.conn },
        { title: qsTr("团队秘境"), value: weekly.raid }
    ].filter(row => row.value.length > 0) : []

    readonly property CalendarRequest listQuery: CalendarRequest {
        pluginApi: root.pluginApi
        kind: "calendar"
        onReceived: detail => root.acceptList(detail)
    }
    readonly property CalendarRequest weekQuery: CalendarRequest {
        pluginApi: root.pluginApi
        kind: "daily"
        onReceived: detail => root.acceptDay(detail)
    }
    readonly property Timer dayClock: Timer {
        interval: 60000
        repeat: true
        running: root.active && !root.previewMode
        onTriggered: { if (Data.gameDay() !== root.today) root.refresh() }
    }

    function selectDate(date) {
        if (!Data.validDate(date) || date < Data.addDays(today, -15) || date > Data.addDays(today, 15)) return
        followToday = date === today
        selectedDate = date
        viewMonth = Data.monthStart(date)
        requestWeek(date, false)
    }

    function moveMonth(amount) {
        const month = Data.addMonths(viewMonth, amount)
        if (month >= Data.monthStart(minimumDate) && month <= Data.monthStart(maximumDate)) viewMonth = month
    }

    function acceptList(detail) {
        if (!detail.today || !Data.validDate(detail.today.date) || !Array.isArray(detail.total)) return
        const anchor = detail.today.date
        const first = Data.addDays(anchor, -15)
        const last = Data.addDays(anchor, 15)
        const next = {}
        for (const raw of detail.total.slice(0, 64)) {
            const normalized = Data.normalize(raw)
            if (normalized && normalized.date >= first && normalized.date <= last) next[normalized.date] = normalized
        }
        if (!Object.keys(next).length) return
        const date = followToday || selectedDate < first || selectedDate > last ? anchor : selectedDate
        today = anchor
        days = Object.assign(next, singleDays)
        selectedDate = date
        if (viewMonth < Data.monthStart(first) || viewMonth > Data.monthStart(last)) viewMonth = Data.monthStart(date)
    }

    function acceptDay(detail) {
        const normalized = Data.normalize(detail)
        if (!normalized || normalized.date < Data.addDays(today, -15) || normalized.date > Data.addDays(today, 15)) return
        singleDays[normalized.date] = normalized
        days = Object.assign({}, days, singleDays)
        if (detail.weekly && typeof detail.weekly === "object") {
            const nextWeeks = Object.assign({}, weeks)
            nextWeeks[Data.weekStart(normalized.date)] = normalized.weekly
            weeks = nextWeeks
        }
    }

    function requestWeek(date, force) {
        if (previewMode) return
        const offset = Data.offset(today, date)
        if (offset < 0 || offset > 15) return
        const key = Data.weekStart(date)
        if (!force && days[date] && weeks[key]) return
        if (!force && days[date] && weekQuery.busy && requestedWeek === key) return
        requestedWeek = key
        weekQuery.load("https://www.jx3api.com/active/calendar?mode=day&num=" + offset, force)
    }

    function applyPreview() {
        const anchor = Data.gameDay()
        const nextDays = {}
        const nextWeeks = {}
        if (previewPayload) {
            for (let offset = -15; offset <= 15; ++offset) {
                const date = Data.addDays(anchor, offset)
                const detail = Object.assign({}, previewPayload)
                detail.date = date
                const normalized = Data.normalize(detail, date)
                nextDays[date] = normalized
                nextWeeks[Data.weekStart(date)] = normalized.weekly
            }
        }
        today = anchor
        if (followToday) selectedDate = anchor
        days = nextDays
        weeks = nextWeeks
    }

    function refresh(force) {
        if (!initialized || !pluginApi.active) return
        refreshPending = !active
        if (!active) return
        if (previewMode) { applyPreview(); return }
        const anchor = Data.gameDay()
        if (today !== anchor) {
            listQuery.cancel()
            weekQuery.cancel()
            singleDays = ({})
            days = ({})
            weeks = ({})
            today = anchor
            if (followToday || selectedDate < minimumDate || selectedDate > maximumDate) {
                selectedDate = anchor
                viewMonth = Data.monthStart(anchor)
            }
        }
        listQuery.load("https://www.jx3api.com/active/calendar?mode=list&num=15", force)
        requestWeek(selectedDate, force)
    }

    onPreviewModeChanged: {
        if (initialized) { listQuery.cancel(); weekQuery.cancel(); refresh() }
    }
    onPreviewPayloadChanged: if (initialized && previewMode) refresh()
    onActiveChanged: {
        if (!initialized) return
        if (!active && loading) {
            refreshPending = true
            listQuery.cancel()
            weekQuery.cancel()
        } else if (active && (refreshPending || today !== Data.gameDay() || listQuery.errorText || weekQuery.errorText)) {
            Qt.callLater(refresh)
        }
    }
    Component.onCompleted: { initialized = true; refresh() }
}
