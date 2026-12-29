import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ActionButton {
    id: control
    required property string pageId
    property string iconName: ""
    property bool collapsed: false
    property bool selected: appView.currentPage === pageId
    property bool dragging: false
    readonly property int updateCount: pageId === "plugins" ? pluginCenterModel.state.updates : 0
    readonly property bool activeHover: control.enabled && control.visible && entryHover.hovered
    readonly property bool animateState: Theme.motionEnabled && control.visible
    readonly property real expandProgress: Math.max(
        0,
        Math.min(1, (control.width - Theme.sidebarCollapsedWidth)
            / Math.max(1, Theme.sidebarWidth - Theme.sidebarCollapsedWidth)))
    quiet: true
    leftInset: 8
    rightInset: 4
    topInset: 0
    bottomInset: 0
    leftPadding: Math.round(18 + expandProgress)
    rightPadding: 9
    hint: collapsed && !dragging
        ? (updateCount > 0 ? qsTr("%1（%2 个可更新）").arg(text).arg(updateCount) : text)
        : ""
    toolTipHovered: activeHover && !dragging
    implicitHeight: Math.max(Theme.navItemHeight, contentItem.implicitHeight + topPadding + bottomPadding)
    onClicked: appView.selectPage(pageId)

    HoverHandler {
        id: entryHover
        enabled: control.enabled && control.visible
    }

    contentItem: Item {
        implicitWidth: control.collapsed ? 20 : 26 + entryLabel.implicitWidth
        implicitHeight: Math.max(20, entryLabel.implicitHeight)
        QuietIcon {
            x: 0
            anchors.verticalCenter: parent.verticalCenter
            width: 20
            height: 20
            name: control.iconName
            color: (control.selected || control.visualFocus)
                ? Theme.accent
                : (control.activeHover || control.down ? Theme.bodyText : Theme.muted)
            pixelSize: Theme.navGlyphSize
            // 角标跟随图标，不占用导航标题和拖动排序的空间。
            Rectangle {
                visible: control.updateCount > 0
                anchors.top: parent.top
                anchors.right: parent.right
                anchors.topMargin: -3
                anchors.rightMargin: -4
                width: 8
                height: 8
                radius: 4
                color: Theme.danger
                border.width: 1.5
                border.color: control.selected || control.dragging
                    ? Theme.navActiveFill
                    : Theme.surfaceTint
                Accessible.ignored: true
            }
        }
        QuietLabel {
            id: entryLabel
            x: 26
            anchors.verticalCenter: parent.verticalCenter
            width: Math.max(Theme.sidebarWidth - 54, parent.width - x)
            opacity: Math.max(0, Math.min(1, (control.expandProgress - 0.55) / 0.45))
            visible: opacity > 0.005
            text: control.text
            color: control.selected
                ? (Theme.crispyThemeEnabled ? Theme.accent : Theme.text)
                : (control.activeHover || control.down || control.visualFocus ? Theme.text : Theme.bodyText)
            font.weight: control.selected ? Theme.headingWeight : Theme.bodyWeight
            elide: Text.ElideRight
            wrapMode: Text.NoWrap
        }
    }

    background: Item {
        id: bgItem
        // 选中胶囊不绑定 down，避免鼠标松开时 down 先置 false、selected 后置 true 引起的二次重启闪烁；
        // 同时各叶子层仅做纯透明度过渡，避免 ColorAnimation 向 transparent(rgba(0,0,0,0)) 插值产生灰黑闪烁。
        readonly property bool pillSelected: control.selected || control.dragging
        readonly property bool showLightBar: control.selected || control.visualFocus || control.dragging
        readonly property bool showHoverBar: !showLightBar && (control.activeHover || control.down)
        property real activeProgress: pillSelected ? 1.0 : 0.0

        Behavior on activeProgress {
            enabled: control.animateState
            NumberAnimation { duration: 210; easing.type: Easing.OutCubic }
        }

        // 键盘焦点外扩柔和光晕环（位于 8px/4px inset 内，不会被 ListView 裁切）
        Rectangle {
            visible: opacity > 0.005
            opacity: control.visualFocus ? 1 : 0
            anchors.fill: parent
            anchors.margins: -2
            radius: Theme.buttonRadius + 2
            color: "transparent"
            border.width: 2
            border.color: Theme.captionFocusHalo
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
            }
        }

        // 未选中项悬停 / 按下柔和底衬（纯单色改透明度，不经过黑底透明色插值）
        Rectangle {
            visible: opacity > 0.004
            opacity: bgItem.pillSelected
                ? 0
                : (control.down
                    ? (Theme.dark ? 0.088 : 0.068)
                    : (control.visualFocus
                        ? (Theme.dark ? 0.065 : 0.05)
                        : (control.activeHover ? (Theme.dark ? 0.055 : 0.042) : 0)))
            anchors.fill: parent
            radius: Theme.buttonRadius
            color: Theme.dark ? "#ffffff" : "#0f172a"
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
            }
        }

        // 选中悬浮胶囊轻柔微影（随 activeProgress 同步淡入淡出，松手不突跳）
        Rectangle {
            visible: opacity > 0.005
            opacity: bgItem.activeProgress
            x: 0
            y: 1
            width: bgItem.width
            height: bgItem.height
            radius: Theme.buttonRadius
            color: Theme.navActiveShadow
            Accessible.ignored: true
        }

        // 选中悬浮胶囊实底主体（固定实色 + 纯透明度过渡，彻底消除切换灰闪）
        Rectangle {
            visible: opacity > 0.005
            opacity: bgItem.activeProgress
            anchors.fill: parent
            radius: Theme.buttonRadius
            color: Theme.crispyThemeEnabled ? Theme.accentSoft : Theme.navActiveFill
            Accessible.ignored: true
        }

        // 选中项左侧极轻微门派光感渐染（终点使用同色 0 透明度而非黑色 transparent）
        Rectangle {
            visible: opacity > 0.005 && !Theme.crispyThemeEnabled
            opacity: bgItem.activeProgress
            anchors.fill: parent
            radius: Theme.buttonRadius
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0.0; color: Qt.alpha(Theme.accent, Theme.dark ? 0.14 : 0.075) }
                GradientStop { position: 0.42; color: Qt.alpha(Theme.accent, 0.0) }
            }
            Accessible.ignored: true
        }

        // 键盘焦点精细内描边
        Rectangle {
            visible: opacity > 0.005
            opacity: control.visualFocus ? 1 : 0
            anchors.fill: parent
            radius: Theme.buttonRadius
            color: "transparent"
            border.width: 1.5
            border.color: Theme.accent
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
            }
        }

        // 左侧焦点光条柔和漫射光晕底
        Rectangle {
            visible: opacity > 0.005 && height > 0.5
            x: 1.5
            anchors.verticalCenter: parent.verticalCenter
            width: 6
            height: bgItem.showLightBar ? 20 : (control.down ? 13 : 8)
            opacity: bgItem.showLightBar ? 1 : 0
            radius: 3
            color: Qt.alpha(Theme.accent, Theme.dark ? 0.25 : 0.17)
            Accessible.ignored: true
            Behavior on height {
                enabled: control.animateState
                NumberAnimation { duration: 220; easing.type: Easing.OutCubic }
            }
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
            }
        }

        // 左侧内嵌门派焦点光条主体（固定门派色 + 高度与透明度单向衔接过渡）
        Rectangle {
            visible: opacity > 0.005 && height > 0.5
            x: 3.5
            anchors.verticalCenter: parent.verticalCenter
            width: 3
            height: bgItem.showLightBar
                ? 16
                : (control.down ? 12 : (bgItem.showHoverBar ? 9 : 4))
            opacity: bgItem.showLightBar
                ? 1.0
                : (control.down ? 0.70 : (bgItem.showHoverBar ? 0.45 : 0.0))
            radius: 1.5
            color: Theme.accent
            Accessible.ignored: true
            Behavior on height {
                enabled: control.animateState
                NumberAnimation { duration: 220; easing.type: Easing.OutCubic }
            }
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 190; easing.type: Easing.OutCubic }
            }
        }
    }

    Accessible.description: (updateCount > 0 ? qsTr("%1 个插件可更新。").arg(updateCount) : "")
        + qsTr("拖动排序，或按 Alt+↑/↓ 调整位置")
}
