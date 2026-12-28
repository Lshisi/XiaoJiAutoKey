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
    // 22x22 环形加载 SVG 的 base64url 编码，经宿主 app-icons 绕开插件网络沙箱并按 Theme.muted 着色。
    readonly property string spinnerSvg: "PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPScyMicgaGVpZ2h0PScyMicgdmlld0JveD0nMCAwIDIyIDIyJz48Y2lyY2xlIGN4PScxMScgY3k9JzExJyByPSc5JyBmaWxsPSdub25lJyBzdHJva2U9JyMwMDAnIHN0cm9rZS1vcGFjaXR5PScwLjIyJyBzdHJva2Utd2lkdGg9JzIuNScvPjxwYXRoIGQ9J00xMSAyQTkgOSAwIDAgMSAxOS4wMiAxNS4wOScgZmlsbD0nbm9uZScgc3Ryb2tlPScjMDAwJyBzdHJva2Utd2lkdGg9JzIuNScgc3Ryb2tlLWxpbmVjYXA9J3JvdW5kJy8-PC9zdmc-"
    readonly property url spinnerSource: "image://app-icons/plugin-inline/svg/"
        + spinnerSvg + "/" + Theme.muted.toString().substring(1)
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
