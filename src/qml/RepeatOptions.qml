import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

QuietCard {
    id: root
    required property QtObject page
    horizontalPadding: Theme.controlCardPadding
    topPadding: 11
    bottomPadding: 11
    implicitHeight: body.implicitHeight + topPadding + bottomPadding
    ColumnLayout {
        id: body
        anchors.fill: parent
        spacing: 4
        QuietHeading { text: qsTr("设置") }
        ColumnLayout {
            Layout.fillWidth: true
            Layout.fillHeight: false
            spacing: 2
            QuietCheck { text: qsTr("按压优先"); enabled: !root.page.state.running; checked: root.page.state.mixedMode; onClicked: root.page.mixedModeToggled(checked) }
            QuietLabel { Layout.fillWidth: true; Layout.leftMargin: 26; text: qsTr("按住时暂停其他连发。"); color: Theme.muted; font.pixelSize: Theme.captionFontSize; wrapMode: Text.NoWrap; elide: Text.ElideRight }
        }
        Item {
            id: chickenGap
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: implicitHeight
            implicitHeight: 10
            readonly property bool showChickenStamp: Theme.crispyThemeEnabled && chickenGap.height >= 48
            Rectangle {
                visible: !chickenGap.showChickenStamp
                anchors.left: parent.left
                anchors.right: parent.right
                anchors.verticalCenter: parent.verticalCenter
                height: 1
                color: Theme.divider
                Accessible.ignored: true
            }
            Rectangle {
                visible: chickenGap.showChickenStamp
                anchors.left: parent.left
                anchors.right: chickenStampLoader.left
                anchors.rightMargin: 4
                anchors.verticalCenter: parent.verticalCenter
                height: 1
                color: Theme.divider
                Accessible.ignored: true
            }
            Rectangle {
                visible: chickenGap.showChickenStamp
                anchors.left: chickenStampLoader.right
                anchors.leftMargin: 4
                anchors.right: parent.right
                anchors.verticalCenter: parent.verticalCenter
                height: 1
                color: Theme.divider
                Accessible.ignored: true
            }
            Loader {
                id: chickenStampLoader
                anchors.centerIn: parent
                width: 32
                height: 32
                active: chickenGap.showChickenStamp
                visible: active
                sourceComponent: Item {
                    QuietIcon { anchors.centerIn: parent; name: "drumstick"; pixelSize: 26; color: Qt.alpha(Theme.crispyGold, 0.4); rotation: -18 }
                    Accessible.ignored: true
                }
            }
        }
        ColumnLayout {
            Layout.fillWidth: true
            Layout.fillHeight: false
            spacing: 2
            QuietCheck { text: qsTr("WASD 防卡"); enabled: !root.page.state.running; checked: root.page.state.wasdProtection; onClicked: root.page.wasdProtectionToggled(checked) }
            QuietLabel { Layout.fillWidth: true; Layout.leftMargin: 26; text: qsTr("移动降速，松开恢复。"); color: Theme.muted; font.pixelSize: Theme.captionFontSize; wrapMode: Text.NoWrap; elide: Text.ElideRight }
        }
        Item {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: implicitHeight
            implicitHeight: 10
            Rectangle { anchors.left: parent.left; anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter; height: 1; color: Theme.divider; Accessible.ignored: true }
        }
        ColumnLayout {
            Layout.fillWidth: true
            Layout.fillHeight: false
            spacing: 2
            QuietCheck {
                text: qsTr("记住切换位置")
                checked: root.page.state.rememberSequencePosition
                enabled: !root.page.state.running
                onClicked: root.page.rememberSequencePositionChanged(checked)
            }
            QuietLabel { Layout.fillWidth: true; Layout.leftMargin: 26; text: qsTr("勾选续用，取消从头。"); color: Theme.muted; font.pixelSize: Theme.captionFontSize; wrapMode: Text.NoWrap; elide: Text.ElideRight }
        }
    }
}
