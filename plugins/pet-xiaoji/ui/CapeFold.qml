pragma ComponentBehavior: Bound
import QtQuick
import "PetRig.js" as Rig

// 通用单侧/双侧披肩翻折组件：领口与披肩共用 112×98 贴图，沿原像素列弯折并保留花纹与胸扣，外缘保厚且平滑上扬。
Item {
    id: cloth
    required property var art
    required property var cape
    readonly property var spec: cloth.art.cape ?? null
    readonly property var leftSpec: cloth.spec?.left ?? null
    readonly property var leftState: cloth.cape?.left ?? null
    readonly property bool hasLeftBand: !cloth.leftSpec && !!cloth.leftState
    readonly property int leftBandStart: 12
    readonly property int leftBandCount: 12
    // 第 0 段是固定领扣区（双侧披风覆盖 leftSpec.endCol..splitCol；单侧披风左侧围脖在 12..36 轻柔拱起，固定段覆盖 36..splitCol）。
    readonly property int leftStartCol: cloth.leftSpec?.startCol ?? 0
    readonly property int leftEndCol: cloth.leftSpec ? cloth.leftSpec.endCol : (cloth.hasLeftBand ? 36 : 0)
    readonly property int splitCol: cloth.spec?.splitCol ?? 51
    readonly property var topEdge: cloth.spec?.topEdge ?? []
    readonly property var hem: cloth.spec?.hem ?? []
    readonly property real center: cloth.cape?.center ?? (cloth.spec?.center ?? 80)
    readonly property real knotEnd: cloth.spec?.knotEnd ?? 66
    readonly property real gripStart: cloth.spec?.gripStart ?? 65
    readonly property real spreadStart: cloth.spec?.spreadStart ?? 78
    readonly property real spreadEnd: cloth.spec?.spreadEnd ?? 95
    readonly property real riseStart: cloth.spec?.riseStart ?? 81
    readonly property real riseEnd: cloth.spec?.riseEnd ?? 94
    readonly property real riseScale: cloth.spec?.riseScale ?? 1.0
    readonly property real spreadScale: cloth.spec?.spreadScale ?? 1.0
    readonly property real hemFloor: cloth.spec?.hemFloor ?? 52.5
    readonly property real maxRise: cloth.spec?.maxRise ?? 13.0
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
    readonly property real spread: (.28 * Math.min(cloth.tail, cloth.maxRise) + 1.5 * cloth.curl) * cloth.spreadScale

    // 左侧可翻折披风翼（双侧披风/披帛门派通过 cape.left 声明启用）。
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
    readonly property real leftHemFloor: cloth.leftSpec?.hemFloor ?? 53.0
    readonly property real leftMaxRise: cloth.leftSpec?.maxRise ?? 10.5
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
    readonly property real leftSpread: (.24 * Math.min(cloth.leftTail, cloth.leftMaxRise) + 1.3 * cloth.leftCurl) * cloth.leftSpreadScale
    readonly property real leftBandSpread: Math.max(0, cloth.leftSupport) * .26

    // 只有肩缝之外的布角能向外张开，相邻两段使用同一个边界，转身时不露缝。
    function spreadAt(column: real): real {
        return cloth.spread * Rig.smooth(cloth.spreadStart, cloth.spreadEnd, column)
    }

    function leftSpreadAt(column: real): real {
        return cloth.leftSpread * Rig.smooth(cloth.leftSpreadStart, cloth.leftSpreadEnd, column)
    }

    function leftBandSpreadAt(column: real): real {
        return cloth.leftBandSpread * Rig.smooth(28, 14, column)
    }

    // 单侧披风门派的左侧围脖/领带轻柔拱起（x=12..36），在 x=36 处权重归零并无缝衔接固定胸扣段。
    Repeater {
        model: cloth.hasLeftBand ? cloth.leftBandCount : 0
        Item {
            id: nBand
            required property int index
            readonly property real column: cloth.leftBandStart + 2 * nBand.index
            readonly property real span: 2
            readonly property real mid: nBand.column + 1
            readonly property real weight: Rig.smooth(36, 18, nBand.mid)
            readonly property real lift: Rig.clamp(cloth.leftTail * nBand.weight, -.4, 4.8)
            readonly property real rise: nBand.lift * .72
            readonly property real pin: 45 + Math.max(0, nBand.mid - 16) * .44
            readonly property real stretch: Math.max(.84, Math.min(1, 1 - (nBand.lift - nBand.rise) / 10.5))
            readonly property real leftOut: cloth.leftBandSpreadAt(nBand.column)
            readonly property real rightOut: cloth.leftBandSpreadAt(nBand.column + nBand.span)
            x: nBand.column - nBand.leftOut
            width: nBand.span + .15
            height: cloth.hem.length > 0 ? cloth.hem[0] : 98
            clip: true
            transform: Scale {
                xScale: 1 + (nBand.leftOut - nBand.rightOut) / nBand.span
            }

            PetLayer {
                art: cloth.art
                part: "collar"
                asynchronous: false
                x: -nBand.column
                y: nBand.pin * (1 - nBand.stretch) - nBand.rise
                width: 112
                height: 98 * nBand.stretch
            }
        }
    }

    // 左侧可翻折披风翼（仅声明 cape.left 的双侧门派启用）。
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
            readonly property real rawLift: cloth.leftKnot * Rig.smooth(cloth.leftEndCol, cloth.leftKnotEnd, lBand.mid) * (1 - lBand.grip)
                                            + cloth.leftSupport * (lBand.grip - lBand.freeEnd) + cloth.leftTail * lBand.freeEnd
            readonly property real lift: Math.min(lBand.rawLift, Math.max(0, lBand.hemY - cloth.leftHemFloor))
            readonly property real fold: cloth.leftCurl * Rig.smooth(cloth.leftFoldStart, cloth.leftFoldPeak, lBand.mid)
                                         * (5.0 - 3.2 * Rig.smooth(cloth.leftFoldFadeStart, cloth.leftFoldFadeEnd, lBand.mid))
            readonly property real rawRise: Math.min(cloth.leftTail, cloth.leftMaxRise) * cloth.leftRiseScale
                                            * Rig.smooth(cloth.leftRiseStart, cloth.leftRiseEnd, lBand.mid)
            readonly property real minVis: Math.min(lBand.bandH, Math.max(5.5, lBand.bandH * .58))
            readonly property real outerMask: Rig.smooth(cloth.leftEndCol, cloth.leftGripStart, lBand.mid)
            readonly property real rise: Math.min(cloth.leftMaxRise, Math.max(lBand.rawRise, Math.max(0, lBand.lift - (lBand.bandH - lBand.minVis)) * lBand.outerMask))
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
            readonly property real rawLift: band.index === 0 ? 0
                : cloth.knot * Rig.smooth(cloth.splitCol, cloth.knotEnd, band.mid) * (1 - band.grip)
                  + cloth.support * (band.grip - band.freeEnd) + cloth.tail * band.freeEnd
            readonly property real lift: band.index === 0 ? 0
                : Math.min(band.rawLift, Math.max(0, band.hemY - cloth.hemFloor))
            // 翻起的长度从正面扣除，袖口旁的褶最深。外角逐渐变薄，露出内衬与滚边。
            readonly property real fold: band.index === 0 ? 0
                : cloth.curl * Rig.smooth(cloth.foldStart, cloth.foldPeak, band.mid)
                  * (5.6 - 3.6 * Rig.smooth(cloth.foldFadeStart, cloth.foldFadeEnd, band.mid))
            readonly property real rawRise: band.index === 0 ? 0
                : Math.min(cloth.tail, cloth.maxRise) * cloth.riseScale * Rig.smooth(cloth.riseStart, cloth.riseEnd, band.mid)
            // 自由外缘最小保厚并限制最高抬幅，细长外角随手臂平顺上扬，既不撕裂也绝不突兀竖刺。
            readonly property real minVis: Math.min(band.bandH, Math.max(5.5, band.bandH * .58))
            readonly property real outerMask: band.index === 0 ? 0 : Rig.smooth(cloth.splitCol, cloth.gripStart, band.mid)
            readonly property real rise: band.index === 0 ? 0
                : Math.min(cloth.maxRise, Math.max(band.rawRise, Math.max(0, band.lift - (band.bandH - band.minVis)) * band.outerMask))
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
