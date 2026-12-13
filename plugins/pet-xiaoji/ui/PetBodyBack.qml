import QtQuick

Item {
    id: root
    required property var pose
    readonly property bool ready: body.ready && ornament.ready
    readonly property bool failed: body.failed || ornament.failed
    x: root.pose.originX; y: root.pose.originY
    scale: root.pose.art.scale; transformOrigin: Item.TopLeft
    Accessible.ignored: true
    PetPaint { id: body; pose: root.pose; part: "body" }
    // 花簪绕随身挂点轻摆，其他门派原样使用躯干矩阵。
    Item {
        transform: Rotation {
            origin.x: root.pose.flower?.x ?? 0
            origin.y: root.pose.flower?.y ?? 0
            angle: root.pose.flower?.angle ?? 0
        }
        PetPaint { id: ornament; pose: root.pose; part: "ornament" }
    }
}
