pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: settings
    required property var fields
    signal edited(string field, var value)
    spacing: Theme.formGap

    TabBar {
        id: tabs
        Layout.fillWidth: true
        currentIndex: settings.fields.tab
        padding: 3
        spacing: 3
        background: Rectangle {
            radius: Theme.buttonRadius
            color: Theme.hover
        }
        Repeater {
            model: [qsTr("按键连发"), qsTr("循环连发"), qsTr("通用")]
            delegate: TabButton {
                id: tab
                CrispyControlFeedback { targetControl: tab }
                required property int index
                required property string modelData
                text: modelData
                implicitHeight: Theme.buttonHeight
                hoverEnabled: true
                onClicked: settings.edited("tab", index)
                contentItem: QuietLabel {
                    text: tab.text
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                    font.weight: tab.checked ? Theme.headingWeight : Theme.bodyWeight
                    color: tab.checked ? Theme.accent : Theme.bodyText
                    wrapMode: Text.NoWrap
                    elide: Text.ElideRight
                }
                background: Rectangle {
                    radius: Theme.buttonRadius - 2
                    color: tab.down ? Theme.accentSoft : tab.checked ? Theme.surface
                        : tab.hovered ? Theme.accentSubtle : "transparent"
                    border.color: tab.visualFocus ? Theme.accent : tab.checked ? Theme.accentBorder : "transparent"
                    border.width: tab.visualFocus ? 2 : 1
                }
            }
        }
    }

    component OptionGroup: ColumnLayout {
        id: group
        required property string title
        required property var options
        Layout.fillWidth: true
        spacing: 8
        QuietLabel { text: group.title; font.weight: Theme.headingWeight }
        GridLayout {
            Layout.fillWidth: true
            columns: 3
            uniformCellWidths: true
            columnSpacing: 8
            rowSpacing: 8
            Repeater {
                model: group.options
                delegate: QuietCheck {
                    required property var modelData
                    Layout.fillWidth: true
                    text: modelData.label
                    checked: settings.fields[modelData.field]
                    onClicked: settings.edited(modelData.field, checked)
                }
            }
            Item { visible: group.options.length === 2; Layout.fillWidth: true }
        }
    }

    // 用最高一页决定弹窗高度，切换标签时保存和取消按钮保持原位。
    StackLayout {
        Layout.fillWidth: true
        Layout.fillHeight: true
        currentIndex: tabs.currentIndex
        ColumnLayout {
            spacing: Theme.formGap
            OptionGroup {
                title: qsTr("快捷键")
                options: [
                    { field: "repeatHotkey", label: qsTr("启停快捷键") },
                    { field: "repeatSequenceHotkey", label: qsTr("切换快捷键") },
                    { field: "repeatPauseKeys", label: qsTr("暂停快捷键") }
                ]
            }
            OptionGroup {
                title: qsTr("按键模式")
                options: [
                    { field: "repeatIndependent", label: qsTr("独立模式") },
                    { field: "repeatHold", label: qsTr("按压模式") },
                    { field: "repeatToggle", label: qsTr("开关模式") },
                    { field: "repeatLongPress", label: qsTr("长按模式") },
                    { field: "repeatSequence", label: qsTr("切换模式") }
                ]
            }
            Item { Layout.fillHeight: true }
            QuietLabel {
                Layout.fillWidth: true
                text: qsTr("勾选要显示的内容，未配置的按键模式会自动隐藏。")
                color: Theme.muted
            }
        }
        ColumnLayout {
            spacing: Theme.formGap
            OptionGroup {
                title: qsTr("触发与暂停")
                options: [
                    { field: "macroHotkey", label: qsTr("触发快捷键") },
                    { field: "macroTriggerMode", label: qsTr("触发模式") },
                    { field: "macroPauseKeys", label: qsTr("暂停快捷键") }
                ]
            }
            OptionGroup {
                title: qsTr("运行进度")
                options: [
                    { field: "macroLoopCount", label: qsTr("循环次数") },
                    { field: "macroCurrentStep", label: qsTr("当前步骤") }
                ]
            }
            Item { Layout.fillHeight: true }
            QuietLabel {
                Layout.fillWidth: true
                text: qsTr("开关模式可显示循环次数，运行时可显示当前步骤。")
                color: Theme.muted
            }
        }
        ColumnLayout {
            spacing: Theme.formGap
            RowLayout {
                Layout.fillWidth: true
                QuietLabel { Layout.fillWidth: true; text: qsTr("背景模糊"); font.weight: Theme.headingWeight }
                QuietSwitch {
                    checked: settings.fields.nativeBlur
                    onToggled: settings.edited("nativeBlur", checked)
                    Accessible.name: qsTr("背景模糊")
                }
            }
            ColumnLayout {
                Layout.fillWidth: true
                spacing: 4
                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel { Layout.fillWidth: true; text: qsTr("背景不透明度"); font.weight: Theme.headingWeight }
                    QuietLabel { text: qsTr("%1%").arg(settings.fields.opacity) }
                }
                QuietSlider {
                    Layout.fillWidth: true
                    from: 5
                    value: settings.fields.opacity
                    stepSize: 5
                    onMoved: settings.edited("opacity", Math.round(value))
                    Accessible.name: qsTr("悬浮窗背景不透明度")
                }
                QuietLabel {
                    Layout.fillWidth: true
                    text: qsTr("数值越低，背景越透明。关闭背景模糊可看清后方画面。")
                    color: Theme.muted
                }
            }
            Item { Layout.fillHeight: true }
            QuietLabel {
                Layout.fillWidth: true
                text: qsTr("点击悬浮窗右上角的锁即可固定位置并开启鼠标穿透。")
                color: Theme.muted
            }
        }
    }
}
