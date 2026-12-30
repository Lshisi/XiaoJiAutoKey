pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Button {
    id: control
    CrispyControlFeedback { targetControl: control }
    required property var keyData
    required property var usage
    property bool selected: false
    property string roleFilter: ""
    property int capRadius: 7

    readonly property bool paused: control.usage.paused && !control.usage.active
    readonly property bool colored: control.usage.configured && control.usage.enabled && !control.paused
    readonly property bool disabledConfigured: control.usage.configured && !control.usage.enabled
    readonly property var role: Theme.keyOverviewRoles[control.usage.kind] ?? Theme.keyOverviewRoles.output
    readonly property color roleColor: control.role.color
    readonly property bool activeHover: control.enabled && control.visible && keyHover.hovered
    readonly property bool animateState: Theme.motionEnabled && control.visible
    readonly property bool focusedOrSelected: control.selected || control.visualFocus
    readonly property bool dimmedByFilter: control.roleFilter.length > 0
        && (!control.usage.configured || control.usage.kind !== control.roleFilter)
        && !control.focusedOrSelected && !control.activeHover
    readonly property color focusTone: control.paused ? Theme.warning : (control.colored ? control.roleColor : Theme.accent)
    readonly property color foreground: control.disabledConfigured ? Theme.muted : (control.colored ? Theme.text : Theme.bodyText)
    readonly property string statusText: control.usage.active ? qsTr("执行") : control.paused ? qsTr("暂停")
        : control.disabledConfigured ? qsTr("停用") : control.usage.configured ? control.role.label : ""
    readonly property string runtimeText: control.usage.active ? qsTr("运行中") : control.paused ? qsTr("已暂停")
        : control.usage.configured ? (control.usage.enabled ? qsTr("已配置") : qsTr("已停用")) : qsTr("未配置")
    readonly property string hintText: qsTr("%1\n用途：%2\n%3 项关联 · %4")
        .arg(control.keyData.text ?? control.keyData.label).arg(control.usage.description).arg(control.usage.count).arg(control.runtimeText)
    readonly property real faceOffsetY: control.down ? 1 : (control.selected ? -0.5 : 0)

    implicitHeight: 42
    implicitWidth: 42
    padding: 3
    hoverEnabled: true
    focusPolicy: Qt.TabFocus
    opacity: control.dimmedByFilter ? 0.28 : 1.0
    Accessible.name: hintText

    Behavior on opacity {
        enabled: control.animateState
        NumberAnimation { duration: 120; easing.type: Easing.OutCubic }
    }

    HoverHandler {
        id: keyHover
        enabled: control.enabled && control.visible
    }

    contentItem: Item {
        id: contentRoot
        Column {
            id: labelColumn
            anchors.centerIn: parent
            anchors.verticalCenterOffset: control.faceOffsetY
            width: contentRoot.width
            spacing: 1
            QuietLabel {
                width: labelColumn.width
                text: control.keyData.label
                color: control.foreground
                horizontalAlignment: Text.AlignHCenter
                font.weight: control.colored || control.focusedOrSelected ? Theme.headingWeight : Theme.bodyWeight
                font.pixelSize: control.width < 45 && text.length >= 4 ? Theme.captionFontSize - 1 : Theme.bodyFontSize
                elide: Text.ElideRight
                wrapMode: Text.NoWrap
            }
            QuietLabel {
                visible: text.length > 0
                width: labelColumn.width
                text: control.statusText
                color: control.paused ? Theme.warning : (control.colored ? control.roleColor : Theme.muted)
                horizontalAlignment: Text.AlignHCenter
                font.weight: control.colored ? Theme.headingWeight : Theme.bodyWeight
                font.pixelSize: Theme.captionFontSize - 1
                elide: Text.ElideRight
                wrapMode: Text.NoWrap
            }
        }
        // 多用途关联数量角标（×N）
        Rectangle {
            visible: control.usage.count > 1
            anchors.top: parent.top
            anchors.right: parent.right
            anchors.topMargin: -1 + control.faceOffsetY
            anchors.rightMargin: -1
            height: 13
            width: Math.max(15, countText.implicitWidth + 6)
            radius: 6.5
            color: Qt.alpha(control.paused ? Theme.warning : (control.colored ? control.roleColor : Theme.muted),
                Theme.dark ? 0.34 : 0.18)
            Accessible.ignored: true
            Text {
                id: countText
                anchors.centerIn: parent
                text: qsTr("×%1").arg(control.usage.count)
                textFormat: Text.PlainText
                font.family: Theme.fontFamily
                font.pixelSize: 9
                font.weight: Font.Bold
                renderType: Theme.textRenderType
                renderTypeQuality: Theme.textRenderQuality
                color: control.disabledConfigured ? Theme.muted : Theme.text
                Accessible.ignored: true
            }
        }
        // 运行中执行状态指示点
        Rectangle {
            visible: control.usage.active && control.usage.count <= 1
            anchors.top: parent.top
            anchors.right: parent.right
            anchors.topMargin: 1 + control.faceOffsetY
            anchors.rightMargin: 1
            width: 5.5
            height: 5.5
            radius: 2.75
            color: Theme.success
            Accessible.ignored: true
        }
    }

    background: Item {
        id: bgRoot
        // 选中或键盘聚焦外扩柔和光晕外环（避免压住键帽文字）
        Rectangle {
            visible: opacity > 0.005
            opacity: control.focusedOrSelected ? 1 : 0
            anchors.fill: parent
            anchors.margins: -3
            radius: control.capRadius + 3
            color: "transparent"
            border.width: 2.5
            border.color: Qt.alpha(control.focusTone, Theme.dark ? 0.28 : 0.18)
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 115; easing.type: Easing.OutCubic }
            }
        }
        // 微立体键帽底部厚度层（按下或停用时收起）
        Rectangle {
            visible: !control.disabledConfigured && !control.down
            x: 0
            y: 1.5
            width: bgRoot.width
            height: bgRoot.height
            radius: control.capRadius
            color: control.paused
                ? Qt.alpha(Theme.warning, Theme.dark ? 0.48 : 0.30)
                : control.colored
                    ? Qt.alpha(control.roleColor, Theme.dark ? 0.52 : 0.34)
                    : Theme.keyOverviewKeyLedge
            Accessible.ignored: true
        }
        // 键帽顶面与精细焦点内环
        Rectangle {
            x: 0
            y: control.faceOffsetY
            width: bgRoot.width
            height: bgRoot.height
            radius: control.capRadius
            color: control.paused
                ? Qt.tint(Theme.keyOverviewKeyFill, Qt.alpha(Theme.warning,
                    control.down ? 0.28 : control.activeHover ? 0.22 : (Theme.dark ? 0.18 : 0.11)))
                : control.colored
                    ? Qt.tint(Theme.keyOverviewKeyFill, Qt.alpha(control.roleColor,
                        control.down || control.usage.active ? 0.30 : control.activeHover ? 0.23 : (Theme.dark ? 0.20 : 0.12)))
                    : control.disabledConfigured
                        ? Qt.alpha(Theme.keyOverviewKeyFill, Theme.dark ? 0.42 : 0.58)
                        : (control.down ? Theme.accentSoft : control.activeHover ? Theme.keyOverviewKeyHover : Theme.keyOverviewKeyFill)
            border.width: control.focusedOrSelected || control.usage.active || control.paused ? 1.5 : 1
            border.color: control.focusedOrSelected
                ? control.focusTone
                : control.paused
                    ? Qt.alpha(Theme.warning, 0.78)
                    : control.colored
                        ? Qt.alpha(control.roleColor, control.usage.active ? 0.90 : (Theme.dark ? 0.56 : 0.44))
                        : control.disabledConfigured
                            ? Theme.divider
                            : control.down
                                ? Theme.accent
                                : (control.activeHover ? Theme.keyOverviewBorderHover : Theme.keyOverviewBorder)
            Accessible.ignored: true
            Behavior on color {
                enabled: control.animateState
                ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
            }
        }
    }

    QuietToolTip {
        visible: control.activeHover && !control.selected && !control.down && text.length > 0
        text: control.hintText
    }
}
