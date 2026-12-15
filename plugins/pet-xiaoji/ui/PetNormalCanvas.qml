pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes

Item {
    id: root
    required property var pose
    property bool frontOnly: false
    readonly property var normal: root.pose ? root.pose.normal : null
    readonly property var scroll: root.normal ? root.normal.scroll : null
    readonly property var strokes: root.normal && root.normal.strokes ? root.normal.strokes : []
    readonly property bool scrollActive: !!(root.scroll && root.scroll.visible && root.scroll.opacity > 0.01)
    readonly property real scrollOpen: root.scroll ? Math.max(0.08, Math.min(1, root.scroll.openProgress !== undefined ? root.scroll.openProgress : 1)) : 1
    readonly property real scrollWidth: root.scroll ? root.scroll.width * root.scrollOpen : 0
    readonly property real scrollHeight: root.scroll ? root.scroll.height : 0
    visible: !!root.normal
    Accessible.ignored: true

    Item {
        id: scrollGroup
        visible: !root.frontOnly && root.scrollActive
        opacity: root.scroll ? root.scroll.opacity : 0

        Rectangle {
            id: paper
            x: (root.scroll ? root.scroll.x : 0) - root.scrollWidth / 2
            y: (root.scroll ? root.scroll.y : 0) - root.scrollHeight / 2
            width: root.scrollWidth
            height: root.scrollHeight
            radius: 2
            color: "#fdf6e3"
            border.width: 2.5
            border.color: "#20071c"

            Rectangle {
                anchors.fill: parent
                anchors.margins: 5
                visible: root.scrollWidth > 20
                color: "transparent"
                border.width: 1
                border.color: "#e8d8b8"
            }
        }

        Item {
            id: leftRoller
            x: paper.x - 9
            y: paper.y - 6
            width: 10
            height: paper.height + 12

            Rectangle {
                anchors.fill: parent
                radius: 2
                color: "#6b3d4a"
                border.width: 2
                border.color: "#20071c"
            }
            Rectangle {
                x: -1; y: -2; width: 12; height: 6; radius: 1.5
                color: "#f0c975"
                border.width: 1.5
                border.color: "#20071c"
            }
            Rectangle {
                x: -1; y: parent.height - 4; width: 12; height: 6; radius: 1.5
                color: "#f0c975"
                border.width: 1.5
                border.color: "#20071c"
            }
        }

        Item {
            id: rightRoller
            x: paper.x + paper.width - 1
            y: paper.y - 6
            width: 10
            height: paper.height + 12

            Rectangle {
                anchors.fill: parent
                radius: 2
                color: "#6b3d4a"
                border.width: 2
                border.color: "#20071c"
            }
            Rectangle {
                x: -1; y: -2; width: 12; height: 6; radius: 1.5
                color: "#f0c975"
                border.width: 1.5
                border.color: "#20071c"
            }
            Rectangle {
                x: -1; y: parent.height - 4; width: 12; height: 6; radius: 1.5
                color: "#f0c975"
                border.width: 1.5
                border.color: "#20071c"
            }
        }

        Rectangle {
            id: seal
            visible: !!(root.scroll && root.scroll.sealVisible)
            x: (root.scroll ? root.scroll.sealX : 0) - 10
            y: (root.scroll ? root.scroll.sealY : 0) - 10
            width: 20
            height: 20
            radius: 2
            scale: root.scroll && root.scroll.sealScale ? root.scroll.sealScale : 1
            color: "#cc3a3a"
            border.width: 1.5
            border.color: "#7d1c1c"

            Text {
                anchors.centerIn: parent
                text: root.scroll && root.scroll.sealText ? root.scroll.sealText : ""
                color: "#fff7ee"
                font.pixelSize: 12
                font.bold: true
                Accessible.ignored: true
            }
        }
    }

    Repeater {
        model: 24
        delegate: Shape {
            id: token
            required property int index
            readonly property var item: token.index < root.strokes.length ? root.strokes[token.index] : null
            readonly property bool layerMatch: !!token.item && (root.frontOnly ? !!token.item.front : !token.item.front)
            readonly property bool active: !!(token.layerMatch && token.item.d && token.item.d.length > 0 && token.item.opacity > 0.01)
            visible: token.active
            preferredRendererType: Shape.CurveRenderer

            ShapePath {
                strokeColor: token.active && token.item.width > 0 ? Qt.alpha(token.item.color, token.item.opacity) : "transparent"
                strokeWidth: token.active && token.item.width > 0 ? token.item.width : -1
                fillColor: token.active && token.item.fill ? Qt.alpha(token.item.fill, token.item.opacity * (token.item.fillOpacity !== undefined ? token.item.fillOpacity : 1)) : "transparent"
                capStyle: ShapePath.RoundCap
                joinStyle: ShapePath.RoundJoin
                PathSvg { path: token.active ? token.item.d : "M0 0" }
            }
        }
    }
}
