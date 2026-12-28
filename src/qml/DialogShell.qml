pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: shell
    property var model: dialogModel
    property Component contentComponent: null
    property bool autoHideScrollBar: false
    readonly property var dialogData: model.dialogState
    readonly property bool overviewPage: dialogData.page === "DialogKeyOverview.qml"
    readonly property var pageLoader: contentComponent !== null ? customContent : overviewPage ? overviewContent : content
    readonly property int horizontalPadding: Theme.pageMargin
    readonly property int topPadding: Theme.cardPadding
    readonly property int bottomPadding: Theme.pageMargin
    readonly property int scrollEdgeInset: 2
    readonly property real preferredWidth: (pageLoader.status === Loader.Ready && pageLoader.item
        && pageLoader.item.preferredWidth !== undefined ? pageLoader.item.preferredWidth : pageLoader.implicitWidth)
        + 2 * shell.horizontalPadding
    readonly property real preferredHeight: shell.topPadding + header.implicitHeight + Theme.cardGap
        + pageLoader.implicitHeight + (footer.visible ? Theme.cardGap + footer.implicitHeight : 0)
        + shell.bottomPadding
    Rectangle {
        anchors.fill: parent
        radius: Theme.dialogRadius
        color: Theme.surface
        border.color: Theme.border
        border.width: 1
        Accessible.ignored: true
        Behavior on color {
            enabled: Theme.motionEnabled && shell.visible
            ColorAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
        }
        Behavior on border.color {
            enabled: Theme.motionEnabled && shell.visible
            ColorAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
        }
    }
    Loader {
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        anchors.margins: 2
        width: 14
        height: 14
        z: 1
        active: shell.dialogData.resizable === true
        sourceComponent: Item {
            QuietIcon { anchors.fill: parent; name: "resize"; color: Theme.muted; pixelSize: 14 }
            MouseArea {
                anchors.fill: parent
                cursorShape: Qt.SizeFDiagCursor
                onPressed: shell.model.startWindowResize(Qt.RightEdge | Qt.BottomEdge)
                Accessible.ignored: true
            }
        }
    }
    // 覆盖整个顶部栏及上/左右留白区域，确保点击弹窗顶部任意空白或标题文字均可拖动窗口；
    // 置于 ColumnLayout 下层，右上角关闭按钮仍优先响应点击。
    MouseArea {
        anchors.top: parent.top
        anchors.left: parent.left
        anchors.right: parent.right
        height: shell.topPadding + header.implicitHeight + Math.round(Theme.cardGap * 0.5)
        acceptedButtons: Qt.LeftButton
        onPressed: shell.model.startWindowMove()
        Accessible.ignored: true
    }
    ColumnLayout {
        anchors.fill: parent
        spacing: 0
        RowLayout {
            id: header
            Layout.fillWidth: true
            Layout.leftMargin: shell.horizontalPadding
            Layout.rightMargin: shell.horizontalPadding
            Layout.topMargin: shell.topPadding
            Layout.bottomMargin: Theme.cardGap - shell.scrollEdgeInset
            Item {
                Layout.fillWidth: true
                implicitHeight: 32
                QuietHeading { anchors.fill: parent; text: shell.dialogData.title; verticalAlignment: Text.AlignVCenter; elide: Text.ElideRight; wrapMode: Text.NoWrap }
            }
            CaptionButton {
                objectName: "dialogCancel"
                Layout.preferredWidth: Theme.iconSize
                closeAction: true
                enabled: shell.dialogData.closeAllowed
                onClicked: Qt.callLater(() => shell.model.dispatch("cancel"))
            }
        }
        Item {
            id: scrollRegion
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 0
            Layout.leftMargin: 1
            Layout.rightMargin: 1
            Layout.bottomMargin: footer.visible ? 0 : shell.bottomPadding - shell.scrollEdgeInset
            QuietScrollView {
                id: scroll
                anchors.fill: parent
                autoHideScrollBar: shell.autoHideScrollBar
                scrollBarMargin: 3
                contentWidth: availableWidth
                contentHeight: contentBody.implicitHeight
                Item {
                    id: contentBody
                    width: scroll.availableWidth
                    implicitHeight: shell.pageLoader.implicitHeight + 2 * shell.scrollEdgeInset
                    height: Math.max(implicitHeight, scroll.availableHeight)
                    Loader {
                        id: content
                        anchors.fill: parent
                        anchors.leftMargin: shell.horizontalPadding - 1
                        anchors.rightMargin: shell.horizontalPadding - 1
                        anchors.topMargin: shell.scrollEdgeInset
                        anchors.bottomMargin: shell.scrollEdgeInset
                        active: !shell.overviewPage && shell.contentComponent === null
                        source: active ? shell.dialogData.page : ""
                    }
                    Loader {
                        id: overviewContent
                        anchors.fill: parent
                        anchors.leftMargin: shell.horizontalPadding - 1
                        anchors.rightMargin: shell.horizontalPadding - 1
                        anchors.topMargin: shell.scrollEdgeInset
                        anchors.bottomMargin: shell.scrollEdgeInset
                        active: shell.overviewPage && shell.contentComponent === null
                        sourceComponent: DialogKeyOverview { model: shell.model }
                    }
                    Loader {
                        id: customContent
                        anchors.fill: parent
                        anchors.leftMargin: shell.horizontalPadding - 1
                        anchors.rightMargin: shell.horizontalPadding - 1
                        anchors.topMargin: shell.scrollEdgeInset
                        anchors.bottomMargin: shell.scrollEdgeInset
                        active: shell.contentComponent !== null
                        sourceComponent: shell.contentComponent
                    }
                }
            }
            Rectangle {
                anchors.left: parent.left
                anchors.right: parent.right
                anchors.top: parent.top
                anchors.leftMargin: shell.horizontalPadding - 1
                anchors.rightMargin: shell.horizontalPadding - 1
                height: 1
                z: 2
                color: Theme.divider
                opacity: scroll.scrolledFromTop ? 1 : 0
                visible: opacity > 0
                Accessible.ignored: true
                Behavior on opacity {
                    enabled: Theme.motionEnabled && shell.visible
                    NumberAnimation { duration: Theme.fadeDuration; easing.type: Easing.OutCubic }
                }
            }
            Rectangle {
                anchors.left: parent.left
                anchors.right: parent.right
                anchors.bottom: parent.bottom
                anchors.leftMargin: shell.horizontalPadding - 1
                anchors.rightMargin: shell.horizontalPadding - 1
                height: 1
                z: 2
                color: Theme.divider
                opacity: !scroll.scrolledToBottom ? 1 : 0
                visible: opacity > 0
                Accessible.ignored: true
                Behavior on opacity {
                    enabled: Theme.motionEnabled && shell.visible
                    NumberAnimation { duration: Theme.fadeDuration; easing.type: Easing.OutCubic }
                }
            }
        }
        Flow {
            id: footer
            visible: shell.dialogData.actions.length > 0
            Layout.fillWidth: true
            Layout.leftMargin: shell.horizontalPadding
            Layout.rightMargin: shell.horizontalPadding
            Layout.topMargin: Theme.cardGap - shell.scrollEdgeInset
            Layout.bottomMargin: shell.bottomPadding
            layoutDirection: Qt.RightToLeft
            spacing: 8
            Repeater {
                model: shell.dialogData.actions
                delegate: ActionButton {
                    required property var modelData
                    objectName: "dialogAction_" + modelData.id
                    text: modelData.text
                    primary: modelData.primary
                    destructive: modelData.danger
                    enabled: modelData.enabled
                    onClicked: shell.model.dispatch(modelData.id)
                }
            }
        }
    }
}
