import QtQuick
import "ChunyangData.js" as Art

Image {
    id: root
    required property string part
    readonly property var bounds: Art.rects[root.part]
    readonly property bool vectorPaint: root.part === "eyesOpen" || root.part === "eyeWash" || root.part === "sword" || root.part === "swordKnot" || root.part === "scabbard"
    readonly property real density: Math.min(4, Math.max(2, Screen.devicePixelRatio))
    width: root.bounds[2]; height: root.bounds[3]
    source: Qt.resolvedUrl("../skins/chunyang/hd/" + root.part + (root.vectorPaint ? ".svg" : ".png"))
    sourceSize: Qt.size(Math.ceil(root.bounds[2] * root.density), Math.ceil(root.bounds[3] * root.density))
    asynchronous: true
    smooth: true
    mipmap: true
    Accessible.ignored: true
}
