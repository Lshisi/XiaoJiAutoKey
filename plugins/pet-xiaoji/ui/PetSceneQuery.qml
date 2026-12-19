pragma ComponentBehavior: Bound
import QtQuick

// 只在收到查询时创建独立静止画布。它没有输入源、气泡、窗口坐标或桌面内容。
Item {
    id: root
    required property QtObject pluginApi
    required property PetSprite scene
    readonly property bool allowed: root.pluginApi.active && root.pluginApi.settings.petMcp === true
        && root.scene.active && !root.pluginApi.inputActivity.privacy
    property int serial: 0
    property string outgoing: ""
    x: -render.width - 1
    width: render.width
    height: render.height
    clip: true
    enabled: false
    Connections {
        target: root.pluginApi
        // 仅接收后台分配的请求编号，不接受外部传入的图像或路径。
        function onEventReceived(topic, payload) {
            if (topic !== "pet.scene.request" || !root.pluginApi.active || root.pluginApi.settings.petMcp !== true) return
            root.serial = payload.id
            root.outgoing = ""
            render.active = false
            if (!root.allowed) { root.finish({error: qsTr("当前无法获取桌宠画布")}); return }
            render.capture = payload.method === "capture_character"
            timeout.restart()
            render.active = true
        }
    }
    onAllowedChanged: {
        if (!root.allowed && root.serial && render.active) root.finish({error: qsTr("桌宠画布已关闭")})
    }
    // 每次只处理一条请求，销毁临时画布后按原生消息上限分段回传。
    function finish(reply) {
        timeout.stop()
        render.active = false
        root.outgoing = JSON.stringify(reply)
        root.send()
    }
    // 原生服务只接收当前编号的片段，关闭后不再重试。
    function send() {
        if (!root.outgoing || !root.pluginApi.active || root.pluginApi.settings.petMcp !== true) {
            root.serial = 0
            root.outgoing = ""
            return
        }
        const part = root.outgoing.slice(0, 48000)
        if (root.pluginApi.request("mcp", {id: root.serial, part: part, done: part.length === root.outgoing.length}))
            root.outgoing = root.outgoing.slice(part.length)
        if (root.outgoing) next.restart()
        else root.serial = 0
    }
    Timer { id: next; interval: 20; onTriggered: root.send() }
    Timer { id: timeout; interval: 5000; onTriggered: root.finish({error: qsTr("桌宠画布加载超时")}) }
    Loader {
        id: render
        active: false
        property bool capture: false
        sourceComponent: Component {
            Item {
                id: frame
                // 放大只改变场景范围，限制截图像素数，避免超出 MCP 回执容量。
                readonly property real ratio: Math.min(1, 1024 / Math.max(root.scene.activeBox.width, root.scene.activeBox.height))
                width: Math.max(1, Math.round(root.scene.activeBox.width * ratio))
                height: Math.max(1, Math.round(root.scene.activeBox.height * ratio))
                property var grab: null
                property int requestId: 0
                Component.onCompleted: frame.requestId = root.serial
                PetSprite {
                    id: sprite
                    anchors.fill: parent
                    theme: root.scene.theme
                    design: root.scene.design
                    displayMode: root.scene.displayMode
                    characterId: root.scene.characterId
                    expandedCanvas: true
                    keyboardLayout: root.scene.keyboardLayout
                    keyboardFacing: root.scene.keyboardFacing
                    showKeyBubbles: false
                    motionEnabled: false
                    physicalInput: false
                    outputInput: false
                }
                // 将肩和掌心从手臂局部坐标转换为与键盘相同的场景坐标。
                function hand(h) {
                    const p = sprite.pose, a = h.angle * Math.PI / 180, s = p.art.scale
                    const x = p.originX + h.x * s, y = p.originY + h.y * s
                    return {shoulder: [x,y], palm: [x+s*(Math.cos(a)*h.art.palmX-Math.sin(a)*h.art.palmY),
                        y+s*(Math.sin(a)*h.art.palmX+Math.cos(a)*h.art.palmY)]}
                }
                // 白名单输出静止布局。同时给出场景到图片的实际变换。
                function layout() {
                    const p = sprite.pose
                    return {name: sprite.design?.name || sprite.characterId, mode: sprite.displayMode,
                        png: {width: frame.width, height: frame.height, scale: sprite.sceneScale, x: sprite.sceneX, y: sprite.sceneY},
                        deskScale: sprite.deskFrame ? (sprite.design?.desk?.scale ?? 1) : null,
                        canvas: sprite.activeBox, origin: [p.originX,p.originY], scale: p.art.scale, unit: p.art.unit,
                        skinLocalBounds: sprite.skinBounds, left: frame.hand(p.hands.leftHand), right: frame.hand(p.hands.rightHand),
                        keyboard: sprite.normalMode ? null : p.board.deck, mouse: sprite.normalMode ? null : p.board.mouse}
                }
                Timer {
                    interval: 160
                    running: sprite.ready
                    onTriggered: {
                        if (!render.capture) { root.finish({result: frame.layout()}); return }
                        const requestNumber = frame.requestId
                        if (!sprite.grabToImage(result => {
                            if (root.serial !== requestNumber || !render.active || !root.allowed) return
                            frame.grab = result
                            snapshot.source = result.url
                        }, Qt.size(frame.width, frame.height))) root.finish({error: qsTr("无法渲染桌宠画布")})
                    }
                }
                Image {
                    id: snapshot
                    cache: false
                    onStatusChanged: {
                        if (status === Image.Ready) png.requestPaint()
                        if (status === Image.Error) root.finish({error: qsTr("无法读取桌宠画布")})
                    }
                }
                Canvas {
                    id: png
                    anchors.fill: parent
                    property bool drawn: false
                    onPaint: {
                        if (snapshot.status !== Image.Ready) return
                        const ctx = getContext("2d")
                        ctx.clearRect(0,0,width,height)
                        ctx.drawImage(snapshot,0,0,width,height)
                        png.drawn = true
                    }
                    onPainted: {
                        if (!png.drawn || !root.allowed) return
                        png.drawn = false
                        const data = png.toDataURL("image/png")
                        root.finish(data.startsWith("data:image/png;base64,") && data.length > 22
                            ? {result: data.slice(22)} : {error: qsTr("无法编码透明 PNG")})
                    }
                }
            }
        }
    }
}
