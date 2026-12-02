import QtQuick
import "AlmanacData.js" as Data

QtObject {
    id: root
    required property QtObject pluginApi
    required property string kind
    required property string title
    required property bool running
    readonly property bool subscribed: running && !!pluginApi.settings[kind]
    readonly property double since: Number(pluginApi.settings[kind + "Since"] || 0)
    readonly property string dataName: "seen-" + kind
    readonly property CalendarRequest query: CalendarRequest {
        pluginApi: root.pluginApi
        kind: root.kind
        onReceived: payload => root.accept(payload)
    }
    readonly property Timer poll: Timer {
        running: root.subscribed
        interval: root.kind === "weibo" ? 30 * 60000 : 15 * 60000
        repeat: true
        triggeredOnStart: true
        onTriggered: { if (root.subscribed) root.query.load(Data.noticeUrls[root.kind]) }
    }
    onSubscribedChanged: { if (!subscribed) query.cancel() }
    function accept(payload) {
        if (!subscribed || !pluginApi.active) return
        const rows = Data.articles(kind, payload)
        if (!rows || (!rows.length && (Array.isArray(payload) ? payload.length : payload.items && payload.items.length))) return
        const stored = pluginApi.readData(dataName)
        if (!stored.ok) return
        const tracking = stored.exists && stored.data.since === since
        const seen = tracking ? Array.from(stored.data.urls) : []
        const urls = rows.map(row => row.url)
        const fresh = rows.filter(row => !seen.includes(row.url))
        if (tracking && !fresh.length) return
        const saved = pluginApi.writeData(dataName, {since: since, urls: Array.from(new Set(urls.concat(seen))).slice(0, 256)}, stored.revision)
        if (saved.ok && tracking && fresh.length) {
            const text = fresh.length === 1 ? fresh[0].title : qsTr("%1 等 %2 条新消息").arg(fresh[0].title).arg(fresh.length)
            pluginApi.notify(title, text.slice(0, 256), "plugin:" + pluginApi.pluginId + "/main")
        }
    }
}
