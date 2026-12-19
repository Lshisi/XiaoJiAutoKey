import QtQuick
import "PetDesign.js" as Design
import "PetCharacters.js" as Characters

QtObject {
    id: root
    required property QtObject pluginApi
    required property PetController controller
    readonly property PetCollection book: root.controller.wardrobe
    readonly property bool enabledByUser: root.pluginApi.settings.petMcp === true
    property string controlId: ""
    property int serial: 0
    property string incoming: ""
    property string outgoing: ""
    // 原生后台与桌宠一同启动，端口是否开放只由用户开关决定。
    function configure() {
        if (!root.running) return
        root.incoming = root.outgoing = ""
        root.controlId = root.pluginApi.request("mcp", {enabled: root.enabledByUser})
    }
    onEnabledByUserChanged: root.configure()
    property Connections events: Connections {
        target: root.pluginApi
        // 生命周期进入 running 后才可调用原生命令。
        function onLifecycleEvent(phase, reason) {
            if (phase === "started" && root.enabledByUser) root.configure()
        }
        // 设置页既能主动查询，也能在切换开关后收到最终监听结果。
        function onRequestFinished(id, ok, result, error) {
            if (!root.controlId || id !== root.controlId) return
            root.controlId = ""
            root.pluginApi.publish("pet.connection", {listening: ok && result.listening === true, error: error || ""})
        }
        // 每条请求按序拼接完才解析；旧连接的数据不会带到下一次操作。
        function onEventReceived(topic, payload) {
            if (topic !== "pet.mcp" || !root.running || !root.enabledByUser) return
            if (root.serial !== payload.id) {
                root.serial = payload.id
                root.incoming = root.outgoing = ""
            }
            root.incoming += payload.part
            if (!payload.done) return
            try {
                const input = JSON.parse(root.incoming)
                if (["capture_character","get_scene_layout"].includes(input.method)) {
                    root.incoming = ""
                    root.checkScene()
                    root.pluginApi.publish("pet.scene.request", {id: root.serial, method: input.method})
                    return
                }
                root.outgoing = JSON.stringify({result: root.execute(input.method, input.args)})
            } catch (error) { root.outgoing = JSON.stringify({error: String(error)}) }
            root.incoming = ""
            root.sendPart()
        }
    }
    // 每帧最多发送一段回执，为输入互动保留宿主消息额度。
    function sendPart() {
        if (!root.running || !root.enabledByUser || !root.outgoing) return
        const part = root.outgoing.slice(0, 48000)
        if (root.pluginApi.request("mcp", {id: root.serial, part: part, done: part.length === root.outgoing.length}))
            root.outgoing = root.outgoing.slice(part.length)
        if (root.outgoing) root.nextPart.restart()
    }
    property Timer nextPart: Timer { interval: 20; onTriggered: root.sendPart() }
    readonly property bool running: root.pluginApi.active && root.pluginApi.runtime.backgroundRunning === true
    // 场景查询和播放不主动唤醒隐藏的桌宠，也不打断隐私状态。
    function checkScene() {
        if (!root.controller.windowVisible || root.pluginApi.inputActivity.privacy)
            throw Error(qsTr("桌宠不可见或已进入隐私模式"))
    }
    // 单次请求仅允许访问角色，不转发宿主命令或任意路径。
    function execute(method, args) {
        const item = root.book.items.find(entry => entry.name === args.name)
        if (method === "upload_asset") return root.book.storeAsset(args.asset, args.id || args.name)
        if (method === "list_user_assets") return root.book.listAssets()
        if (method === "delete_asset") return root.book.deleteAsset(args.id)
        if (method === "rename_character" || method === "delete_character") {
            const changed = root.book.changeCharacter(args.name, args.newName, method === "delete_character")
            root.pluginApi.publish("pet.fitting", {})
            return changed
        }
        if (method === "get_character")
            return root.book.selected || {version: 1, base: root.controller.characterId, name: Characters.resolve(root.controller.characterId).name,
                line: "", touch: "pet", layers: []}
        if (method === "reset_character") {
            root.book.activate({base: root.controller.characterId, name: ""})
            root.pluginApi.publish("pet.fitting", {})
            return {base: root.controller.characterId}
        }
        if (method === "play_action") {
            root.checkScene()
            if (root.controller.dragging || root.pluginApi.theme.motionEnabled === false
                || !(Design.actions.includes(args.action) || root.book.selected?.actions?.some(a => a.name === args.action)))
                throw Error(qsTr("拖动中、动效已关闭或动作无效"))
            root.controller.play(args.action)
            return {playing: args.action}
        }
        if (method === "list_characters")
            return {active: root.book.selected?.name || root.pluginApi.settings.character || "chunyang",
                items: root.book.items.map(entry => ({name: entry.name, base: entry.base}))}
        if (method === "create_character" || method === "update_character") {
            const name = root.book.store(args.character, method === "update_character", args.activate === true)
            root.pluginApi.publish("pet.fitting", {})
            return {saved: name}
        }
        if (method === "preview_character") {
            const draft = Design.validate(args.character, Characters.characters)
            // 试穿仅保存校验过的引用，前后景图集不在临时文件里重复存储。
            root.book.resolveAssets(draft)
            const previous = root.pluginApi.readData("fitting")
            if (!previous.ok) throw Error(previous.error)
            const saved = root.pluginApi.writeData("fitting", {item: draft}, previous.revision)
            if (!saved.ok) throw Error(saved.error)
            if (!root.pluginApi.showWindow("pet")) throw Error(qsTr("无法显示桌宠"))
            root.pluginApi.publish("pet.fitting", {revision: saved.revision})
            return {previewSeconds: 15}
        }
        if (!item) throw Error(qsTr("未找到自定义角色"))
        if (method === "patch_character") {
            const name = root.book.store(Design.patch(item, args.patch), true, args.activate === true)
            root.pluginApi.publish("pet.fitting", {})
            return {saved: name}
        }
        if (method === "export_character") return item
        if (method === "activate_character") {
            root.book.activate(item)
            root.pluginApi.publish("pet.fitting", {})
            return {active: item.name}
        }
        throw Error(qsTr("未知桌宠操作"))
    }
}
