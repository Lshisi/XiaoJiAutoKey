import QtQuick
import "AlmanacData.js" as Data

QtObject {
    id: root
    required property QtObject pluginApi
    required property bool active
    required property bool previewMode
    required property var previewEntries
    readonly property string group: pluginApi.settings.mapGroup || Data.groups[0]
    property var entries: []
    property double now: Date.now()
    property double fetchedAt: 0
    property bool ready: false
    readonly property bool busy: query.busy
    readonly property string errorText: query.errorText
    readonly property var upcoming: entries.filter(slot => slot.at > now)
    readonly property var chosen: Data.futureSlots(pluginApi.settings, now)
    readonly property CalendarRequest query: CalendarRequest {
        pluginApi: root.pluginApi
        kind: "map"
        onReceived: (detail, fetchedAt) => {
            root.now = Date.now()
            root.fetchedAt = fetchedAt
            root.entries = Data.mapSlots(root.group, detail, fetchedAt)
        }
    }
    readonly property Timer clock: Timer {
        interval: 15000
        running: root.ready && root.active && root.pluginApi.active && !root.previewMode
        repeat: true
        onTriggered: { root.now = Date.now(); if (root.now - root.fetchedAt >= 300000) root.refresh() }
    }
    function refresh(force) {
        if (!ready || !pluginApi.active) return
        if (!active) { fetchedAt = 0; return }
        now = Date.now()
        fetchedAt = now
        if (previewMode) {
            const samples = previewEntries ? previewEntries[group] : null
            entries = (samples || []).map((sample, index) => {
                const at = (Math.floor(now / 60000) + 5 + index * 5) * 60000
                return { at: at, time: new Date(at + 8 * 3600000).toISOString().slice(11, 16), group: group, title: sample[0], place: sample[1] }
            })
            return
        }
        query.load(Data.api + "/active/celebs?name=" + encodeURIComponent(group), force)
    }
    function toggle(slot) {
        if (slot.at <= Date.now()) return
        const saved = Data.futureSlots(pluginApi.settings, Date.now())
        const selected = saved.some(item => Data.sameSlot(item, slot))
        const changes = { mapSlots: selected ? saved.filter(item => !Data.sameSlot(item, slot)) : saved.concat([slot]) }
        if (!selected) changes.regionAlerts = true
        if (pluginApi.saveSettings(changes) && !selected && !pluginApi.runtime.backgroundRunning)
            pluginApi.setBackgroundRunning(true)
    }
    onGroupChanged: { if (ready) query.cancel(); entries = []; refresh() }
    onPreviewEntriesChanged: { if (previewMode) refresh() }
    onActiveChanged: {
        if (!ready) return
        if (!active && query.busy) { query.cancel(); fetchedAt = 0 }
        if (active) {
            now = Date.now()
            if (now - fetchedAt >= 300000) Qt.callLater(refresh)
        }
    }
    Component.onCompleted: { ready = true; refresh() }
}
