import QtQuick
import "ChunyangData.js" as Art

Image {
    id: root
    required property string part
    property var art: Art.rig
    readonly property var bounds: root.art.rects[root.part]
    readonly property var srcSize: root.art.sourceSizes ? root.art.sourceSizes[root.part] : null
    width: root.bounds[2]; height: root.bounds[3]
    source: Qt.resolvedUrl("../skins/" + root.art.id + "/hd/" + root.part + ".png")
    sourceSize: root.srcSize
        ? Qt.size(root.srcSize[0], root.srcSize[1])
        : Qt.size(Math.ceil(root.bounds[2]), Math.ceil(root.bounds[3]))
    asynchronous: true
    smooth: false
    mipmap: false
    Accessible.ignored: true
}
