import QtQuick
import "ui" as AlmanacUi
import "ui/CalendarData.js" as Dates
import "ui/AlmanacData.js" as Data

QtObject {
    id: root
    required property QtObject pluginApi
    property bool started: false
    property bool suspended: false
    readonly property bool running: started && pluginApi.active && !suspended
    readonly property var settings: pluginApi.settings
    readonly property bool dailyEnabled: running && !!settings.daily
    property string deliveredDay: ""
    property double nextDailyCheck: 0
    readonly property AlmanacUi.BulletinWatcher maintenance: AlmanacUi.BulletinWatcher {
        pluginApi: root.pluginApi; kind: "maintenance"; title: qsTr("维护公告"); running: root.running
    }
    readonly property AlmanacUi.BulletinWatcher changes: AlmanacUi.BulletinWatcher {
        pluginApi: root.pluginApi; kind: "rework"; title: qsTr("武学技改"); running: root.running
    }
    readonly property AlmanacUi.BulletinWatcher weibo: AlmanacUi.BulletinWatcher {
        pluginApi: root.pluginApi; kind: "weibo"; title: qsTr("官博新帖"); running: root.running
    }
    readonly property AlmanacUi.CalendarRequest digest: AlmanacUi.CalendarRequest {
        pluginApi: root.pluginApi
        kind: "daily"
        onReceived: detail => root.sendDigest(detail)
    }
    readonly property Timer clock: Timer {
        running: root.running && (!!root.settings.daily || !!root.settings.regionAlerts)
        repeat: true
        triggeredOnStart: true
        interval: 15000
        onTriggered: root.tick()
    }
    readonly property Connections lifecycle: Connections {
        target: root.pluginApi
        function onLifecycleEvent(phase, reason) {
            if (phase === "started") { root.suspended = root.pluginApi.clock().suspended; root.started = true }
            if (phase === "stopping") root.started = false
        }
        function onPowerStateChanged(suspended) { root.suspended = suspended; root.nextDailyCheck = 0 }
    }
    onDailyEnabledChanged: { if (!dailyEnabled) digest.cancel() }
    function scheduled(day) {
        const minute = settings.dailyMinute === undefined ? 480 : settings.dailyMinute
        return Date.parse(day + "T00:00:00+08:00") + (minute + (minute < 420 ? 1440 : 0)) * 60000
    }
    function sendDigest(detail) {
        const day = Dates.gameDay()
        if (!dailyEnabled || Date.now() < scheduled(day)) return
        const info = Dates.normalize(detail, day)
        if (!info) return
        const text = [info.war, info.battle ? qsTr("战场：%1").arg(info.battle) : "", info.rescue ? qsTr("驰援：%1").arg(info.rescue) : ""].filter(Boolean).join("　")
        if (!text) return
        const saved = pluginApi.readData("daily")
        if (!saved.ok) return
        if (saved.data.day === day) { deliveredDay = day; return }
        if (pluginApi.writeData("daily", {day: day}, saved.revision).ok) {
            deliveredDay = day
            pluginApi.notify(qsTr("今日活动 · %1").arg(day.slice(5)), text.slice(0, 256))
        }
    }
    function tick() {
        if (!running) return
        const now = Date.now()
        if (settings.regionAlerts) checkSlots(now)
        const day = Dates.gameDay()
        if (dailyEnabled && day !== deliveredDay && !digest.busy && now >= scheduled(day) && now >= nextDailyCheck) {
            nextDailyCheck = now + 5 * 60000
            digest.load(Data.api + "/active/calendar?mode=day&num=0")
        }
    }
    function checkSlots(now) {
        const slots = Array.from(settings.mapSlots || [])
        const cutoff = now + (settings.leadMinutes || 3) * 60000
        const upcoming = slots.filter(slot => slot.at > now)
        const due = upcoming.filter(slot => !slot.notified && slot.at <= cutoff).sort((first, second) => first.at - second.at)
        if (!due.length && upcoming.length === slots.length) return
        const remaining = upcoming.map(slot => slot.at <= cutoff && !slot.notified ? Object.assign({}, slot, {notified: true}) : slot)
        if (!pluginApi.saveSetting("mapSlots", remaining) || !due.length) return
        const text = due.map(slot => qsTr("%1 %2 · %3　%4").arg(slot.time).arg(slot.group).arg(slot.place).arg(slot.title)).join("\n")
        pluginApi.notify(qsTr("地图活动即将开始"), text.slice(0, 256))
    }
}
