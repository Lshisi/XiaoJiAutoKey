pragma ComponentBehavior: Bound
import QtQuick

// 沿原图的水平接缝弯曲穗子和飘带。相邻裁片共享边界，头饰、领扣与肩部都留在身体上。
Item {
    id: cloth
    required property var art
    required property string part
    required property var swing
    readonly property var bounds: cloth.art.silk ? cloth.art.silk[cloth.part] : [1, 98]
    readonly property int startRow: cloth.bounds[0]
    readonly property int length: cloth.bounds[1] - cloth.startRow
    readonly property int sections: cloth.part === "collar" ? 4 : 6

    // 同一条曲线上靠近接缝处先跟随身体，自由端取稍后到达的摆幅。
    function offsetAt(t: real): real {
        return 2 * t * (1 - t) * (cloth.swing?.bend ?? 0) + t * t * (cloth.swing?.tip ?? 0)
    }

    Repeater {
        model: cloth.sections + 1
        Item {
            id: strip
            required property int index
            readonly property real a: Math.max(0, strip.index - 1) / cloth.sections
            readonly property real b: strip.index / cloth.sections
            readonly property real row: strip.index === 0 ? 0 : cloth.startRow + Math.round(strip.a * cloth.length)
            readonly property real lift: cloth.swing?.lift ?? 0
            readonly property real shear: (cloth.offsetAt(strip.b) - strip.x) / strip.height
            readonly property real ratio: 1 - strip.lift * (strip.b * strip.b - strip.a * strip.a) / strip.height
            x: cloth.offsetAt(strip.a)
            y: strip.row - strip.lift * strip.a * strip.a
            width: 112
            height: cloth.startRow + Math.round(strip.b * cloth.length) - strip.row
            clip: true
            transform: Matrix4x4 {
                matrix: Qt.matrix4x4(1, strip.shear, 0, 0, 0, strip.ratio, 0, 0,
                                     0, 0, 1, 0, 0, 0, 0, 1)
            }
            PetLayer {
                art: cloth.art
                part: cloth.part
                asynchronous: false
                y: -strip.row
                width: 112
                height: 98
            }
        }
    }
}
