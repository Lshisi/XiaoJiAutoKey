.pragma library

var api = "https://www.jx3api.com"
var feed = "https://rsshub.ktachibana.party/weibo/user/1761587065?format=json"
var profile = "https://weibo.com/1761587065/profile"
var groups = ["楚天社", "云从社", "披风会", "穹野卫"]
var schools = ["少林", "万花", "七秀", "纯阳", "天策", "藏剑", "五毒", "唐门", "明教", "丐帮", "苍云", "长歌", "霸刀", "蓬莱", "凌雪阁", "衍天宗", "药宗", "刀宗", "万灵山庄", "段氏", "无相楼"]
var noticeUrls = { maintenance: api + "/news/announce?limit=15", news: api + "/news/records?limit=12", rework: api + "/skill/rework", weibo: feed }
var defaultExamSubject = "单选题"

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
        const body = item.desc && typeof item.desc.content === "string" ? item.desc.content : ""
        // Covers: news carries a thumbnail; maintenance notices only have in-body pictures.
        const image = weibo ? "" : item.desc && typeof item.desc.thumb === "string" && isHttp(item.desc.thumb) ? httpsUrl(item.desc.thumb) : firstImage(body)
        if (weibo) {
            const published = Date.parse(item.date_published)
            if (!isFinite(published)) continue
            stamp = new Date(published + 8 * 3600000).toISOString().slice(0, 16).replace("T", " ")
        }
        rows.push({ title: item.title.trim().slice(0, 240), detail: String(stamp || ""), url: item.url, image: image,
            summary: plainText(body, 96), images: weibo ? weiboMedia(item.content_html) : [] })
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

var imageTag = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi
var inlineIcon = /h5\.sinaimg\.cn\/upload\/|face\.t\.sinajs\.cn\/|img\.t\.sinajs\.cn\/|timeline_card_small_/i
var videoPoster = /<video\b[^>]*\bposter\s*=\s*["']([^"']+)["']/gi
var videoBlock = /<video\b[^>]*>[\s\S]*?<\/video>/gi
var blockEnd = /<\/(?:p|div|blockquote|li|h[1-6])>|<br\b[^>]*>/gi
var anyTag = /<[^>]+>/g

function isHttp(value) { return /^https?:\/\//.test(value) }
function httpsUrl(value) { return String(value).replace(/^http:\/\//i, "https://") }

// First content picture of an HTML body, used as a card cover. Returns "" when there is none.
function firstImage(html) {
    if (typeof html !== "string") return ""
    imageTag.lastIndex = 0
    let match
    while ((match = imageTag.exec(html))) {
        if (isHttp(match[1]) && !inlineIcon.test(match[1])) { imageTag.lastIndex = 0; return httpsUrl(match[1]) }
    }
    return ""
}

// Weibo images are served in several sizes; the 690px variant is enough for a thumbnail grid.
function sinaThumbnail(url) {
    return httpsUrl(url).replace(/sinaimg\.cn\/(mw2000|large|orj1080)\//i, "sinaimg.cn/mw690/")
}

// Pictures worth showing from a Weibo post: video posters first, then content images, skipping inline icons.
function weiboMedia(html) {
    const result = []
    const seen = new Set()
    if (typeof html === "string") {
        let poster
        videoPoster.lastIndex = 0
        while ((poster = videoPoster.exec(html))) if (isHttp(poster[1]) && !seen.has(poster[1])) { seen.add(poster[1]); result.push(poster[1]) }
        const withoutVideo = html.replace(videoBlock, "")
        let image
        imageTag.lastIndex = 0
        while ((image = imageTag.exec(withoutVideo))) {
            if (isHttp(image[1]) && !inlineIcon.test(image[1]) && !seen.has(image[1])) { seen.add(image[1]); result.push(image[1]) }
        }
    }
    return result.slice(0, 9).map(sinaThumbnail)
}

// Plain text of an HTML body, one paragraph per line, with blank lines collapsed.
function plainText(html, maximum) {
    if (typeof html !== "string") return ""
    const text = html.replace(videoBlock, "").replace(blockEnd, "\n").replace(anyTag, "")
        .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    const lines = text.split(/\r?\n/).map(line => line.replace(/[\t\f ]+/g, " ").trim()).filter((line, index, all) => line || (index && all[index - 1]))
    const joined = lines.filter(Boolean).join(" ").replace(/\s+/g, " ").trim()
    // Qt 6.8's V4 JS engine does not implement String.prototype.trimEnd; trim trailing space with a regex.
    return maximum && joined.length > maximum ? joined.slice(0, maximum).replace(/\s+$/, "") + "…" : joined
}

// Resolve JX3BOX's in-game adventure artwork URL from the API's szOpenRewardPath / szRewardType fields.
function adventureImage(entry) {
    if (!entry || typeof entry.szOpenRewardPath !== "string" || !entry.szOpenRewardPath) return ""
    var path = entry.szOpenRewardPath.toLowerCase().replace(/\\/g, "/").replace(/^ui\/image\/adventure\//, "")
    if (!entry.szRewardType) {
        path = path.replace(/\.tga$/, ".png")
    } else {
        var dir = path.replace(/\/[^/]+\.tga$/, "").replace(/\/+$/, "")
        if (entry.szRewardType === "camp") path = dir + "/camp_1_open.png"
        else if (entry.szRewardType === "school") path = dir + "/school_2_open.png"
        else path = path.replace(/\.tga$/, ".png")
    }
    return encodeURI("https://img.jx3box.com/adventure/adventure/std/" + path)
}
