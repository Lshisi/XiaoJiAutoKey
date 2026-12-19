import QtQuick

// 只在素材变化时解码，父层决定等比绘制或按骨骼长度拉伸。
Item {
    id: root
    required property string asset
    property bool stretch: false
    property var sheet: null
    property real progress: 0
    readonly property var parts: root.asset.split(":")
    readonly property int columns: root.sheet?.columns ?? 1
    readonly property int rows: root.sheet?.rows ?? 1
    // 先在当前景的帧段内取样，再换算为整张图集中的格号。
    readonly property int frameIndex: root.sheet ? (root.sheet.first ?? 0)
        + Math.min(root.sheet.count - 1, Math.floor(root.progress * root.sheet.count)) : 0
    // 每个绘制实例只在换图时解码，播放时在单帧裁剪区内平移画布，保持每格的宽高比。
    Item {
        id: viewport
        readonly property real cellWidth: Number(root.parts[0]) / root.columns
        readonly property real cellHeight: Number(root.parts[1]) / root.rows
        readonly property real side: Math.max(cellWidth, cellHeight)
        width: root.stretch ? root.width : root.width * cellWidth / side
        height: root.stretch ? root.height : root.height * cellHeight / side
        anchors.centerIn: parent
        clip: !!root.sheet
        Canvas {
            id: pixels
            width: Number(root.parts[0])
            height: Number(root.parts[1])
            x: -(root.frameIndex % root.columns) * viewport.width
            y: -Math.floor(root.frameIndex / root.columns) * viewport.height
            smooth: false
            transform: Scale {
                xScale: viewport.width / viewport.cellWidth
                yScale: viewport.height / viewport.cellHeight
            }
            // 像素正文在上传和读取时已校验。直接解码字符，避免为大图集的每个通道分配子串。
            onPaint: {
                const ctx = getContext("2d")
                const image = ctx.createImageData(width, height)
                const bytes = image.data
                const hex = root.parts[2]
                for (let i = 0, j = 0, length = bytes.length; i < length; ++i) {
                    const hi = hex.charCodeAt(j++)
                    const lo = hex.charCodeAt(j++)
                    bytes[i] = ((hi <= 57 ? hi - 48 : (hi | 32) - 87) << 4)
                        | (lo <= 57 ? lo - 48 : (lo | 32) - 87)
                }
                ctx.putImageData(image, 0, 0, 0, 0, width, height)
            }
        }
    }
    onAssetChanged: pixels.requestPaint()
}
