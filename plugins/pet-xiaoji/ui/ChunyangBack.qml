pragma ComponentBehavior: Bound
import QtQuick

Item {
    id: root
    required property var pose
    readonly property ChunyangPaint tipPaint: tip.status === Loader.Ready ? tip.item as ChunyangPaint : null
    readonly property bool ready: body.ready && ribbon.ready && tassel.ready
        && (!tip.active || (root.tipPaint !== null && root.tipPaint.ready))
    readonly property bool failed: body.failed || ribbon.failed || tassel.failed || tip.status === Loader.Error
        || (root.tipPaint !== null && root.tipPaint.failed)
    x: root.pose.originX; y: root.pose.originY
    scale: root.pose.art.scale; transformOrigin: Item.TopLeft
    Accessible.ignored: true
    // The desk covers these surfaces only where it actually exists, including during mouse travel.
    ChunyangPaint { id: body; pose: root.pose; part: "body" }
    Loader {
        id: tip
        z: -2
        active: !!root.pose.art.axes.ribbonTip
        sourceComponent: Component { ChunyangPaint { pose: root.pose; part: "ribbonTip" } }
    }
    ChunyangPaint { id: ribbon; pose: root.pose; part: "ribbon"; z: root.pose.art.id === "qixiu" ? -1 : 0 }
    ChunyangPaint { id: tassel; pose: root.pose; part: "tassel" }
}
