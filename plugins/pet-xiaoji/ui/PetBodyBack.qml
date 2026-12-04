pragma ComponentBehavior: Bound
import QtQuick

Item {
    id: root
    required property var pose
    readonly property PetPaint ribbonPaint: ribbon.status === Loader.Ready ? ribbon.item as PetPaint : null
    readonly property PetPaint tasselPaint: tassel.status === Loader.Ready ? tassel.item as PetPaint : null
    readonly property bool ready: body.ready
        && (!tassel.active || (root.tasselPaint !== null && root.tasselPaint.ready))
        && (!ribbon.active || (root.ribbonPaint !== null && root.ribbonPaint.ready))
    readonly property bool failed: body.failed || tassel.status === Loader.Error || ribbon.status === Loader.Error
        || (root.tasselPaint !== null && root.tasselPaint.failed)
        || (root.ribbonPaint !== null && root.ribbonPaint.failed)
    x: root.pose.originX; y: root.pose.originY
    scale: root.pose.art.scale; transformOrigin: Item.TopLeft
    Accessible.ignored: true
    // The desk covers these surfaces only where it actually exists, including during mouse travel.
    PetPaint { id: body; pose: root.pose; part: "body" }
    Loader {
        id: ribbon
        active: !!root.pose.art.rects.ribbon
        z: root.pose.art.ribbonBehindBody ? -1 : 0
        sourceComponent: Component { PetPaint { pose: root.pose; part: "ribbon" } }
    }
    Loader {
        id: tassel
        active: !!root.pose.art.rects.tassel
        sourceComponent: Component { PetPaint { pose: root.pose; part: "tassel" } }
    }
}
