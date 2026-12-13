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
    // 头饰和飘带跟随身体，位于活动手臂后方，前景衣领由 PetBodyFront 绘制。
    PetPaint { id: ornament; pose: root.pose; part: "ornament" }
}
