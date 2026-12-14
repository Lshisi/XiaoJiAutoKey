pragma ComponentBehavior: Bound
import QtQuick
import "PetRig.js" as Rig

// 领口与右侧披肩/袈裟共用一张 112×98 贴图。沿原像素列弯折，花纹随面料走，领口和肩缝保持固定。
Item {
    id: cloth
    required property var art
    required property var cape
    readonly property var spec: cloth.art.cape ?? null
    // 第 0 段是左侧领带/佛珠，此后每两列取一次原画上缘和下摆，保留不同垂长；未配置 spec 时沿用万花默认参数。
    readonly property int splitCol: cloth.spec?.splitCol ?? 51
    readonly property var topEdge: cloth.spec?.topEdge
        ?? [44, 53, 53, 52, 52, 51, 51, 50, 49, 48, 47, 46, 45, 44, 43, 42, 42, 42, 48, 51, 54, 55, 57]
    readonly property var hem: cloth.spec?.hem
        ?? [61, 61, 63, 65, 65, 69, 72, 73, 74, 74, 74, 74, 74, 72, 71, 69, 67, 67, 68, 68, 68, 68, 68]
    readonly property real center: cloth.cape?.center ?? (cloth.spec?.center ?? 83)
    readonly property real knotEnd: cloth.spec?.knotEnd ?? 66
    readonly property real gripStart: cloth.spec?.gripStart ?? 65
    readonly property real spreadStart: cloth.spec?.spreadStart ?? 78
    readonly property real spreadEnd: cloth.spec?.spreadEnd ?? 95
    readonly property real riseStart: cloth.spec?.riseStart ?? 81
    readonly property real riseEnd: cloth.spec?.riseEnd ?? 94
    readonly property real riseScale: cloth.spec?.riseScale ?? 1.0
    readonly property real spreadScale: cloth.spec?.spreadScale ?? 1.0
    readonly property real foldStart: cloth.spec?.foldStart ?? 70
    readonly property real foldPeak: cloth.spec?.foldPeak ?? 82
    readonly property real foldFadeStart: cloth.spec?.foldFadeStart ?? 86
    readonly property real foldFadeEnd: cloth.spec?.foldFadeEnd ?? 94
    readonly property color inkColor: cloth.spec?.ink ?? "#23091f"
    readonly property color liningInner: cloth.spec?.liningInner ?? "#572b50"
    readonly property color liningOuter: cloth.spec?.liningOuter ?? "#754366"
    readonly property color trimColor: cloth.spec?.trim ?? "#efb9b4"
    readonly property real support: cloth.cape?.contact ?? 0
    readonly property real knot: cloth.cape?.knot ?? 0
    readonly property real tail: cloth.cape?.tail ?? 0
    readonly property real curl: Rig.smooth(2.8, 11, cloth.support)
    readonly property real spread: (.28 * cloth.tail + 1.5 * cloth.curl) * cloth.spreadScale

    // 只有肩缝之外的布角能向外张开，相邻两段使用同一个边界，转身时不露缝。
    function spreadAt(column: real): real {
        return cloth.spread * Rig.smooth(cloth.spreadStart, cloth.spreadEnd, column)
    }

    Repeater {
        model: cloth.hem.length
        Item {
            id: band
            required property int index
            readonly property real column: band.index === 0 ? 0 : (cloth.splitCol - 2) + 2 * band.index
            readonly property real span: band.index === 0 ? cloth.splitCol : 2
            readonly property real mid: band.column + band.span / 2
            readonly property real pin: cloth.topEdge[band.index]
            readonly property real hemY: cloth.hem[band.index]
            readonly property real grip: Rig.smooth(cloth.gripStart, cloth.center, band.mid)
            readonly property real freeEnd: Rig.smooth(cloth.center, cloth.spreadEnd, band.mid)
            readonly property real rise: cloth.tail * cloth.riseScale * Rig.smooth(cloth.riseStart, cloth.riseEnd, band.mid)
            readonly property real lift: cloth.knot * Rig.smooth(cloth.splitCol, cloth.knotEnd, band.mid) * (1 - band.grip)
                                         + cloth.support * (band.grip - band.freeEnd) + cloth.tail * band.freeEnd
            // 翻起的长度从正面扣除，袖口旁的褶最深。外角逐渐变薄，露出内衬与滚边。
            readonly property real fold: cloth.curl * Rig.smooth(cloth.foldStart, cloth.foldPeak, band.mid)
                                         * (5.6 - 3.6 * Rig.smooth(cloth.foldFadeStart, cloth.foldFadeEnd, band.mid))
            readonly property real stretch: 1 - (band.lift - band.rise - band.fold * .75) / Math.max(4, band.hemY - band.pin)
            readonly property real overlap: band.index < cloth.hem.length - 1 ? .15 : 0
            x: band.column + cloth.spreadAt(band.column)
            width: band.span + band.overlap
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
                color: cloth.inkColor
                Rectangle {
                    id: lining
                    width: band.width
                    height: Math.max(0, band.fold - 1.6)
                    color: band.mid < cloth.center ? cloth.liningInner : cloth.liningOuter
                    Rectangle {
                        width: band.width
                        height: Math.min(1.35, lining.height)
                        color: cloth.trimColor
                    }
                }
            }
        }
    }
}
