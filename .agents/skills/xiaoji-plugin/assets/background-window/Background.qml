import QtQuick

QtObject {
    id: root
    required property QtObject pluginApi
    property int seconds: 0

    property Timer clock: Timer {
        interval: 1000
        repeat: true
        running: root.pluginApi.runtime.backgroundRunning === true
        onTriggered: {
            root.seconds += 1
            root.pluginApi.publish("widget.tick", { seconds: root.seconds })
        }
    }

    property Connections bridge: Connections {
        target: root.pluginApi
        function onLifecycleEvent(phase, reason) {
            if (phase === "started") root.pluginApi.showWindow("widget")
        }
        function onCommandReceived(requestId, command, payload) {
            if (command !== "snapshot" && command !== "ping") {
                root.pluginApi.reply(requestId, false, {}, "unknown command")
                return
            }
            root.pluginApi.reply(requestId, true, { seconds: root.seconds })
            root.pluginApi.publish("widget.tick", { seconds: root.seconds })
        }
    }
}
