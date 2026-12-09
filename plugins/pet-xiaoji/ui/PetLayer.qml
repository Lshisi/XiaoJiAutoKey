import QtQuick
import "ChunyangData.js" as Art

Image {
    id: root
    required property string part
    property var art: Art.rig
    readonly property var bounds: root.art.rects[root.part]
    readonly property bool vectorPaint: root.part === "sword" || root.part === "swordKnot" || root.part === "scabbard"
        || (root.art.vectorParts !== undefined && root.art.vectorParts.indexOf(root.part) >= 0)
    readonly property real density: Math.min(4, Math.max(2, Screen.devicePixelRatio))
    width: root.bounds[2]; height: root.bounds[3]
    source: Qt.resolvedUrl("../skins/" + root.art.id + "/hd/" + root.part + (root.vectorPaint ? ".svg" : ".png"))
    sourceSize: root.art.pixelArt
        ? Qt.size(root.art.sourceSizes[root.part][0], root.art.sourceSizes[root.part][1])
        : Qt.size(Math.ceil(root.bounds[2] * root.density), Math.ceil(root.bounds[3] * root.density))
    asynchronous: true
    smooth: !root.art.nearestNeighbor
    mipmap: root.smooth
    Accessible.ignored: true
}
