pragma ComponentBehavior: Bound
import QtQuick
import "PetRig.js" as Rig

// 万花领口和披肩共用一张 112×98 贴图。沿原像素列弯折，花纹随面料走，领口和肩缝保持固定。
Item {
    id: cloth
    required property var art
    required property var cape
    // 第 0 段是左侧系带，此后每两列取一次原画上缘和下摆，保留花结与外角不同的垂长。
    readonly property var topEdge: [44, 53, 53, 52, 52, 51, 51, 50, 49, 48, 47, 46, 45, 44, 43, 42, 42, 42, 48, 51, 54, 55, 57]
    readonly property var hem: [61, 61, 63, 65, 65, 69, 72, 73, 74, 74, 74, 74, 74, 72, 71, 69, 67, 67, 68, 68, 68, 68, 68]
    readonly property real center: cloth.cape?.center ?? 83
    readonly property real support: cloth.cape?.contact ?? 0
    readonly property real knot: cloth.cape?.knot ?? 0
    readonly property real tail: cloth.cape?.tail ?? 0
    readonly property real curl: Rig.smooth(2.8, 11, cloth.support)
    readonly property real spread: .28 * cloth.tail + 1.5 * cloth.curl

    // 只有肩缝之外的布角能向外张开，相邻两段使用同一个边界，转身时不露缝。
    function spreadAt(column: real): real {
        return cloth.spread * Rig.smooth(78, 95, column)
    }

    Repeater {
        model: cloth.hem.length
        Item {
            id: band
            required property int index
            readonly property real column: band.index === 0 ? 0 : 49 + 2 * band.index
            readonly property real span: band.index === 0 ? 51 : 2
            readonly property real mid: band.column + band.span / 2
            readonly property real pin: cloth.topEdge[band.index]
            readonly property real hemY: cloth.hem[band.index]
            readonly property real grip: Rig.smooth(65, cloth.center, band.mid)
            readonly property real freeEnd: Rig.smooth(cloth.center, 95, band.mid)
            readonly property real rise: cloth.tail * Rig.smooth(81, 94, band.mid)
            readonly property real lift: cloth.knot * Rig.smooth(51, 66, band.mid) * (1 - band.grip)
                                         + cloth.support * (band.grip - band.freeEnd) + cloth.tail * band.freeEnd
            // 翻起的长度从正面扣除，袖口旁的褶最深。外角逐渐变薄，露出暗紫内衬和粉色滚边。
            readonly property real fold: cloth.curl * Rig.smooth(70, 82, band.mid)
                                         * (5.6 - 3.6 * Rig.smooth(86, 94, band.mid))
            readonly property real stretch: 1 - (band.lift - band.rise - band.fold * .75) / (band.hemY - band.pin)
            x: band.column + cloth.spreadAt(band.column)
            width: band.span
            height: band.hemY - band.lift
            clip: true
            transform: Scale {
                xScale: 1 + (cloth.spreadAt(band.column + band.span) - cloth.spreadAt(band.column)) / band.span
            }

            // 全部裁片共用原贴图缓存。只改变显示变换和裁剪范围，动作过程中不重新读图。
            PetLayer {
                art: cloth.art
                part: "collar"
                asynchronous: false
                x: -band.column
                y: band.pin * (1 - band.stretch) - band.rise
                width: 112
                height: 98 * band.stretch
            }
            Rectangle {
                visible: band.fold > .05
                y: band.height - band.fold
                width: band.width
                height: band.fold
                color: "#23091f"
                Rectangle {
                    id: lining
                    width: band.width
                    height: Math.max(0, band.fold - 1.6)
                    color: band.mid < cloth.center ? "#572b50" : "#754366"
                    Rectangle {
                        width: band.width
                        height: Math.min(1.35, lining.height)
                        color: "#efb9b4"
                    }
                }
            }
        }
    }
}
