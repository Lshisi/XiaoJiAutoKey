pragma ComponentBehavior: Bound
import QtQuick
import XiaoJi.UI

AppShell {
    DropArea {
        anchors.fill: parent
        onEntered: drag => {
            const text = drag.hasText ? drag.text : ""
            if (appView.canAcceptDrop(drag.urls, text)) {
                drag.accept(Qt.CopyAction)
            } else {
                drag.accepted = false
            }
        }
        onDropped: drop => {
            const text = drop.hasText ? drop.text : ""
            if (appView.handleDrop(drop.urls, text)) {
                drop.accept(Qt.CopyAction)
            }
        }
    }
}
