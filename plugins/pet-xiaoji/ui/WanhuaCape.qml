pragma ComponentBehavior: Bound
import QtQuick
import "PetRig.js" as Rig

// 领口与单侧/双侧披肩共用一张 112×98 贴图。沿原像素列弯折，花纹随面料走，领口胸扣保持固定；自由外端保厚防撕裂。
Item {
    id: cloth
    required property var art
    required property var cape
    readonly property var spec: cloth.art.cape ?? null
    readonly property var leftSpec: cloth.spec?.left ?? null
    readonly property var leftState: cloth.cape?.left ?? null
    // 第 0 段是固定领扣区（无左披风时覆盖 0..splitCol，有左披风时覆盖 leftEndCol..splitCol）。
    readonly property int leftStartCol: cloth.leftSpec?.startCol ?? 0
    readonly property int leftEndCol: cloth.leftSpec?.endCol ?? 0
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

    // 左披风（五毒、苍云、明教、霸刀、凌雪阁等双侧披风门派启用）。
    readonly property var leftTopEdge: cloth.leftSpec?.topEdge ?? []
    readonly property var leftHem: cloth.leftSpec?.hem ?? []
    readonly property real leftCenter: cloth.leftState?.center ?? (cloth.leftSpec?.center ?? 21)
    readonly property real leftKnotEnd: cloth.leftSpec?.knotEnd ?? 36
    readonly property real leftGripStart: cloth.leftSpec?.gripStart ?? 38
    readonly property real leftSpreadStart: cloth.leftSpec?.spreadStart ?? 22
    readonly property real leftSpreadEnd: cloth.leftSpec?.spreadEnd ?? 12
    readonly property real leftRiseStart: cloth.leftSpec?.riseStart ?? 20
    readonly property real leftRiseEnd: cloth.leftSpec?.riseEnd ?? 12
    readonly property real leftRiseScale: cloth.leftSpec?.riseScale ?? 0.94
    readonly property real leftSpreadScale: cloth.leftSpec?.spreadScale ?? 0.50
    readonly property real leftFoldStart: cloth.leftSpec?.foldStart ?? 34
    readonly property real leftFoldPeak: cloth.leftSpec?.foldPeak ?? 22
    readonly property real leftFoldFadeStart: cloth.leftSpec?.foldFadeStart ?? 18
    readonly property real leftFoldFadeEnd: cloth.leftSpec?.foldFadeEnd ?? 12
    readonly property color leftInkColor: cloth.leftSpec?.ink ?? cloth.inkColor
    readonly property color leftLiningInner: cloth.leftSpec?.liningInner ?? cloth.liningInner
    readonly property color leftLiningOuter: cloth.leftSpec?.liningOuter ?? cloth.liningOuter
    readonly property color leftTrimColor: cloth.leftSpec?.trim ?? cloth.trimColor
    readonly property real leftSupport: cloth.leftState?.contact ?? 0
    readonly property real leftKnot: cloth.leftState?.knot ?? 0
    readonly property real leftTail: cloth.leftState?.tail ?? 0
    readonly property real leftCurl: Rig.smooth(2.4, 9.5, cloth.leftSupport)
    readonly property real leftSpread: (.24 * cloth.leftTail + 1.3 * cloth.leftCurl) * cloth.leftSpreadScale

    // 只有肩缝之外的布角能向外张开，相邻两段使用同一个边界，转身时不露缝。
    function spreadAt(column: real): real {
        return cloth.spread * Rig.smooth(cloth.spreadStart, cloth.spreadEnd, column)
    }

    function leftSpreadAt(column: real): real {
        return cloth.leftSpread * Rig.smooth(cloth.leftSpreadStart, cloth.leftSpreadEnd, column)
    }

    // 左侧可翻折披风翼（仅双侧披风门派启用）。
    Repeater {
        model: cloth.leftSpec ? cloth.leftHem.length : 0
        Item {
            id: lBand
            required property int index
            readonly property real column: cloth.leftStartCol + 2 * lBand.index
            readonly property real span: 2
            readonly property real mid: lBand.column + 1
            readonly property real pin: cloth.leftTopEdge[lBand.index]
            readonly property real hemY: cloth.leftHem[lBand.index]
            readonly property real bandH: Math.max(4, lBand.hemY - lBand.pin)
            readonly property real grip: Rig.smooth(cloth.leftGripStart, cloth.leftCenter, lBand.mid)
            readonly property real freeEnd: Rig.smooth(cloth.leftCenter, cloth.leftSpreadEnd, lBand.mid)
            readonly property real lift: cloth.leftKnot * Rig.smooth(cloth.leftEndCol, cloth.leftKnotEnd, lBand.mid) * (1 - lBand.grip)
                                         + cloth.leftSupport * (lBand.grip - lBand.freeEnd) + cloth.leftTail * lBand.freeEnd
            readonly property real fold: cloth.leftCurl * Rig.smooth(cloth.leftFoldStart, cloth.leftFoldPeak, lBand.mid)
                                         * (5.0 - 3.2 * Rig.smooth(cloth.leftFoldFadeStart, cloth.leftFoldFadeEnd, lBand.mid))
            readonly property real rawRise: cloth.leftTail * cloth.leftRiseScale * Rig.smooth(cloth.leftRiseStart, cloth.leftRiseEnd, lBand.mid)
            readonly property real minVis: Math.min(lBand.bandH, Math.max(5.5, lBand.bandH * .58))
            readonly property real outerMask: Rig.smooth(cloth.leftEndCol, cloth.leftGripStart, lBand.mid)
            readonly property real rise: Math.max(lBand.rawRise, Math.max(0, lBand.lift - (lBand.bandH - lBand.minVis)) * lBand.outerMask)
            readonly property real stretch: Math.max(.44, Math.min(1, 1 - (lBand.lift - lBand.rise - lBand.fold * .75) / lBand.bandH))
            readonly property real overlap: lBand.index < cloth.leftHem.length - 1 ? .15 : 0
            readonly property real leftOut: cloth.leftSpreadAt(lBand.column)
            readonly property real rightOut: cloth.leftSpreadAt(lBand.column + lBand.span)
            x: lBand.column - lBand.leftOut
            width: lBand.span + lBand.overlap
            height: Math.max(lBand.pin - lBand.rise + lBand.minVis, lBand.hemY - lBand.lift)
            clip: true
            transform: Scale {
                xScale: 1 + (lBand.leftOut - lBand.rightOut) / lBand.span
            }

            PetLayer {
                art: cloth.art
                part: "collar"
                asynchronous: false
                x: -lBand.column
                y: lBand.pin * (1 - lBand.stretch) - lBand.rise
                width: 112
                height: 98 * lBand.stretch
            }
            Rectangle {
                visible: lBand.fold > .05
                y: lBand.height - lBand.fold
                width: lBand.width
                height: lBand.fold
                color: cloth.leftInkColor
                Rectangle {
                    id: lLining
                    width: lBand.width
                    height: Math.max(0, lBand.fold - 1.5)
                    color: lBand.mid > cloth.leftCenter ? cloth.leftLiningInner : cloth.leftLiningOuter
                    Rectangle {
                        width: lBand.width
                        height: Math.min(1.25, lLining.height)
                        color: cloth.leftTrimColor
                    }
                }
            }
        }
    }

    // 固定胸扣段 + 右侧可翻折披风裁片。
    Repeater {
        model: cloth.hem.length
        Item {
            id: band
            required property int index
            readonly property real column: band.index === 0 ? cloth.leftEndCol : (cloth.splitCol - 2) + 2 * band.index
            readonly property real span: band.index === 0 ? (cloth.splitCol - cloth.leftEndCol) : 2
            readonly property real mid: band.column + band.span / 2
            readonly property real pin: cloth.topEdge[band.index]
            readonly property real hemY: cloth.hem[band.index]
            readonly property real bandH: Math.max(4, band.hemY - band.pin)
            readonly property real grip: Rig.smooth(cloth.gripStart, cloth.center, band.mid)
            readonly property real freeEnd: Rig.smooth(cloth.center, cloth.spreadEnd, band.mid)
            readonly property real lift: band.index === 0 ? 0
                : cloth.knot * Rig.smooth(cloth.splitCol, cloth.knotEnd, band.mid) * (1 - band.grip)
                  + cloth.support * (band.grip - band.freeEnd) + cloth.tail * band.freeEnd
            // 翻起的长度从正面扣除，袖口旁的褶最深。外角逐渐变薄，露出内衬与滚边。
            readonly property real fold: band.index === 0 ? 0
                : cloth.curl * Rig.smooth(cloth.foldStart, cloth.foldPeak, band.mid)
                  * (5.6 - 3.6 * Rig.smooth(cloth.foldFadeStart, cloth.foldFadeEnd, band.mid))
            readonly property real rawRise: band.index === 0 ? 0
                : cloth.tail * cloth.riseScale * Rig.smooth(cloth.riseStart, cloth.riseEnd, band.mid)
            // 自由外缘最小保厚：细长外角随手臂整体抬起，绝不被底边裁薄撕裂。
            readonly property real minVis: Math.min(band.bandH, Math.max(5.5, band.bandH * .58))
            readonly property real outerMask: band.index === 0 ? 0 : Rig.smooth(cloth.splitCol, cloth.gripStart, band.mid)
            readonly property real rise: band.index === 0 ? 0
                : Math.max(band.rawRise, Math.max(0, band.lift - (band.bandH - band.minVis)) * band.outerMask)
            readonly property real stretch: band.index === 0 ? 1
                : Math.max(.44, Math.min(1, 1 - (band.lift - band.rise - band.fold * .75) / band.bandH))
            readonly property real overlap: band.index < cloth.hem.length - 1 ? .15 : 0
            x: band.column + (band.index === 0 ? 0 : cloth.spreadAt(band.column))
            width: band.span + band.overlap
            height: band.index === 0 ? band.hemY : Math.max(band.pin - band.rise + band.minVis, band.hemY - band.lift)
            clip: true
            transform: Scale {
                xScale: band.index === 0 ? 1 : (1 + (cloth.spreadAt(band.column + band.span) - cloth.spreadAt(band.column)) / band.span)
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
