.pragma library

var api = "https://www.jx3api.com"
var feed = "https://rsshub.ktachibana.party/weibo/user/1761587065?format=json"
var profile = "https://weibo.com/1761587065/profile"
var groups = ["楚天社", "云从社", "披风会", "穹野卫"]
var schools = ["少林", "万花", "七秀", "纯阳", "天策", "藏剑", "五毒", "唐门", "明教", "丐帮", "苍云", "长歌", "霸刀", "蓬莱", "凌雪阁", "衍天宗", "药宗", "刀宗", "万灵山庄", "段氏", "无相楼"]
var noticeUrls = { maintenance: api + "/news/announce?limit=15", news: api + "/news/records?limit=12", rework: api + "/skill/rework", weibo: feed }

function articles(source, payload) {
    const weibo = source === "weibo"
    const list = weibo ? payload.items : payload
    if (!Array.isArray(list)) return null
    const rows = []
    for (const item of list) {
        if (!item || typeof item.title !== "string" || !item.title.trim() || typeof item.url !== "string") continue
        const valid = weibo ? /^https:\/\/weibo\.com\/1761587065\/[a-zA-Z0-9]+$/.test(item.url)
                            : /^https:\/\/jx3\.xoyo\.com\//.test(item.url)
        if (!valid) continue
        let stamp = source === "rework" ? item.time : item.date
        if (weibo) {
            const published = Date.parse(item.date_published)
            if (!isFinite(published)) continue
            stamp = new Date(published + 8 * 3600000).toISOString().slice(0, 16).replace("T", " ")
        }
        rows.push({ title: item.title.trim().slice(0, 240), detail: String(stamp || ""), url: item.url })
    }
    return rows
}

function skillExtracts(notices) {
    const rows = []
    for (const notice of notices) {
        if (!notice || !/^https:\/\/jx3\.xoyo\.com\//.test(notice.url) || !notice.desc || typeof notice.desc.content !== "string") continue
        const lines = notice.desc.content.replace(/<\/p\s*>|<br\s*\/?\s*>/gi, "\n").replace(/<[^>]+>/g, "")
            .replace(/&nbsp;/gi, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").split(/\r?\n/)
        let martial = false, school = ""
        for (const line of lines) {
            const text = line.trim()
            if (/^◎/.test(text)) { martial = /^◎\s*武学/.test(text); school = ""; continue }
            if (!martial) continue
            const heading = /^\d+[、.]\s*(.+)$/.exec(text)
            if (heading) { school = heading[1].trim(); continue }
            if (schools.indexOf(school) < 0 || !text.startsWith("·")) continue
            const names = text.match(/【[^】]+】/g) || []
            for (const skill of Array.from(new Set(names))) {
                rows.push({ title: skill.slice(1, -1), detail: text.slice(1), school: school, date: notice.date, url: notice.url })
            }
        }
    }
    return rows
}

function mapSlots(group, entries, now) {
    if (!Array.isArray(entries)) return []
    const result = []
    const day = 86400000
    let midnight = Math.floor((now + 8 * 3600000) / day) * day - 8 * 3600000
    let previous = -1
    for (const entry of entries.slice(0, 10)) {
        if (!entry || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(entry.time) || !entry.stage || !entry.site || !entry.map) continue
        const minute = Number(entry.time.slice(0, 2)) * 60 + Number(entry.time.slice(3))
        if (previous < 0) {
            const difference = midnight + minute * 60000 - now
            if (difference > day / 2) midnight -= day
            else if (difference < -day / 2) midnight += day
        }
        if (previous >= 0 && minute < previous) midnight += day
        previous = minute
        const at = midnight + minute * 60000
        result.push({ at: at, time: entry.time, title: String(entry.stage), place: entry.map + "·" + entry.site, group: group })
    }
    return result
}

function futureSlots(settings, now) {
    return Array.from(settings.mapSlots || []).filter(slot => slot && slot.at > now)
}

function sameSlot(first, second) { return first.at === second.at && first.group === second.group && first.title === second.title }
