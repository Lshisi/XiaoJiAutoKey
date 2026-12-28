import QtQuick
import QtQuick.Templates as T
import XiaoJi.UI

// Use the template so Basic's default scroll bars are never created.
T.ScrollView {
    id: control
    property bool autoHideScrollBar: false
    property bool showScrollBar: true
    property int scrollBarMargin: 0
    readonly property bool scrollable: verticalBar.needed
    readonly property bool scrolledFromTop: verticalBar.needed && verticalBar.position > 0.001
    readonly property bool scrolledToBottom: !verticalBar.needed || (verticalBar.position + verticalBar.size) >= 0.999
    function clampContentPosition() {
        const flickable = control.contentItem as Flickable
        if (!flickable || flickable.dragging || flickable.flicking) return
        const maxY = Math.max(0, flickable.contentHeight - flickable.height)
        if (flickable.contentY > maxY) flickable.contentY = maxY
        else if (flickable.contentY < 0) flickable.contentY = 0
    }
    implicitWidth: Math.max(implicitBackgroundWidth + leftInset + rightInset,
                            contentWidth + leftPadding + rightPadding)
    implicitHeight: Math.max(implicitBackgroundHeight + topInset + bottomInset,
                             contentHeight + topPadding + bottomPadding)
    clip: true
    contentWidth: availableWidth
    onContentHeightChanged: Qt.callLater(control.clampContentPosition)
    onAvailableHeightChanged: Qt.callLater(control.clampContentPosition)
    T.ScrollBar.vertical: QuietScrollBar {
        id: verticalBar
        parent: control
        autoHide: control.autoHideScrollBar
        policy: control.showScrollBar ? T.ScrollBar.AsNeeded : T.ScrollBar.AlwaysOff
        x: control.mirrored ? control.scrollBarMargin : control.width - width - control.scrollBarMargin
        y: control.topPadding
        height: control.availableHeight
    }
    T.ScrollBar.horizontal: QuietScrollBar {
        parent: control
        orientation: Qt.Horizontal
        policy: T.ScrollBar.AlwaysOff
    }
}
