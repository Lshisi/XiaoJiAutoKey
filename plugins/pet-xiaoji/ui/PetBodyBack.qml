import QtQuick

Item {
    id: root
    required property var pose
    readonly property bool ready: body.ready
    readonly property bool failed: body.failed
    x: root.pose.originX; y: root.pose.originY
    scale: root.pose.art.scale; transformOrigin: Item.TopLeft
    Accessible.ignored: true
    PetPaint { id: body; pose: root.pose; part: "body" }
}
