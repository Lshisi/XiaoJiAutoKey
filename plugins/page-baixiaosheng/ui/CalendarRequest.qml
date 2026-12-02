import QtQuick
import "ApiCache.js" as Cache
import "CalendarData.js" as Dates

QtObject {
    id: root
    required property QtObject pluginApi
    required property string kind
    property var pending: null
    property string pendingUrl: ""
    property string errorText: ""
    property double validUntil: 0
    readonly property bool busy: pending !== null
    signal received(var detail, double fetchedAt)
    readonly property Timer deadline: Timer {
        interval: 15000
        onTriggered: { root.cancel(); root.errorText = qsTr("连接超时，请刷新重试") }
    }
    function cancel() {
        deadline.stop()
        const previous = pending
        pending = null
        pendingUrl = ""
        if (previous) previous.abort()
    }

    function decode(body, url) {
        if (body.length > 2 * 1024 * 1024) return null
        let response
        try { response = JSON.parse(body) } catch (error) { return null }
        if (!response || typeof response !== "object") return null
        if (kind === "weibo") return Array.isArray(response.items) ? response : null
        if (kind === "adventure") {
            const page = Number(url.slice(url.lastIndexOf("=") + 1))
            return response.page === page && Number.isInteger(response.pages) && Array.isArray(response.list) ? response : null
        }
        if (response.status !== 200) return null
        const detail = response.detail
        if (!detail || typeof detail !== "object") return null
        if (kind === "calendar") return detail.today && Dates.validDate(detail.today.date) && Array.isArray(detail.total)
            && detail.total.some(item => item && item.date === detail.today.date) ? detail : null
        if (kind === "daily") return Dates.validDate(detail.date) ? detail : null
        if (kind === "flowers") return !Array.isArray(detail) && Object.values(detail).every(Array.isArray) ? detail : null
        return Array.isArray(detail) ? detail : null
    }

    function httpError(status) {
        if (status === 0) return qsTr("连接失败，请检查网络或系统代理后刷新")
        if (status === 429) return qsTr("数据源限流，请稍后刷新")
        if (status === 401 || status === 403) return qsTr("数据源拒绝了请求")
        return qsTr("数据源暂时不可用，请稍后刷新")
    }

    function load(url, force) {
        if (!pluginApi.active || (busy && pendingUrl === url)) return
        cancel()
        errorText = ""
        validUntil = 0
        if (!force) {
            const hit = Cache.get(pluginApi, kind, url, Date.now())
            if (hit) {
                const detail = decode(hit.body, url)
                if (detail !== null) { validUntil = hit.until; received(detail, hit.at); return }
            }
        }
        try {
            const request = new XMLHttpRequest()
            pendingUrl = url
            pending = request
            request.onreadystatechange = function() {
                if (root.pending !== request || request.readyState !== XMLHttpRequest.DONE) return
                root.deadline.stop()
                root.pending = null
                root.pendingUrl = ""
                if (!root.pluginApi.active) return
                if (request.status !== 200) { root.errorText = root.httpError(request.status); return }
                const at = Date.now()
                const body = request.responseText
                const detail = root.decode(body, url)
                if (detail === null) { root.errorText = qsTr("数据源未返回有效内容，请稍后刷新"); return }
                root.validUntil = Cache.put(root.pluginApi, root.kind, url, at, body, detail)
                root.received(detail, at)
            }
            request.open("GET", url, true)
            deadline.restart()
            request.send()
        } catch (error) {
            cancel()
            errorText = qsTr("当前宿主无法发起网络请求")
        }
    }
    Component.onDestruction: cancel()
}
