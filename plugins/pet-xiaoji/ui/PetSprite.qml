pragma ComponentBehavior: Bound
import QtQuick

Item {
    id: root
    required property PetSkin skin
    property string action: "idle"
    property int interactionId: 0
    property bool active: true
    property bool motionEnabled: true
    property int frameIndex: 0
    property bool finished: false
    property bool initialized: false
    property real elapsed: 0
    property Image front: null
    property int displayedRow: 0
    property int displayedColumn: 0
    property point registration: Qt.point(0, 0)
    property real breath: 0
    readonly property var actionData: root.skin.clips[root.action] || root.skin.clips.idle
    readonly property var sheet: root.actionData.sheet ? root.skin.current.sheets[root.actionData.sheet] : root.skin.current
    readonly property Image requestedAtlas: base
    readonly property real frameScale: Math.min(root.width / root.sheet.frameWidth, root.height / root.sheet.frameHeight)
    readonly property real cellWidth: root.sheet.frameWidth * root.frameScale
    readonly property real cellHeight: root.sheet.frameHeight * root.frameScale
    readonly property var frameEnds: {
        let end = 0
        return root.actionData.frames.map(frame => end += frame.duration)
    }
    readonly property int duration: root.frameEnds[root.frameEnds.length - 1]
    readonly property int loopStart: root.actionData.loopFrom > 0 ? root.frameEnds[root.actionData.loopFrom - 1] : 0
    readonly property int shownIndex: root.motionEnabled ? Math.min(root.frameIndex, root.frameEnds.length - 1) : (root.actionData.still || 0)
    readonly property var frame: root.actionData.frames[root.shownIndex]
    readonly property var nextFrame: root.actionData.frames[Math.min(root.shownIndex + 1, root.frameEnds.length - 1)]
    readonly property real phase: root.actionData.posed && root.motionEnabled
        ? Math.max(0, Math.min(1, 1 - (root.frameEnds[root.shownIndex] - root.elapsed) / root.frame.duration)) : 0
    readonly property real blend: root.phase * root.phase * (3 - 2 * root.phase)
    readonly property real tilt: (root.frame.tilt || 0) * (1 - root.blend) + (root.nextFrame.tilt || 0) * root.blend
    readonly property real squash: root.breath + (root.frame.squash || 0) * (1 - root.blend) + (root.nextFrame.squash || 0) * root.blend
    readonly property real lift: (root.frame.lift || 0) + (root.frame.arc || 0) * 4 * root.phase * (1 - root.phase)
    readonly property bool failed: root.requestedAtlas.status === Image.Error
    readonly property bool ready: root.requestedAtlas.status === Image.Ready
    readonly property bool playing: root.ready && root.active && root.visible && !root.finished && root.actionData.frames.length > 1
    signal animationFinished(string action, int interactionId)
    implicitWidth: 96
    implicitHeight: 96
    Accessible.ignored: true

    function selectClip() {
        root.frameIndex = 0
        root.elapsed = 0
        root.finished = false
        root.present()
        if (reducedHold.running) reducedHold.restart()
    }
    function present() {
        if (!root.ready) return
        root.displayedRow = root.frame.row
        root.displayedColumn = root.frame.column
        const index = root.displayedRow * root.sheet.columns + root.displayedColumn
        const shiftY = root.sheet.footlines ? root.skin.current.groundY - root.sheet.footlines[index] : 0
        root.registration = Qt.point((root.sheet.offsetX || 0) / root.sheet.frameWidth, shiftY / root.sheet.frameHeight)
        root.front = root.requestedAtlas
    }
    function complete() {
        root.finished = true
        root.animationFinished(root.action, root.interactionId)
    }
    function advance(delta) {
        let next = root.elapsed + delta
        if (next >= root.duration) {
            if (root.actionData.loopFrom < 0) {
                root.frameIndex = root.frameEnds.length - 1
                root.elapsed = root.duration
                root.complete()
                return
            }
            next = root.loopStart + (next - root.duration) % (root.duration - root.loopStart)
        }
        if (next >= root.frameEnds[root.frameIndex] || next < root.elapsed)
            root.frameIndex = root.frameEnds.findIndex(end => next < end)
        root.elapsed = next
    }
    onActionDataChanged: if (root.initialized) root.selectClip()
    onInteractionIdChanged: if (root.initialized) root.selectClip()
    onMotionEnabledChanged: if (root.initialized) root.selectClip()
    onFrameChanged: if (root.initialized) root.present()
    onReadyChanged: if (root.initialized) root.present()
    Component.onCompleted: {
        root.initialized = true
        root.selectClip()
    }
    component Atlas: Image {
        id: layer
        required property var sheet
        x: -root.displayedColumn * root.cellWidth
        y: -root.displayedRow * root.cellHeight
        width: root.cellWidth * sheet.columns
        height: root.cellHeight * sheet.rows
        visible: root.front === layer
        source: root.active || root.requestedAtlas === layer || root.front === layer ? sheet.source : ""
        sourceSize: Qt.size(sheet.frameWidth * sheet.columns, sheet.frameHeight * sheet.rows)
        asynchronous: true
        smooth: true
        mipmap: true
    }
    Item {
        anchors.fill: parent
        clip: true
        transform: [
            Translate { x: root.registration.x * root.cellWidth; y: root.registration.y * root.cellHeight },
            Scale {
                origin.x: root.width * 0.5; origin.y: root.height * 0.94
                xScale: 1 + root.squash * 0.3; yScale: 1 - root.squash
            },
            Rotation { origin.x: root.width * 0.5; origin.y: root.height * 0.94; angle: root.tilt },
            Translate { y: -root.lift * root.frameScale }
        ]
        Item {
            x: (root.width - width) / 2
            y: (root.height - height) * root.skin.current.groundY / root.sheet.frameHeight
            width: root.cellWidth
            height: root.cellHeight
            clip: true
            Atlas { id: base; sheet: root.skin.current }
        }
    }
    PetSleepMarks {
        anchors.fill: parent
        sleeping: root.action === "sleep"
        active: root.active && root.visible
        motionEnabled: root.motionEnabled
    }
    SequentialAnimation {
        running: root.ready && root.active && root.visible && root.motionEnabled
            && (root.action === "idle" || root.action === "sleep" || root.action === "rest")
        loops: Animation.Infinite
        onRunningChanged: if (!running) root.breath = 0
        NumberAnimation { target: root; property: "breath"; from: 0; to: root.action === "sleep" ? 0.035 : 0.015; duration: 1500; easing.type: Easing.InOutSine }
        NumberAnimation { target: root; property: "breath"; to: 0; duration: 1500; easing.type: Easing.InOutSine }
    }
    FrameAnimation { running: root.playing && root.motionEnabled; onTriggered: root.advance(frameTime * 1000) }
    Timer {
        id: reducedHold
        interval: root.duration
        running: root.playing && !root.motionEnabled && root.actionData.loopFrom < 0
        onTriggered: root.complete()
    }
}
