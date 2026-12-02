import QtQuick

QtObject {
    id: root
    required property QtObject pluginApi
    property bool active: true
    property string action: "idle"
    property int interactionId: 0
    property string statusText: ""
    property string mode: "idle"
    property string pending: ""
    readonly property bool running: root.pluginApi.runtime.backgroundRunning === true
    readonly property bool desktopVisible: (root.pluginApi.runtime.windows || []).some(window => window.id === "pet" && window.visible)
    function apply(payload) {
        root.action = payload.action
        root.interactionId = payload.interactionId
        root.statusText = payload.statusText || ""
        root.mode = payload.mode || "idle"
    }
    function refresh() {
        if (root.active && root.running && !root.pending.length) root.pending = root.pluginApi.request("interact", { action: "snapshot" })
    }
    function activity() {
        if (root.running) root.pluginApi.request("interact", { action: "activity" })
    }
    function finish(name, serial) {
        if (root.running) root.pluginApi.request("interact", { action: "finished", name: name, interactionId: serial })
    }
    onRunningChanged: {
        if (root.running) root.refresh()
        else {
            root.pending = ""
            root.apply({ action: "idle", interactionId: 0, statusText: "" })
        }
    }
    Component.onCompleted: root.refresh()
    onActiveChanged: {
        if (active) root.refresh()
        else pending = ""
    }
    property Connections bridge: Connections {
        target: root.pluginApi
        enabled: root.active
        function onEventReceived(topic, payload) {
            if (topic === "pet.state") root.apply(payload)
        }
        function onRequestFinished(requestId, ok, result, error) {
            if (requestId !== root.pending) return
            root.pending = ""
            if (ok) root.apply(result)
        }
    }
}
