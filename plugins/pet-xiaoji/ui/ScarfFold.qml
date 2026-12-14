pragma ComponentBehavior: Bound
import QtQuick
import "PetRig.js" as Rig

// 纯阳细围巾与七秀领带在抬臂时轻柔上托：细带保持完整厚度仅小幅拱起，七秀左侧垂结顺势轻折，不拉裂像素。
Item {
    id: cloth
    required property var art
    required property var scarf
    property var silk: null
    readonly property var spec: cloth.art.scarf ?? null
    readonly property bool isQixiu: cloth.art.id === "qixiu"
    readonly property bool leftBowFold: cloth.spec?.leftBowFold ?? cloth.isQixiu
    readonly property bool hasTassel: cloth.spec?.hasTassel ?? !cloth.isQixiu
    readonly property var leftData: cloth.scarf?.left ?? null
    readonly property var rightData: cloth.scarf?.right ?? null
    readonly property real leftSupport: cloth.leftData?.contact ?? 0
    readonly property real leftTail: cloth.leftData?.tail ?? 0
    readonly property real leftCenter: Math.max(cloth.leftStartCol + 4, cloth.leftData?.center ?? 22)
    readonly property real leftCurl: Rig.smooth(1.0, 4.2, cloth.leftSupport)
    readonly property real rightTail: cloth.rightData?.tail ?? 0

    readonly property color inkColor: cloth.spec?.ink ?? "#3f0209"
    readonly property color liningInner: cloth.spec?.liningInner ?? "#a62b46"
    readonly property color liningOuter: cloth.spec?.liningOuter ?? "#cc425e"
    readonly property color trimColor: cloth.spec?.trim ?? "#f6a4b5"

    readonly property int leftStartCol: cloth.spec?.leftStartCol ?? (cloth.isQixiu ? 16 : 14)
    readonly property var leftTopEdge: cloth.spec?.leftTopEdge ?? (cloth.isQixiu
        ? [47, 47, 47, 48, 49, 51, 51, 51, 50, 50, 51, 53, 54, 53, 53, 53, 53, 53]
        : [45, 45, 45, 45, 48, 49, 50, 51, 52, 53, 54, 54, 55, 56, 56, 56, 56])
    readonly property var leftHem: cloth.spec?.leftHem ?? (cloth.isQixiu
        ? [53, 53, 56, 56, 73, 83, 83, 83, 83, 82, 75, 74, 77, 76, 75, 74, 68, 68]
        : [52, 53, 55, 59, 59, 60, 62, 63, 63, 65, 65, 66, 66, 66, 66, 65, 65])
    readonly property int centerCol: cloth.spec?.centerCol ?? (cloth.isQixiu ? 52 : 48)
    readonly property int centerSpan: cloth.spec?.centerSpan ?? (cloth.isQixiu ? 4 : 14)
    readonly property int rightStartCol: cloth.spec?.rightStartCol ?? (cloth.isQixiu ? 56 : 62)
    readonly property var rightTopEdge: cloth.spec?.rightTopEdge ?? (cloth.isQixiu
        ? [55, 54, 54, 53, 53, 52, 52, 51, 50, 49, 48, 47, 47, 47]
        : [54, 53, 52, 50, 49, 49, 48, 47, 46, 45, 45, 49, 49])
    readonly property var rightHem: cloth.spec?.rightHem ?? (cloth.isQixiu
        ? [61, 61, 60, 59, 59, 58, 58, 57, 57, 57, 56, 55, 54, 54]
        : [60, 60, 60, 60, 60, 60, 59, 58, 58, 58, 57, 56, 56])
    readonly property int rightEndCol: cloth.rightStartCol + 2 * cloth.rightHem.length
    readonly property real leftBandMaxLift: cloth.spec?.leftBandMaxLift ?? 2.2
    readonly property real rightBandMaxLift: cloth.spec?.rightBandMaxLift ?? 2.2

    // 左翼：纯阳细围巾轻柔上拱（<=2.2px），七秀左结下摆轻幅翻折（<=4.4px）。
    Repeater {
        model: cloth.leftHem.length
        Item {
            id: lBand
            required property int index
            readonly property real column: cloth.leftStartCol + 2 * lBand.index
            readonly property real mid: lBand.column + 1
            readonly property real pin: cloth.leftTopEdge[lBand.index]
            readonly property real hemY: cloth.leftHem[lBand.index]
            readonly property bool bowTail: cloth.leftBowFold && lBand.hemY >= 70
            readonly property real bandHeight: Math.max(6, lBand.hemY - lBand.pin)
            readonly property real weight: Rig.smooth(cloth.centerCol - 2, cloth.leftStartCol + 2, lBand.mid)
            readonly property real lift: Rig.clamp((lBand.bowTail ? cloth.leftSupport : cloth.leftTail * .55) * lBand.weight,
                                                   -.4, lBand.bowTail ? Math.max(4.4, cloth.leftBandMaxLift) : cloth.leftBandMaxLift)
            readonly property real rise: lBand.bowTail ? 0 : lBand.lift * .78
            readonly property real fold: lBand.bowTail
                ? cloth.leftCurl * Rig.smooth(44, 28, lBand.mid) * (2.2 - 1.0 * Rig.smooth(26, 20, lBand.mid))
                : 0
            readonly property real stretch: Math.max(.82, 1 - (lBand.lift - lBand.rise - lBand.fold * .5) / lBand.bandHeight)
            x: lBand.column
            width: 2
            height: Math.max(lBand.pin + 5, lBand.hemY - lBand.lift)
            clip: true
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
                visible: lBand.fold > .15
                y: lBand.height - lBand.fold
                width: lBand.width
                height: lBand.fold
                color: cloth.inkColor
                Rectangle {
                    id: lLining
                    width: lBand.width
                    height: Math.max(0, lBand.fold - 1.1)
                    color: lBand.mid > cloth.leftCenter ? cloth.liningInner : cloth.liningOuter
                    Rectangle {
                        width: lBand.width
                        height: Math.min(.9, lLining.height)
                        color: cloth.trimColor
                    }
                }
            }
        }
    }

    // 胸前中段：纯阳固定太极扣并保留穗子摆动，七秀固定中缝。
    Item {
        x: cloth.centerCol
        width: cloth.centerSpan
        height: cloth.hasTassel ? 68 : 98
        clip: true
        PetLayer {
            art: cloth.art
            part: "collar"
            asynchronous: false
            x: -cloth.centerCol
            width: 112
            height: 98
        }
    }
    Repeater {
        model: cloth.hasTassel ? 4 : 0
        Item {
            id: tasselStrip
            required property int index
            readonly property real a: tasselStrip.index / 4
            readonly property real b: (tasselStrip.index + 1) / 4
            readonly property real bend: cloth.silk?.bend ?? 0
            readonly property real tip: cloth.silk?.tip ?? 0
            readonly property real lift: cloth.silk?.lift ?? 0
            readonly property real x0: 2 * tasselStrip.a * (1 - tasselStrip.a) * tasselStrip.bend
                                       + tasselStrip.a * tasselStrip.a * tasselStrip.tip
            readonly property real x1: 2 * tasselStrip.b * (1 - tasselStrip.b) * tasselStrip.bend
                                       + tasselStrip.b * tasselStrip.b * tasselStrip.tip
            readonly property real row: 68 + Math.round(tasselStrip.a * 16)
            readonly property real rowEnd: 68 + Math.round(tasselStrip.b * 16)
            x: cloth.centerCol + tasselStrip.x0
            y: tasselStrip.row - tasselStrip.lift * tasselStrip.a * tasselStrip.a
            width: cloth.centerSpan
            height: Math.max(1, tasselStrip.rowEnd - tasselStrip.row)
            clip: true
            transform: Matrix4x4 {
                matrix: Qt.matrix4x4(1, (tasselStrip.x1 - tasselStrip.x0) / tasselStrip.height, 0, 0,
                                     0, 1 - tasselStrip.lift * (tasselStrip.b * tasselStrip.b - tasselStrip.a * tasselStrip.a) / tasselStrip.height, 0, 0,
                                     0, 0, 1, 0, 0, 0, 0, 1)
            }
            PetLayer {
                art: cloth.art
                part: "collar"
                asynchronous: false
                x: -cloth.centerCol
                y: -tasselStrip.row
                width: 112
                height: 98
            }
        }
    }

    // 右翼：纯阳与七秀右侧细带均只作轻柔拱起（<=2.2px），保持完整轮廓不锯齿。
    Repeater {
        model: cloth.rightHem.length
        Item {
            id: rBand
            required property int index
            readonly property real column: cloth.rightStartCol + 2 * rBand.index
            readonly property real mid: rBand.column + 1
            readonly property real pin: cloth.rightTopEdge[rBand.index]
            readonly property real hemY: cloth.rightHem[rBand.index]
            readonly property real bandHeight: Math.max(6, rBand.hemY - rBand.pin)
            readonly property real weight: Rig.smooth(cloth.rightStartCol + 2, cloth.rightEndCol - 2, rBand.mid)
            readonly property real lift: Rig.clamp(cloth.rightTail * .55 * rBand.weight, -.4, cloth.rightBandMaxLift)
            readonly property real rise: rBand.lift * .78
            readonly property real stretch: Math.max(.85, 1 - (rBand.lift - rBand.rise) / rBand.bandHeight)
            x: rBand.column
            width: 2
            height: Math.max(rBand.pin + 5, rBand.hemY - rBand.lift)
            clip: true
            PetLayer {
                art: cloth.art
                part: "collar"
                asynchronous: false
                x: -rBand.column
                y: rBand.pin * (1 - rBand.stretch) - rBand.rise
                width: 112
                height: 98 * rBand.stretch
            }
        }
    }
}
