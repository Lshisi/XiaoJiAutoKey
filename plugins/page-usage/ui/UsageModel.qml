import QtQuick
import "UsageData.js" as UsageData

QtObject {
    id: model
    property var dailyMs: ({})
    property bool running: false
    property date today: new Date()
    property int year: today.getFullYear()
    readonly property var state: buildState(dailyMs, running, today, year)

    function refreshDate() {
        const now = new Date()
        if (year === today.getFullYear()) year = now.getFullYear()
        today = now
    }

    function selectYear(value) {
        if (state.years.indexOf(String(value)) >= 0) year = value
    }

    function durationText(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000)
        if (seconds >= 3600) return qsTr("%1小时%2分钟").arg(Math.floor(seconds / 3600)).arg(Math.floor(seconds / 60) % 60)
        if (seconds >= 60) return qsTr("%1分钟").arg(Math.floor(seconds / 60))
        if (milliseconds > 0) return qsTr("%1秒").arg(Math.max(1, seconds))
        return qsTr("0分钟")
    }

    function shifted(date, days) {
        const result = new Date(date.getTime())
        result.setDate(result.getDate() + days)
        return result
    }

    function level(milliseconds) {
        return milliseconds <= 0 ? 0 : milliseconds < 15 * 60000 ? 1
            : milliseconds < 60 * 60000 ? 2 : milliseconds < 180 * 60000 ? 3 : 4
    }

    function axisText(milliseconds) {
        return milliseconds % 3600000 === 0 ? qsTr("%1小时").arg(milliseconds / 3600000)
            : qsTr("%1分").arg(milliseconds / 60000)
    }

    function buildState(daily, active, now, selectedYear) {
        const todayKey = UsageData.dateKey(now)
        const currentYear = now.getFullYear()
        const firstDay = shifted(UsageData.dateFromKey(todayKey), -269)
        const firstKey = UsageData.dateKey(firstDay)
        let totalMs = 0
        let periodMs = 0
        let firstYear = currentYear
        let activeDays = 0
        const monthlyMs = Array(12).fill(0)
        Object.keys(daily).forEach(key => {
            const date = UsageData.dateFromKey(key)
            const milliseconds = daily[key]
            if (!(milliseconds > 0)) return
            totalMs += milliseconds
            firstYear = Math.min(firstYear, date.getFullYear())
            if (date.getFullYear() === selectedYear) monthlyMs[date.getMonth()] += milliseconds
            if (key >= firstKey && key <= todayKey) { periodMs += milliseconds; ++activeDays }
        })
        const years = []
        for (let value = currentYear; value >= firstYear; --value) years.push(String(value))
        const gridStart = shifted(firstDay, -((firstDay.getDay() + 6) % 7))
        const utcDay = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
        const weeks = Math.floor(Math.round((utcDay(now) - utcDay(gridStart)) / 86400000) / 7) + 1
        const days = []
        for (let index = 0; index < weeks * 7; ++index) {
            const date = shifted(gridStart, index)
            const key = UsageData.dateKey(date)
            const milliseconds = daily[key] || 0
            days.push({date: key, inRange: key >= firstKey && key <= todayKey, today: key === todayKey,
                level: level(milliseconds), tooltip: qsTr("%1\n%2")
                    .arg(Qt.formatDate(date, qsTr("yyyy年M月d日"))).arg(durationText(milliseconds))})
        }
        const months = []
        let previousMonth = -1
        for (let column = 0; column < weeks; ++column) {
            const date = shifted(gridStart, column * 7 + 6)
            const month = UsageData.dateKey(date) > todayKey ? now.getMonth() : date.getMonth()
            if (month === previousMonth) continue
            months.push({label: qsTr("%1月").arg(month + 1), column: column})
            previousMonth = month
        }
        const maximum = Math.max(60000, ...monthlyMs)
        const unit = maximum >= 36000000 ? 36000000 : maximum >= 3600000 ? 3600000 : maximum >= 600000 ? 600000 : 60000
        const axisMaximum = Math.ceil(maximum / (2 * unit)) * (2 * unit)
        const ticks = [{ratio: 1, label: axisText(axisMaximum)}, {ratio: 0.5, label: axisText(axisMaximum / 2)}, {ratio: 0, label: "0"}]
        const monthlyUsage = monthlyMs.map((milliseconds, index) => {
            const future = selectedYear > currentYear || selectedYear === currentYear && index > now.getMonth()
            const current = selectedYear === currentYear && index === now.getMonth()
            return {label: qsTr("%1月").arg(index + 1), ratio: milliseconds / axisMaximum,
                duration: future ? qsTr("—") : milliseconds >= 3600000
                    ? qsTr("%1小时%2分").arg(Math.floor(milliseconds / 3600000)).arg(Math.floor(milliseconds / 60000) % 60)
                    : durationText(milliseconds), current: current, future: future,
                tooltip: future ? qsTr("%1年%2月\n尚未到来").arg(selectedYear).arg(index + 1)
                    : qsTr("%1年%2月\n%3").arg(selectedYear).arg(index + 1).arg(durationText(milliseconds))}
        })
        return {todayDuration: durationText(daily[todayKey] || 0), totalDuration: durationText(totalMs),
            periodDuration: durationText(periodMs), activeDays: activeDays, hasUsage: periodMs > 0,
            running: active, year: selectedYear, currentYear: currentYear, rangeDays: 270,
            periodLabel: qsTr("%1 — %2").arg(Qt.formatDate(firstDay, "yyyy.MM.dd")).arg(Qt.formatDate(now, "yyyy.MM.dd")),
            years: years, yearIndex: currentYear - selectedYear, weeks: weeks, days: days, months: months,
            monthlyUsage: monthlyUsage, monthlyTicks: ticks}
    }
}
