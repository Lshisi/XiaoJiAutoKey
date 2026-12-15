pragma ComponentBehavior: Bound
import QtQuick

Item {
    id: root
    required property var pose
    required property string part
    // 分片衣饰沿用身体矩阵与原图加载状态，接管绘制后隐藏整图。
    property bool drawLayer: true
    readonly property var swing: root.pose.silk ? root.pose.silk[root.part] : null
    readonly property var rect: root.pose.art.rects[root.part]
    readonly property var m: root.pose.plate.matrix
    // 头饰在球面侧转时随头部略多移一层视差；衣领贴合躯干边缘，与圆身共用原点避免错位穿模。
    readonly property real parallaxX: (root.part === "ornament" ? 2.6 : 0)
        * (root.pose.plate.turnSin ?? 0) * root.pose.art.unit
    readonly property bool ready: paint.status === Image.Ready
    readonly property bool failed: paint.status === Image.Error
    transform: Matrix4x4 {
        matrix: Qt.matrix4x4(root.m[0], root.m[2], 0, root.m[4] + root.m[0] * root.parallaxX,
                             root.m[1], root.m[3], 0, root.m[5] + root.m[1] * root.parallaxX,
                             0, 0, 1, 0, 0, 0, 0, 1)
    }
    Accessible.ignored: true

    PetLayer {
        id: paint
        visible: root.drawLayer && (ribbon.status !== Loader.Ready || !ribbon.visible)
        art: root.pose.art
        part: root.part
        x: root.rect[0]; y: root.rect[1]
    }
    // 原图加载好才挂接垂饰。无摆幅时显示整图，不为静止状态逐段绘制。
    Loader {
        id: ribbon
        active: root.ready && !!root.swing
        visible: root.drawLayer && !!root.swing && (Math.abs(root.swing.tip) > .02 || Math.abs(root.swing.bend) > .02
                                  || root.swing.lift > .02)
        x: root.rect[0]
        y: root.rect[1]
        scale: root.pose.art.unit
        transformOrigin: Item.TopLeft
        sourceComponent: Component {
            PetSilk { art: root.pose.art; part: root.part; swing: root.swing }
        }
    }
}
