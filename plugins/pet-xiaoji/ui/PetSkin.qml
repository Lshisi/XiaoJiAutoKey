import QtQuick
import "SkinData.js" as SkinData

QtObject {
    id: root
    property string requestedId: "cangjian"
    readonly property var available: SkinData.order.map(id => ({ id: id, name: SkinData.skins[id].name }))
    readonly property string wantedId: SkinData.aliases[root.requestedId] || root.requestedId
    readonly property string resolvedId: SkinData.skins[root.wantedId] ? root.wantedId : SkinData.order[0]
    readonly property var current: {
        const art = SkinData.skins[root.resolvedId]
        return { id: art.id, name: art.name, source: Qt.resolvedUrl("../" + art.source),
            columns: art.columns, rows: art.rows, frameWidth: art.frameWidth, frameHeight: art.frameHeight,
            groundY: art.groundY, sheets: {}, actions: art.actions }
    }
    readonly property bool fallback: root.resolvedId !== root.wantedId
    readonly property var clips: {
        const art = root.current.actions
        return Object.assign({}, art, {
            sword: Object.assign({}, art.practice, { loopFrom: -1 }),
            blink: { loopFrom: -1, still: 1, frames: art.idle.frames.slice(1) }
        })
    }
}
