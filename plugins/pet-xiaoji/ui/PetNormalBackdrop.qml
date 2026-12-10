pragma ComponentBehavior: Bound
import QtQuick

Item {
    id: root
    required property var pose
    readonly property var normal: root.pose ? root.pose.normal : null
    readonly property var shadow: root.normal ? root.normal.shadow : null
    readonly property var aura: root.normal ? root.normal.aura : null
    readonly property real auraAngleRad: root.aura ? root.aura.angle * Math.PI / 180 : 0
    visible: !!root.normal
    Accessible.ignored: true

    // Two-tone stepped ground shadow for crisp pixel-art aesthetic.
    Rectangle {
        visible: !!root.shadow && root.shadow.opacity > 0.01
        x: root.shadow ? root.shadow.x - root.shadow.rx : 0
        y: root.shadow ? root.shadow.y - root.shadow.ry : 0
        width: root.shadow ? root.shadow.rx * 2 : 0
        height: root.shadow ? root.shadow.ry * 2 : 0
        radius: height / 2
        color: Qt.rgba(0.06, 0.14, 0.20, root.shadow ? root.shadow.opacity * 0.62 : 0)
    }
    Rectangle {
        visible: !!root.shadow && root.shadow.opacity > 0.01
        x: root.shadow ? root.shadow.x - root.shadow.rx * 0.68 : 0
        y: root.shadow ? root.shadow.y - root.shadow.ry * 0.65 : 0
        width: root.shadow ? root.shadow.rx * 1.36 : 0
        height: root.shadow ? root.shadow.ry * 1.30 : 0
        radius: height / 2
        color: Qt.rgba(0.04, 0.10, 0.16, root.shadow ? root.shadow.opacity * 0.55 : 0)
    }

    // Clean airy frost-cyan qi ground aura (concentric rings + rotating compass rune dots).
    Item {
        id: auraGroup
        visible: !!(root.aura && root.aura.visible)
        x: root.aura ? root.aura.x : 0
        y: root.aura ? root.aura.y : 0
        Rectangle {
            x: root.aura ? -root.aura.rx : 0
            y: root.aura ? -root.aura.ry : 0
            width: root.aura ? root.aura.rx * 2 : 0
            height: root.aura ? root.aura.ry * 2 : 0
            radius: height / 2
            color: root.aura ? Qt.alpha(root.aura.color, root.aura.opacity * 0.14) : "transparent"
            border.width: 2.5
            border.color: root.aura ? Qt.alpha(root.aura.color, root.aura.opacity * 0.72) : "transparent"
        }
        Rectangle {
            x: root.aura ? -root.aura.rx * 0.74 : 0
            y: root.aura ? -root.aura.ry * 0.72 : 0
            width: root.aura ? root.aura.rx * 1.48 : 0
            height: root.aura ? root.aura.ry * 1.44 : 0
            radius: height / 2
            color: root.aura ? Qt.alpha(root.aura.lightColor, root.aura.opacity * 0.08) : "transparent"
            border.width: 1.8
            border.color: root.aura ? Qt.alpha(root.aura.lightColor, root.aura.opacity * 0.62) : "transparent"
        }
        Repeater {
            model: (root.aura && root.aura.taiji) ? 8 : 4
            delegate: Rectangle {
                id: pip
                required property int index
                readonly property int total: (root.aura && root.aura.taiji) ? 8 : 4
                readonly property real theta: root.auraAngleRad + pip.index * Math.PI * 2 / pip.total
                readonly property real size: (pip.index % 2 === 0) ? 7 : 4.5
                x: (root.aura ? Math.cos(pip.theta) * root.aura.rx * 0.90 : 0) - pip.size / 2
                y: (root.aura ? Math.sin(pip.theta) * root.aura.ry * 0.90 : 0) - pip.size / 2
                width: pip.size
                height: pip.size
                color: root.aura
                    ? Qt.alpha(pip.index % 2 === 0 ? root.aura.lightColor : root.aura.color, root.aura.opacity * 0.90)
                    : "transparent"
            }
        }
        Repeater {
            model: (root.aura && root.aura.taiji) ? 4 : 0
            delegate: Rectangle {
                id: innerPip
                required property int index
                readonly property real theta: -root.auraAngleRad * 1.35 + innerPip.index * Math.PI / 2
                x: (root.aura ? Math.cos(innerPip.theta) * root.aura.rx * 0.52 : 0) - 2.5
                y: (root.aura ? Math.sin(innerPip.theta) * root.aura.ry * 0.52 : 0) - 2.5
                width: 5; height: 5
                color: root.aura ? Qt.alpha(root.aura.lightColor, root.aura.opacity * 0.72) : "transparent"
            }
        }
    }
}
