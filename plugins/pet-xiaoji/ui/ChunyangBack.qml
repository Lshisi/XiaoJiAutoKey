import QtQuick
import "ChunyangData.js" as Art

Item {
    id: root
    required property var pose
    readonly property bool ready: body.ready && ribbon.ready && tassel.ready
    readonly property bool failed: body.failed || ribbon.failed || tassel.failed
    x: root.pose.originX; y: root.pose.originY
    scale: Art.scale; transformOrigin: Item.TopLeft
    Accessible.ignored: true
    // The desk covers these surfaces only where it actually exists, including during mouse travel.
    ChunyangPaint { id: body; pose: root.pose; part: "body" }
    ChunyangPaint { id: ribbon; pose: root.pose; part: "ribbon" }
    ChunyangPaint { id: tassel; pose: root.pose; part: "tassel" }
}
