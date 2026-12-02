pragma ComponentBehavior: Bound
import QtQuick

Item {
    id: root
    property bool sleeping: false
    property bool active: true
    property bool motionEnabled: true
    required property real elapsed
    visible: root.sleeping && root.active
    Accessible.ignored: true

    Repeater {
        model: 3
        delegate: Text {
            id: mark
            required property int index
            readonly property real delay: index * 280
            readonly property real phaseMs: root.elapsed * 1000 % (1800 + delay) - delay
            readonly property real drift: root.motionEnabled && phaseMs > 0
                ? -root.height * .05 * (1 - Math.cos(Math.PI * phaseMs / 1800)) : 0
            opacity: root.motionEnabled ? .85 * Math.max(0, Math.min(1, phaseMs / 350, (1800 - phaseMs) / 750)) : .85
            x: root.width * (0.62 + index * 0.09)
            y: root.height * (0.25 - index * 0.055) + drift
            text: "z"
            font.pixelSize: Math.max(9, root.width * (0.11 + index * 0.015))
            font.weight: Font.DemiBold
            color: "#fff3d3"
            style: Text.Outline
            styleColor: "#75604a"
            Accessible.ignored: true
        }
    }
}
