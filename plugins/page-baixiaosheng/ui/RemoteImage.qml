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
    readonly property string ringHex: {
        const ch = v => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, "0")
        return "%23" + ch(Theme.muted.r) + ch(Theme.muted.g) + ch(Theme.muted.b)
    }
    readonly property url spinnerSource: "data:image/svg+xml;utf8,"
        + "<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'>"
        + "<circle cx='11' cy='11' r='9' fill='none' stroke='" + ringHex + "' stroke-opacity='0.22' stroke-width='2.5'/>"
        + "<path d='M11 2A9 9 0 0 1 19.02 15.09' fill='none' stroke='" + ringHex + "' stroke-width='2.5' stroke-linecap='round'/>"
        + "</svg>"
    onActiveChanged: if (active && !activated) activated = true
    onSourceChanged: activated = active
    implicitWidth: 96
    implicitHeight: 96
    radius: shape === "round" ? Math.min(width, height) / 2 : Theme.buttonRadius
    color: Theme.field
    // Rectangle clips to its rounded outline, which is what gives round avatars their shape.
    clip: true
    Accessible.ignored: true

    Image {
        id: ring
        visible: picture.loading
        anchors.centerIn: parent
        width: 22
        height: 22
        source: picture.loading ? picture.spinnerSource : ""
        sourceSize: Qt.size(Math.max(22, Math.ceil(22 * picture.deviceScale)),
            Math.max(22, Math.ceil(22 * picture.deviceScale)))
        cache: true
        smooth: true
        RotationAnimator on rotation {
            running: ring.visible
            from: 0
            to: 360
            duration: 900
            loops: Animation.Infinite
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
