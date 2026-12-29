import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

IconButton {
    id: root

    required property QtObject page
    required property string stepId
    property bool actionsEnabled: true

    iconName: "more"
    iconPixelSize: 16
    hint: qsTr("更多步骤操作")
    enabled: root.actionsEnabled
    onClicked: morePopup.open()

    function closePopup() {
        if (morePopup.opened) morePopup.close()
    }

    Popup {
        id: morePopup
        y: root.height + 4
        width: 116
        height: actions.implicitHeight + topPadding + bottomPadding
        padding: 5
        margins: 8
        enter: Transition {
            enabled: Theme.motionEnabled
            OpacityAnimator { from: 0.8; to: 1; duration: Theme.popupEnterDuration; easing.type: Easing.OutCubic }
        }
        exit: Transition {
            enabled: Theme.motionEnabled
            OpacityAnimator { from: 1; to: 0; duration: Theme.popupExitDuration }
        }
        contentItem: ColumnLayout {
            id: actions
            spacing: 2
            QuietMenuItem {
                Layout.fillWidth: true
                text: qsTr("在前面插入")
                onTriggered: {
                    morePopup.close()
                    root.page.insertStepBeforeRequested(root.stepId)
                }
            }
            QuietMenuItem {
                Layout.fillWidth: true
                text: qsTr("在后面插入")
                onTriggered: {
                    morePopup.close()
                    root.page.insertStepAfterRequested(root.stepId)
                }
            }
            QuietMenuItem {
                Layout.fillWidth: true
                text: qsTr("复制此步骤")
                onTriggered: {
                    morePopup.close()
                    root.page.duplicateStepRequested(root.stepId)
                }
            }
        }
        background: Rectangle {
            color: Theme.surface
            radius: Theme.dialogRadius
            border.width: 1
            border.color: Theme.windowBorder
        }
    }
}
