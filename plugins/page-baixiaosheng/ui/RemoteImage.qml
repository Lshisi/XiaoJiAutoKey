import QtQuick
import XiaoJi.UI

// Remote picture with lazy loading and a quiet spinning ring while in flight.
// `active` gates the first request so off-screen cards fetch nothing; once activated
// it stays loaded while scrolling until `source` changes (delegate reuse).
Rectangle {
    id: picture
    property url source: ""
    // cover | round
    property string shape: "cover"
    property bool active: true
    property bool activated: active
    readonly property bool hasSource: source.toString().length > 0
    readonly property bool readyToLoad: activated && hasSource && width > 0 && height > 0
    readonly property real deviceScale: Screen.devicePixelRatio || 1
    readonly property size targetSourceSize: Qt.size(
        Math.max(1, Math.ceil((width > 0 ? width : (implicitWidth > 0 ? implicitWidth : 96)) * deviceScale)),
        Math.max(1, Math.ceil((height > 0 ? height : (implicitHeight > 0 ? implicitHeight : 96)) * deviceScale)))
    readonly property bool loaded: image.status === Image.Ready
    readonly property bool failed: image.status === Image.Error
    readonly property bool loading: activated && hasSource && !loaded && !failed
    onActiveChanged: if (active && !activated) activated = true
    onSourceChanged: activated = active
    implicitWidth: 96
    implicitHeight: 96
    radius: shape === "round" ? Math.min(width, height) / 2 : Theme.buttonRadius
    color: Theme.field
    // Rectangle clips to its rounded outline, which is what gives round avatars their shape.
    clip: true
    Accessible.ignored: true

    Item {
        id: ring
        visible: picture.loading
        anchors.centerIn: parent
        width: 22
        height: 22
        RotationAnimator on rotation {
            running: ring.visible
            from: 0
            to: 360
            duration: 900
            loops: Animation.Infinite
        }
        Canvas {
            id: arc
            anchors.fill: parent
            Connections {
                target: Theme
                function onMutedChanged() { arc.requestPaint() }
            }
            onPaint: {
                const ctx = getContext("2d")
                ctx.clearRect(0, 0, width, height)
                ctx.lineWidth = 2.5
                ctx.lineCap = "round"
                ctx.strokeStyle = Qt.rgba(Theme.muted.r, Theme.muted.g, Theme.muted.b, 0.22)
                ctx.beginPath()
                ctx.arc(width / 2, height / 2, width / 2 - 2, 0, Math.PI * 2)
                ctx.stroke()
                ctx.strokeStyle = Theme.muted
                ctx.beginPath()
                ctx.arc(width / 2, height / 2, width / 2 - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 0.65)
                ctx.stroke()
            }
        }
    }
    Image {
        id: image
        anchors.fill: parent
        source: picture.readyToLoad ? picture.source : ""
        sourceSize: picture.targetSourceSize
        asynchronous: true
        cache: true
        fillMode: Image.PreserveAspectCrop
        smooth: true
        visible: picture.loaded
    }
}
