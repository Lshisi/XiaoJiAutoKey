.pragma library

var siteOrigin = "https://helloxiaoji.com"
var apiBase = siteOrigin + "/api/v1"
var plazaPageUrl = siteOrigin + "/pets"
var licenses = ["CC-BY-NC", "CC-BY", "CC0"]
var shortCodePattern = /^XJP-[A-Z0-9]{6,10}$/

function isShortCode(text) {
    if (typeof text !== "string") return false
    return shortCodePattern.test(text.trim().toUpperCase())
}

function normalizeShortCode(text) {
    return typeof text === "string" ? text.trim().toUpperCase() : ""
}

function encodeOfflineBundle(bundle) {
    return "XJPB-" + encodeURIComponent(JSON.stringify(bundle))
}

function decodeShareInput(text) {
    const source = typeof text === "string" ? text.trim() : ""
    if (!source) throw Error("请先粘贴领养码或离线角色包")
    if (isShortCode(source)) {
        return { kind: "shortCode", code: normalizeShortCode(source) }
    }
    if (source.length > 6000000) throw Error("角色包过大")
    let jsonText = source
    if (source.startsWith("XJPB-")) jsonText = decodeURIComponent(source.slice(5))
    else if (source.startsWith("XJP-")) jsonText = decodeURIComponent(source.slice(4))
    const parsed = JSON.parse(jsonText)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw Error("角色包格式无效")
    if (parsed.format === "xiaoji-pet-bundle" && parsed.version === 1
        && parsed.character && typeof parsed.character === "object") {
        const assets = (parsed.assets && typeof parsed.assets === "object" && !Array.isArray(parsed.assets))
            ? parsed.assets : ({})
        return {
            kind: "bundle",
            bundle: {
                format: "xiaoji-pet-bundle",
                version: 1,
                character: parsed.character,
                assets: assets
            }
        }
    }
    return {
        kind: "legacy",
        bundle: {
            format: "xiaoji-pet-bundle",
            version: 1,
            character: parsed,
            assets: {}
        }
    }
}

function absoluteUrl(path) {
    if (typeof path !== "string" || !path) return ""
    if (path.startsWith("https://")) return path
    return siteOrigin + (path.startsWith("/") ? path : "/" + path)
}

function extractError(status, responseText) {
    if (responseText) {
        try {
            const parsed = JSON.parse(responseText)
            if (parsed && typeof parsed.error === "string" && parsed.error) return parsed.error
        } catch (e) {}
    }
    if (status === 0) return "无法连接小叽官网，请检查网络或系统代理"
    if (status === 404) return "未找到对应的桌宠或领养码"
    if (status === 429) return "请求过于频繁，请稍后再试"
    return "官网服务暂不可用（HTTP " + status + "）"
}
