import QtQuick
import "PetCenterApi.js" as Api

// 在当前 QML 引擎内发起 HTTPS 请求，复用宿主 PluginNetworkFactory 的代理与 8 MB 响应限额。
QtObject {
    id: root
    required property QtObject pluginApi
    property var activeRequests: []

    function cancelAll() {
        const list = root.activeRequests.slice()
        root.activeRequests = []
        for (const item of list) {
            item.done = true
            try { item.xhr.abort() } catch (e) {}
        }
    }

    function send(method, url, body, callback) {
        if (!root.pluginApi.active) {
            callback(false, null, qsTr("插件已停用"))
            return null
        }
        const entry = { xhr: new XMLHttpRequest(), done: false, startedAt: Date.now() }
        root.activeRequests = root.activeRequests.concat([entry])

        function finish(ok, data, error) {
            if (entry.done) return
            entry.done = true
            root.activeRequests = root.activeRequests.filter(item => item !== entry)
            if (!root.pluginApi.active) return
            callback(ok, data, error)
        }

        try {
            const xhr = entry.xhr
            xhr.onreadystatechange = function() {
                if (entry.done || xhr.readyState !== XMLHttpRequest.DONE) return
                const ok = xhr.status >= 200 && xhr.status < 300
                if (!ok) {
                    finish(false, null, Api.extractError(xhr.status, xhr.responseText))
                    return
                }
                if (!xhr.responseText) {
                    finish(true, {}, "")
                    return
                }
                try {
                    finish(true, JSON.parse(xhr.responseText), "")
                } catch (err) {
                    finish(false, null, qsTr("官网返回的数据格式无效"))
                }
            }
            xhr.open(method, url, true)
            if (body !== null && body !== undefined) {
                xhr.setRequestHeader("Content-Type", "application/json")
            }
            xhr.send(body !== null && body !== undefined ? JSON.stringify(body) : null)
        } catch (err) {
            finish(false, null, qsTr("当前宿主无法发起网络请求"))
        }
        return entry
    }

    property Timer watchdog: Timer {
        interval: 2000
        repeat: true
        running: root.activeRequests.length > 0
        onTriggered: {
            const now = Date.now()
            for (const entry of root.activeRequests.slice()) {
                if (!entry.done && now - entry.startedAt > 25000) {
                    try { entry.xhr.abort() } catch (e) {}
                }
            }
        }
    }

    function fetchShortCode(code, onProgress, onComplete) {
        const normalized = Api.normalizeShortCode(code)
        onProgress(qsTr("正在查询领养码 %1…").arg(normalized))
        root.send("GET", Api.apiBase + "/pets/" + encodeURIComponent(normalized), null, (ok, detail, error) => {
            if (!ok) { onComplete(false, null, error); return }
            const assetsList = Array.isArray(detail.assets) ? detail.assets : []
            if (!assetsList.length) {
                onComplete(true, {
                    detail: detail,
                    bundle: {
                        format: "xiaoji-pet-bundle",
                        version: 1,
                        character: detail.character,
                        assets: {}
                    }
                }, "")
                return
            }
            const loadedAssets = {}
            let completed = 0
            let failed = false
            onProgress(qsTr("正在拉取像素素材（0/%1）…").arg(assetsList.length))
            for (const meta of assetsList) {
                const pixelUrl = Api.absoluteUrl(meta.pixelUrl || ("/api/v1/assets/" + meta.hash + ".json"))
                root.send("GET", pixelUrl, null, (assetOk, pixelData, assetError) => {
                    if (failed) return
                    if (!assetOk || !pixelData || !pixelData.pixels) {
                        failed = true
                        onComplete(false, null, assetError || qsTr("拉取素材失败"))
                        return
                    }
                    loadedAssets[meta.hash] = {
                        width: pixelData.width,
                        height: pixelData.height,
                        pixels: pixelData.pixels
                    }
                    completed += 1
                    onProgress(qsTr("正在拉取像素素材（%1/%2）…").arg(completed).arg(assetsList.length))
                    if (completed === assetsList.length) {
                        onComplete(true, {
                            detail: detail,
                            bundle: {
                                format: "xiaoji-pet-bundle",
                                version: 1,
                                character: detail.character,
                                assets: loadedAssets
                            }
                        }, "")
                    }
                })
            }
        })
    }

    function uploadBundleAssets(bundle, onProgress, onComplete) {
        const assetIds = []
        for (const layer of bundle.character.layers || []) {
            if (typeof layer.asset === "string" && layer.asset.startsWith("asset:")) {
                const id = layer.asset.slice(6)
                if (!assetIds.includes(id)) assetIds.push(id)
            }
        }
        const remap = {}
        function next(index) {
            if (index >= assetIds.length) {
                const remapped = Object.assign({}, bundle.character, {
                    layers: bundle.character.layers.map(layer => {
                        if (typeof layer.asset === "string" && layer.asset.startsWith("asset:")) {
                            const id = layer.asset.slice(6)
                            return Object.assign({}, layer, { asset: "asset:" + (remap[id] || id) })
                        }
                        return Object.assign({}, layer)
                    })
                })
                onComplete(true, remapped, "")
                return
            }
            const id = assetIds[index]
            const pixel = bundle.assets[id]
            if (!pixel) {
                onComplete(false, null, qsTr("找不到本地素材 %1").arg(id))
                return
            }
            onProgress(qsTr("正在上传像素素材（%1/%2）…").arg(index + 1).arg(assetIds.length))
            root.send("POST", Api.apiBase + "/assets", pixel, (ok, data, error) => {
                if (!ok || !data || !data.hash) {
                    onComplete(false, null, error || qsTr("上传素材失败"))
                    return
                }
                remap[id] = data.hash
                next(index + 1)
            })
        }
        next(0)
    }

    function registerPrivate(bundle, previewPng, onProgress, onComplete) {
        root.uploadBundleAssets(bundle, onProgress, (ok, character, error) => {
            if (!ok) { onComplete(false, null, error); return }
            onProgress(qsTr("正在生成在线短码…"))
            const payload = {
                character: character,
                source: "client"
            }
            if (previewPng) payload.previewPng = previewPng
            root.send("POST", Api.apiBase + "/pets/register", payload, onComplete)
        })
    }

    function submitPublic(bundle, meta, previewPng, onProgress, onComplete) {
        root.uploadBundleAssets(bundle, onProgress, (ok, character, error) => {
            if (!ok) { onComplete(false, null, error); return }
            onProgress(qsTr("正在提交审核…"))
            const payload = {
                character: character,
                author: meta.author,
                summary: meta.summary,
                license: meta.license,
                challengeToken: meta.challengeToken,
                challengeAnswer: meta.challengeAnswer,
                source: "client"
            }
            if (previewPng) payload.previewPng = previewPng
            root.send("POST", Api.apiBase + "/pets/submit", payload, onComplete)
        })
    }

    function fetchChallenge(onComplete) {
        root.send("GET", Api.apiBase + "/challenge", null, onComplete)
    }

    function fetchPlaza(query, base, onComplete) {
        const parts = ["pageSize=18"]
        if (query && query.trim()) parts.push("q=" + encodeURIComponent(query.trim()))
        if (base) parts.push("base=" + encodeURIComponent(base))
        root.send("GET", Api.apiBase + "/pets?" + parts.join("&"), null, onComplete)
    }

    function notifyAdopt(code) {
        if (!Api.isShortCode(code)) return
        root.send("POST", Api.apiBase + "/pets/" + encodeURIComponent(Api.normalizeShortCode(code)) + "/adopt", {}, () => {})
    }

    Component.onDestruction: root.cancelAll()
}
