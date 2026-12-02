import QtQuick
import "AlmanacData.js" as Data

QtObject {
    id: root
    required property int section
    required property bool active
    required property QtObject pluginApi
    required property bool previewMode
    required property var samples
    property string exam: ""
    property string search: ""
    property string channel: "maintenance"
    property string school: "全门派公告"
    property string zone: "全部大区"
    property string category: "全部奇遇"
    property string kungfu: "冰心诀"
    property string quality: "紫"
    property string server: pluginApi.settings.flowerServer || "梦江南"
    property string homeMap: "全部家园"
    property string flower: "全部花种"
    property var records: []
    property bool ready: false
    property bool refreshPending: true
    property var deferredPayload: null
    property bool refreshPages: false
    property int adventurePage: 1
    property var adventureBatch: []
    readonly property var pins: Array.from(pluginApi.settings.skillPins || [])
    readonly property var foodNames: unique("kungfu")
    readonly property var homeMaps: [qsTr("全部家园")].concat(unique("map"))
    readonly property var flowerNames: [qsTr("全部花种")].concat(unique("flower"))
    readonly property var zones: [qsTr("全部大区")].concat(unique("zone"))
    readonly property bool examSearching: section === 1 && exam.length > 0
    readonly property string source: {
        switch (section) {
        case 1: return "exam"
        case 2: return channel
        case 3: return school === qsTr("全门派公告") ? "rework" : "extracts"
        case 4: return "servers"
        case 5: return "adventure"
        case 6: return "food"
        case 7: return "flowers"
        default: return ""
        }
    }
    readonly property string url: {
        if (Data.noticeUrls[source]) return Data.noticeUrls[source]
        switch (source) {
        case "exam": return Data.api + "/exam/search?limit=20&subject=" + encodeURIComponent(exam || Data.defaultExamSubject)
        case "extracts": return Data.noticeUrls.maintenance
        case "servers": return Data.api + "/server/status/check?type=2"
        case "adventure": return "https://node.jx3box.com/serendipities?client=std&per=50"
        case "food": return Data.api + "/food/list"
        case "flowers": return server ? Data.api + "/home/flower?server=" + encodeURIComponent(server) : ""
        default: return ""
        }
    }
    readonly property CalendarRequest query: CalendarRequest {
        pluginApi: root.pluginApi
        kind: root.source === "extracts" ? "maintenance" : root.source
        onReceived: payload => {
            if (root.active) root.accept(payload)
            else root.deferredPayload = payload
        }
    }
    readonly property bool busy: query.busy
    readonly property string errorText: query.errorText
    readonly property var rows: records.filter(row => {
        switch (source) {
        case "extracts": return school === qsTr("我的关注") ? pins.includes(row.school + "/" + row.title) : row.school === school
        case "servers": return (zone === qsTr("全部大区") || row.zone === zone) && row.title.includes(search)
        case "adventure": return (category === qsTr("全部奇遇") || row.detail === category) && row.title.includes(search)
        case "food": return row.kungfu === kungfu && row.color === quality
        case "flowers": return (homeMap === qsTr("全部家园") || row.map === homeMap) && (flower === qsTr("全部花种") || row.flower === flower)
        default: return true
        }
    })

    function unique(key) {
        const values = new Set()
        for (const row of records) if (row[key]) values.add(row[key])
        return Array.from(values)
    }
    function refresh(force) {
        if (!ready || !pluginApi.active) return
        refreshPending = !active
        if (!active) return
        if (!url) { query.cancel(); records = []; return }
        if (query.busy) return
        refreshPages = force === true
        adventurePage = 1
        adventureBatch = []
        if (previewMode) {
            if (samples && samples[source]) accept(samples[source]); else records = []
        } else query.load(source === "adventure" ? url + "&page=1" : url, refreshPages)
    }
    function invalidate() {
        if (!ready) return
        query.cancel()
        query.errorText = ""
        deferredPayload = null
        refreshPending = true
        records = []
        if (active) Qt.callLater(resume)
    }
    function resume() {
        if (!active || !ready || !pluginApi.active) return
        if (refreshPending || (!previewMode && !query.busy && Date.now() >= query.validUntil)) {
            deferredPayload = null
            refresh()
        } else if (deferredPayload !== null) {
            const payload = deferredPayload
            deferredPayload = null
            accept(payload)
        }
    }
    function togglePin(row) {
        const key = row.school + "/" + row.title
        pluginApi.saveSetting("skillPins", pins.includes(key) ? pins.filter(name => name !== key) : pins.concat([key]))
    }
    function accept(payload) {
        if (Data.noticeUrls[source]) {
            const articles = Data.articles(source, payload)
            if (articles === null) return
            records = articles
        } else if (source === "adventure") {
            for (const entry of payload.list) {
                if (!entry || !Number.isInteger(entry.dwID) || !entry.szName) continue
                const kind = entry.bPerfect ? qsTr("绝世奇遇") : entry.nClassify === 1 ? qsTr("宠物奇遇") : qsTr("世界奇遇")
                adventureBatch.push({ title: entry.szName, detail: kind, url: "https://www.jx3box.com/adventure/" + entry.dwID,
                    image: Data.adventureImage(entry) })
            }
            records = adventureBatch.slice()
            if (!previewMode && adventurePage < payload.pages && payload.list.length) {
                adventurePage += 1
                query.load(url + "&page=" + adventurePage, refreshPages)
            }
        } else if (source === "flowers") {
            const output = []
            for (const map of Object.keys(payload)) {
                if (!Array.isArray(payload[map])) continue
                for (const entry of payload[map]) {
                    if (!entry || !entry.name || !Array.isArray(entry.line) || !entry.line.length) continue
                    output.push({ title: entry.name + " · " + map, map: map, flower: entry.name.replace(/^[一二三四五六七八九十]+级/, ""), color: entry.color,
                        price: entry.price, detail: qsTr("%1　收购分线 %2").arg(entry.color).arg(entry.line.join("、")) })
                }
            }
            records = output
        } else if (Array.isArray(payload)) {
            if (source === "extracts") records = Data.skillExtracts(payload)
            if (source === "exam") records = payload.filter(entry => entry && entry.question && entry.answer).map(entry => ({title: entry.question, detail: qsTr("答案　%1").arg(entry.answer)}))
            if (source === "servers") records = payload.filter(entry => entry && entry.server).map(entry => ({title: entry.server, zone: entry.zone, detail: entry.zone + " · " + entry.status, status: entry.status}))
            if (source === "food") {
                records = payload.filter(entry => entry && entry.name).map(entry => ({title: entry.name, detail: entry.school + " · " + entry["class"] + " · " + entry.boost, kungfu: entry.kungfu, color: entry.color, boost: entry.boost, school: entry.school}))
                if (foodNames.length && !foodNames.includes(kungfu)) kungfu = foodNames[0]
            }
        }
    }
    onUrlChanged: invalidate()
    onActiveChanged: if (active && ready) Qt.callLater(resume)
    onSourceChanged: invalidate()
    onSamplesChanged: { if (previewMode) invalidate() }
    onSectionChanged: search = ""
    Component.onCompleted: { ready = true; refresh() }
}
