import QtQuick
import "ui" as Pet

QtObject {
    id: root
    required property QtObject pluginApi
    function syncInputSources() {
        root.pluginApi.setInputActivitySources(root.pluginApi.settings.observeTyping !== false, root.pluginApi.settings.linkRunning !== false)
    }
    Component.onCompleted: root.syncInputSources()
    property Pet.PetController controller: Pet.PetController {
        id: controller
        pluginApi: root.pluginApi
        onChanged: if (controller.live) root.pluginApi.publish("pet.state", controller.snapshot())
    }
    property Connections bridge: Connections {
        target: root.pluginApi
        function onSettingsChanged() { root.syncInputSources() }
        function onLifecycleEvent(phase, reason) {
            if (phase !== "started") return
            root.syncInputSources()
            root.pluginApi.showWindow("pet")
            root.pluginApi.publish("pet.state", root.controller.snapshot())
        }
        function onCommandReceived(requestId, command, payload) {
            const action = payload.action === undefined ? "pet" : payload.action
            if (command !== "interact") {
                root.pluginApi.reply(requestId, false, {}, qsTr("桌宠不认识这个动作。"))
                return
            }
            if (action === "activity") root.controller.activity()
            else if (action === "pet") root.controller.pet()
            else if (action === "signature") root.controller.signature()
            else if (action === "walk") root.controller.walk(typeof payload.dir === "number" ? payload.dir : 0, payload.auto !== true)
            else if (action === "flipWalk") root.controller.flipWalk()
            else if (action === "drag" && typeof payload.active === "boolean") root.controller.drag(payload.active, payload.dizzy === true)
            else if (action === "finished" && typeof payload.name === "string"
                     && Number.isInteger(payload.interactionId)) root.controller.finish(payload.name, payload.interactionId)
            else if (action !== "snapshot") {
                root.pluginApi.reply(requestId, false, {}, qsTr("桌宠不认识这个动作。"))
                return
            }
            root.pluginApi.reply(requestId, true, root.controller.snapshot())
        }
    }
}
