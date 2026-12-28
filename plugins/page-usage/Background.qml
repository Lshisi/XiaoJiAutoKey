import QtQuick
import "ui/UsageData.js" as UsageData

QtObject {
    id: root
    required property QtObject pluginApi
    property var document: ({})
    property var pendingMs: ({})
    property string revision: ""
    property string error: ""
    property var lastSample: null
    property real lastSaveMs: 0
    property bool started: false
    property bool ready: false
    property bool active: false
    property bool hasPending: false
    property Timer timer: Timer {
        interval: 1000
        repeat: true
        running: root.started && (!root.ready || root.active || root.hasPending)
        onTriggered: root.tick()
    }

    function load() {
        const result = pluginApi.readData("usage")
        const data = UsageData.documentFrom(result)
        if (!data) {
            error = result.error || qsTr("统计文件格式无效，已保留原文件，请备份后检查。")
            return false
        }
        document = data
        revision = result.revision
        error = ""
        ready = true
        lastSample = pluginApi.clock()
        lastSaveMs = lastSample.monotonicMs
        active = effectiveActive(lastSample)
        return true
    }

    function effectiveActive(sample) {
        return ready && started && !sample.suspended
            && (pluginApi.state.repeatActive === true || pluginApi.state.macroActive === true)
    }

    function snapshot() {
        const days = {}
        Object.keys(pendingMs).forEach(key => days[key] = document.dailyUsageMs[key])
        return {dailyUsageMs: days, running: active, error: error}
    }

    function save() {
        if (!ready || Object.keys(pendingMs).length === 0) return
        if (!UsageData.validDocument(document)) {
            error = qsTr("统计时长超出可精确保存的范围，原文件已保留。")
            return
        }
        let result = pluginApi.writeData("usage", document, revision)
        if (!result.ok && result.code === "conflict") {
            const latest = pluginApi.readData("usage")
            if (latest.ok && latest.exists && UsageData.validDocument(latest.data)) {
                const days = Object.assign({}, latest.data.dailyUsageMs)
                Object.keys(pendingMs).forEach(key => days[key] = (days[key] || 0) + pendingMs[key])
                const rebased = Object.assign({}, latest.data, {dailyUsageMs: days})
                if (UsageData.validDocument(rebased)) {
                    document = rebased
                    revision = latest.revision
                    result = pluginApi.writeData("usage", document, revision)
                }
            }
        }
        lastSaveMs = pluginApi.clock().monotonicMs
        if (result.ok) { revision = result.revision; pendingMs = ({}); hasPending = false; error = "" }
        else error = result.error || qsTr("保存统计失败，尚未保存的时长暂存于当前后台。")
    }

    function sample() {
        const now = pluginApi.clock()
        if (lastSample && active) {
            const days = Object.assign({}, document.dailyUsageMs)
            const delta = UsageData.addInterval(days, lastSample.wallTimeMs, now.monotonicMs - lastSample.monotonicMs)
            document = Object.assign({}, document, {dailyUsageMs: days})
            const changedDays = Object.keys(delta)
            changedDays.forEach(key => pendingMs[key] = (pendingMs[key] || 0) + delta[key])
            if (changedDays.length > 0) hasPending = true
        }
        lastSample = now
        const wasActive = active
        active = effectiveActive(now)
        if (wasActive && !active || now.monotonicMs - lastSaveMs >= (error.length ? 5000 : 60000)) save()
    }

    function tick() {
        if (!started) return
        if (!ready && !load()) { pluginApi.publish("usage.changed", snapshot()); return }
        sample()
        pluginApi.publish("usage.changed", snapshot())
    }

    property Connections bridge: Connections {
        target: root.pluginApi
        function onLifecycleEvent(phase, reason) {
            if (phase === "started") { root.started = true; root.tick() }
            else if (phase === "stopping") {
                if (root.ready) root.sample()
                root.started = false
                root.active = false
                root.save()
                if (root.error.length) root.pluginApi.log(root.error)
            }
        }
        function onStateChanged() { if (root.started && root.ready) root.tick() }
        function onPowerStateChanged(suspended) {
            if (!root.started || !root.ready) return
            if (suspended) { root.sample(); root.save() }
            else { root.lastSample = root.pluginApi.clock(); root.active = root.effectiveActive(root.lastSample) }
            root.pluginApi.publish("usage.changed", root.snapshot())
        }
        function onCommandReceived(requestId, command, payload) {
            if (command !== "snapshot") { root.pluginApi.reply(requestId, false, {}, qsTr("未知的统计操作。")); return }
            root.tick()
            root.pluginApi.reply(requestId, root.ready, root.snapshot(), root.error)
        }
    }
}
