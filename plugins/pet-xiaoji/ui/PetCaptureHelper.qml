pragma ComponentBehavior: Bound
import QtQuick

// 仅在用户主动生成短码或投稿时挂载一次离屏画布，截取 240x240 透明 PNG 封面后立即卸载。
Item {
    id: root
    required property var theme
    property var design: null
    property string characterId: "chunyang"
    property var pendingCallback: null
    x: 0
    y: 0
    width: 240
    height: 240
    clip: true
    enabled: false
    visible: loader.active
    Accessible.ignored: true

    function capture(resolvedDesign, baseId, callback) {
        if (root.pendingCallback) root.finish("")
        root.design = resolvedDesign
        root.characterId = baseId || "chunyang"
        root.pendingCallback = callback
        timeout.restart()
        loader.active = true
    }

    function finish(pngDataUrl) {
        timeout.stop()
        loader.active = false
        const cb = root.pendingCallback
        root.pendingCallback = null
        root.design = null
        if (cb) cb(pngDataUrl || "")
    }

    Timer {
        id: timeout
        interval: 4000
        onTriggered: root.finish("")
    }

    Loader {
        id: loader
        active: false
        sourceComponent: Component {
            Item {
                id: frame
                width: 240
                height: 240
                property var grab: null
                PetSprite {
                    id: sprite
                    anchors.fill: parent
                    theme: root.theme
                    design: root.design
                    characterId: root.characterId
                    displayMode: "normal"
                    motionEnabled: false
                    physicalInput: false
                    outputInput: false
                    showKeyBubbles: false
                }
                Timer {
                    interval: 140
                    running: sprite.ready
                    onTriggered: {
                        if (!sprite.grabToImage(result => {
                            if (!loader.active) return
                            frame.grab = result
                            snapshot.source = result.url
                        }, Qt.size(240, 240))) root.finish("")
                    }
                }
                Image {
                    id: snapshot
                    cache: false
                    onStatusChanged: {
                        if (status === Image.Ready) canvas.requestPaint()
                        else if (status === Image.Error) root.finish("")
                    }
                }
                Canvas {
                    id: canvas
                    anchors.fill: parent
                    property bool drawn: false
                    onPaint: {
                        if (snapshot.status !== Image.Ready) return
                        const ctx = getContext("2d")
                        ctx.clearRect(0, 0, width, height)
                        ctx.drawImage(snapshot, 0, 0, width, height)
                        canvas.drawn = true
                    }
                    onPainted: {
                        if (!canvas.drawn) return
                        canvas.drawn = false
                        const url = canvas.toDataURL("image/png")
                        root.finish(url.startsWith("data:image/png;base64,") ? url : "")
                    }
                }
            }
        }
    }

    Component.onDestruction: {
        timeout.stop()
        loader.active = false
        root.pendingCallback = null
    }
}
