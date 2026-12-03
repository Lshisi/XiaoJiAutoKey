.pragma library

function dateKey(date) {
    return String(date.getFullYear()).padStart(4, "0") + "-"
        + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0")
}

function dateFromKey(key) {
    return new Date(key + "T12:00:00")
}

function validDays(days) {
    return days !== null && typeof days === "object" && !Array.isArray(days)
        && Object.keys(days).every(key => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(key)
            && dateFromKey(key).getFullYear() > 0 && dateKey(dateFromKey(key)) === key
            && Number.isSafeInteger(days[key]) && days[key] >= 0)
}

function validDocument(data) {
    return data && data.schemaVersion === 1 && data.legacyImportVersion === 1
        && validDays(data.legacyDailyUsageMs) && validDays(data.dailyUsageMs)
        && Object.keys(data.dailyUsageMs).every(key =>
            Number.isSafeInteger(data.dailyUsageMs[key] + (data.legacyDailyUsageMs[key] || 0)))
}

function emptyDocument() {
    return {schemaVersion: 1, legacyImportVersion: 1, legacyDailyUsageMs: {}, dailyUsageMs: {}}
}

// A missing file is a fresh start; only an existing file can be invalid.
function documentFrom(result) {
    if (!result.ok) return null
    if (!result.exists) return emptyDocument()
    return validDocument(result.data) ? result.data : null
}

function combinedDays(data) {
    const days = Object.assign({}, data.legacyDailyUsageMs || {})
    Object.keys(data.dailyUsageMs || {}).forEach(key => days[key] = (days[key] || 0) + data.dailyUsageMs[key])
    return days
}

function addInterval(days, wallTimeMs, elapsedMs) {
    const delta = {}
    let remaining = Math.max(0, Math.floor(elapsedMs))
    let cursor = new Date(wallTimeMs)
    while (remaining > 0) {
        const midnight = new Date(cursor.getTime())
        midnight.setHours(24, 0, 0, 0)
        const part = Math.min(remaining, midnight.getTime() - cursor.getTime())
        if (!(part > 0)) break
        const key = dateKey(cursor)
        days[key] = (days[key] || 0) + part
        delta[key] = (delta[key] || 0) + part
        cursor = new Date(cursor.getTime() + part)
        remaining -= part
    }
    return delta
}
