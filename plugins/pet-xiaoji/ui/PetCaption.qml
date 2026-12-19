pragma ComponentBehavior: Bound
import QtQuick
import XiaoJi.UI

// Keep desktop text in logical pixels, outside the sprite's scaled art.
Item {
    id: root
    required property PetSprite sprite
    required property var workArea
    required property string statusText
    readonly property var speech: root.sprite.pose.normal ? root.sprite.pose.normal.bubble : null
    readonly property string customLine: root.sprite.actionClip?.line && !root.sprite.privacy ? root.sprite.actionClip.line
        : root.sprite.design?.line && !root.sprite.privacy
        && [root.sprite.design.touch, "pet", "pamper"].includes(root.sprite.action) ? root.sprite.design.line : ""
    readonly property bool speaking: !root.sprite.failed && !root.customLine && !!root.speech && !!root.speech.text
    readonly property real leftEdge: root.workArea && root.Window.window ? root.workArea.x - root.Window.window.x : 0
    readonly property real topEdge: root.workArea && root.Window.window ? root.workArea.y - root.Window.window.y : 0
    readonly property real safeLeft: Math.max(0, root.leftEdge)
    readonly property real safeTop: Math.max(0, root.topEdge)
    readonly property real safeRight: root.workArea ? Math.min(width, root.leftEdge + root.workArea.width) : width
    readonly property real safeBottom: root.workArea ? Math.min(height, root.topEdge + root.workArea.height) : height
    visible: label.text.length > 0
    Accessible.ignored: true

    Rectangle {
        id: pill
        readonly property real center: root.speaking ? root.sprite.sceneX + root.speech.x * root.sprite.sceneScale : root.width / 2
        readonly property real below: root.sprite.sceneY + root.sprite.sceneBox.statusY * root.sprite.sceneScale + 1
        readonly property real above: root.sprite.sceneY + (root.speaking ? root.speech.y : root.sprite.modelBox.top) * root.sprite.sceneScale - height - 2
        width: Math.max(1, Math.min(root.safeRight - root.safeLeft, label.implicitWidth + 14))
        height: label.implicitHeight + 6
        x: Math.round(Math.max(root.safeLeft, Math.min(root.safeRight - width, center - width / 2)))
        y: {
            // 招牌和三连摸把主图案放在头顶，有足够位置时让对白移到脚下。
            const overhead = root.sprite.pose.normal && root.sprite.pose.normal.effectAction
            const fitsBelow = below + height <= root.safeBottom
            const preferTop = root.speaking ? above >= root.safeTop && !(overhead && fitsBelow) : !fitsBelow
            return Math.round(Math.max(root.safeTop, Math.min(root.safeBottom - height, preferTop ? above : below)))
        }
        radius: Math.min(11, height / 2)
        opacity: root.speaking ? root.speech.opacity : 1
        color: "#f2fafb"
        border.color: "#88b8bd"
        QuietLabel {
            id: label
            anchors.centerIn: parent
            width: Math.max(1, pill.width - 14)
            text: root.sprite.failed ? qsTr("桌宠渲染失败，请检查版本")
                : root.customLine || (root.speaking ? root.speech.text : root.statusText)
            color: root.sprite.failed ? "#a53230" : "#214957"
            horizontalAlignment: Text.AlignHCenter
            wrapMode: Text.WrapAnywhere
            maximumLineCount: 3
            elide: Text.ElideRight
        }
    }
}
