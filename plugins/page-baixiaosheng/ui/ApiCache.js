.pragma library
.import "CalendarData.js" as Dates

var minute = 60000
var policies = {
    calendar: {gameDay: true, count: 1}, daily: {gameDay: true, count: 16},
    map: {minutes: 5, count: 4}, servers: {minutes: 1, count: 1}, flowers: {minutes: 5, count: 4},
    maintenance: {minutes: 15, count: 1}, news: {minutes: 15, count: 1}, rework: {minutes: 15, count: 1},
    weibo: {minutes: 30, count: 1}, adventure: {minutes: 1440, count: 8},
    food: {minutes: 1440, count: 1}, exam: {minutes: 1440, count: 16}
}
var examEntries = []

function fresh(entry, now) {
    return entry && typeof entry.body === "string" && entry.at <= now && now < entry.until
}

function get(api, kind, url, now) {
    let entries = examEntries
    if (kind !== "exam") {
        const saved = api.readData("cache-" + kind)
        if (!saved.ok || !saved.exists) return null
        entries = Array.from(saved.data.entries || [])
    }
    return entries.find(entry => fresh(entry, now) && entry.url === url)
}

function put(api, kind, url, at, body, detail) {
    const policy = policies[kind]
    let until
    if (policy.gameDay) {
        const anchor = kind === "calendar" ? detail.today.date : Dates.addDays(detail.date, -Number(url.slice(url.lastIndexOf("=") + 1)))
        if (anchor !== Dates.gameDay(at)) return 0
        until = Date.parse(Dates.addDays(anchor, 1) + "T07:00:00+08:00")
    } else until = at + policy.minutes * minute
    const entry = {url: url, at: at, until: until, body: body}
    const name = "cache-" + kind
    const saved = kind === "exam" ? null : api.readData(name)
    if (saved && !saved.ok) return until
    const previous = saved ? Array.from(saved.data.entries || []) : examEntries
    const entries = [entry].concat(previous.filter(item => fresh(item, at) && item.url !== url)).slice(0, policy.count)
    if (kind === "exam") examEntries = entries
    else api.writeData(name, {entries: entries}, saved.revision)
    return until
}
