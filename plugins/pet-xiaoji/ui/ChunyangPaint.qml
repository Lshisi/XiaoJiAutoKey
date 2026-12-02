import QtQuick
import "ChunyangData.js" as Art

Item {
    id: root
    required property var pose
    required property string part
    readonly property var rect: Art.rects[root.part]
    readonly property var m: root.part === "ribbon" || root.part === "tassel" ? root.pose.cloth[root.part] : root.pose.plate.matrix
    readonly property bool ready: paint.status === Image.Ready
    readonly property bool failed: paint.status === Image.Error
    transform: Matrix4x4 {
        matrix: Qt.matrix4x4(root.m[0], root.m[2], 0, root.m[4], root.m[1], root.m[3], 0, root.m[5],
                             0, 0, 1, 0, 0, 0, 0, 1)
    }
    Accessible.ignored: true

    ChunyangLayer {
        id: paint
        part: root.part
        x: root.rect[0]; y: root.rect[1]
    }
}
