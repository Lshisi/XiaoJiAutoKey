import QtQuick
import "ui" as Pet
import "ui/PetSize.js" as Size
import "ui/PetDock.js" as Dock
import "ui/PetFrameRate.js" as FrameRate

QtObject {
    id: root
    required property QtObject pluginApi
    readonly property var pet: (root.pluginApi.runtime.windows || []).find(w => w.id === "pet") || ({})
    readonly property bool petOpen: !!root.pet.open
    readonly property bool petVisible: !!root.pet.visible
    readonly property bool locked: root.pet.clickThrough === true
    readonly property bool topmost: root.pet.topmost === true
    readonly property bool normal: root.pluginApi.settings.displayMode === "normal"
    readonly property bool showKeyBubbles: root.pluginApi.settings.showKeyBubbles !== false
    readonly property int frameRate: FrameRate.normalize(root.pluginApi.settings.frameRate)
    readonly property bool gamePowerSaving: root.pluginApi.settings.gamePowerSaving !== false
    readonly property int petWidth: Size.widthFor(root.pluginApi.settings.size)
    function syncTray() {
        if (!root.pluginApi.active || !root.pluginApi.runtime.backgroundRunning) return
        root.pluginApi.setTrayMenu([
            { id: "visibility", text: root.petVisible ? qsTr("暂时隐藏桌宠") : qsTr("显示桌宠") },
            { id: "lock", text: root.locked ? qsTr("解除鼠标穿透") : qsTr("锁定鼠标穿透"), enabled: root.petOpen },
            { id: "position", text: qsTr("归位到停靠位置") },
            { id: "mode", text: root.normal ? qsTr("切换到键盘模式") : qsTr("切换到正常模式") },
            { id: "bubbles", text: qsTr("显示按键气泡"), checked: root.showKeyBubbles, enabled: !root.normal },
            { id: "fps", text: qsTr("动画帧率（当前 %1 帧）").arg(root.frameRate) },
            { id: "power", text: qsTr("游戏时自动降帧"), checked: root.frameRate > 15 && root.gamePowerSaving, enabled: root.frameRate > 15 },
            { id: "size", text: qsTr("恢复默认大小（当前 %1%）").arg(Size.percent(root.petWidth)), enabled: root.petWidth !== Size.defaultWidth },
            { id: "topmost", text: qsTr("窗口置顶"), checked: root.topmost, enabled: root.petOpen },
            { id: "settings", text: qsTr("打开桌宠设置") },
            { id: "stop", text: qsTr("关闭桌宠") }
        ])
    }
    onShowKeyBubblesChanged: Qt.callLater(root.syncTray)
    onFrameRateChanged: Qt.callLater(root.syncTray)
    onGamePowerSavingChanged: Qt.callLater(root.syncTray)
    onPetWidthChanged: Qt.callLater(root.syncTray)
    onLockedChanged: Qt.callLater(root.syncTray)
    onTopmostChanged: Qt.callLater(root.syncTray)
    onNormalChanged: Qt.callLater(root.syncTray)
    onPetVisibleChanged: Qt.callLater(root.syncTray)
    onPetOpenChanged: Qt.callLater(root.syncTray)

    function syncInputSources() {
        root.pluginApi.setInputActivitySources(root.pluginApi.settings.observeTyping !== false, root.pluginApi.settings.linkRunning !== false)
    }
    Component.onCompleted: root.syncInputSources()
    property Pet.PetController controller: Pet.PetController {
        id: controller
        pluginApi: root.pluginApi
        onChanged: if (controller.live) root.pluginApi.publish("pet.state", controller.snapshot())
    }
    property Pet.PetBridge workshop: Pet.PetBridge { pluginApi: root.pluginApi; controller: root.controller }
    property Connections bridge: Connections {
        target: root.pluginApi
        function onSettingsChanged() { root.syncInputSources() }
        function onLifecycleEvent(phase, reason) {
            if (phase !== "started") return
            root.syncInputSources()
            root.syncTray()
            root.pluginApi.showWindow("pet")
            root.pluginApi.publish("pet.state", root.controller.snapshot())
        }
        function onTrayActionTriggered(id) {
            if (id === "visibility") {
                if (root.petVisible) root.pluginApi.hideWindow("pet")
                else root.pluginApi.showWindow("pet")
            } else if (id === "lock") root.pluginApi.configureWindow("pet", { clickThrough: !root.locked, altUnlockClickThrough: true })
            else if (id === "position") Dock.place(root.pluginApi)
            else if (id === "bubbles") root.pluginApi.saveSetting("showKeyBubbles", !root.showKeyBubbles)
            else if (id === "fps") root.pluginApi.saveSetting("frameRate", FrameRate.next(root.frameRate))
            else if (id === "power") root.pluginApi.saveSetting("gamePowerSaving", !root.gamePowerSaving)
            else if (id === "size") Size.applyPercent(root.pluginApi, 100)
            else if (id === "mode") root.pluginApi.saveSetting("displayMode", root.normal ? "keyboard" : "normal")
            else if (id === "topmost") root.pluginApi.configureWindow("pet", { topmost: !root.topmost })
            else if (id === "settings") root.pluginApi.navigate("plugin:" + root.pluginApi.pluginId + "/settings")
            else if (id === "stop") root.pluginApi.setBackgroundRunning(false)
        }
        // 右键点播不受自动展示冷却限制，动作结束后由控制器恢复当前演练或待机。
        function onCommandReceived(requestId, command, payload) {
            const action = payload.action === undefined ? "pet" : payload.action
            if (command !== "interact") {
                root.pluginApi.reply(requestId, false, {}, qsTr("桌宠不认识这个动作。"))
                return
            }
            if (action === "activity") root.controller.activity()
            else if (action === "pet") root.controller.pet()
            else if (action === "signature") {
                if (!root.normal || !root.petVisible || root.controller.dragging
                        || root.pluginApi.inputActivity.privacy || root.pluginApi.theme.motionEnabled === false) {
                    root.pluginApi.reply(requestId, false, {}, qsTr("暂时无法施展招牌动作。"))
                    return
                }
                root.controller.play("signature")
            }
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
