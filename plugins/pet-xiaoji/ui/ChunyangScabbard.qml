import QtQuick
import "ChunyangData.js" as Art

Item {
    id: root
    required property var weapon
    required property color accent
    readonly property var mount: root.weapon.mount
    readonly property bool ready: sheath.status === Image.Ready
    readonly property bool failed: sheath.status === Image.Error
    anchors.fill: parent
    Accessible.ignored: true

    Item {
        x: root.mount.x; y: root.mount.y
        rotation: root.mount.angle * 180 / Math.PI
        transformOrigin: Item.TopLeft
        Item {
            transform: Scale { xScale: Art.weapon.scale * root.mount.depth; yScale: Art.weapon.scale }
            ChunyangLayer { id: sheath; part: "scabbard"; x: bounds[0]; y: bounds[1] }
        }
    }
    ChunyangSwordEffect { mark: root.weapon.mouth; motif: "mouth"; accent: root.accent }
}
