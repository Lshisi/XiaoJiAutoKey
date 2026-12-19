import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    readonly property var fields: dialogModel.dialogState
    spacing: Theme.formGap
    QuietLabel {
        Layout.fillWidth: true
        text: root.fields.stage === "countdown" ? qsTr("%1 秒后开始录制，按 F10 停止。").arg(root.fields.seconds)
            : root.fields.stage === "recording" ? qsTr("正在录制 · 已记录 %1 次操作").arg(root.fields.count)
            : root.fields.stage === "review" ? root.fields.summary
            : qsTr("点击“开始录制”后有 3 秒准备时间。")
        wrapMode: Text.Wrap
    }
    QuietLabel {
        Layout.fillWidth: true
        text: root.fields.globalInput === true
            ? qsTr("可以直接在这里按键，也可以切回游戏。要录制鼠标左键，请在小叽窗口外点击。按 F10 停止并查看结果，再点“追加到循环”。F10 本身不会被录进去。")
            : qsTr("预览只记录本窗口内的键盘、鼠标和滚轮操作。按 F10 停止并查看结果，再点“追加到循环”。F10 本身不会被录进去。")
        color: Theme.muted
        wrapMode: Text.Wrap
    }
    QuietCheck {
        visible: root.fields.stage === "ready" || root.fields.stage === "review"
        text: qsTr("记录鼠标左、右键的点击位置")
        enabled: root.fields.supportsPosition
        checked: root.fields.positions
        onToggled: dialogModel.edit("positions", checked)
    }
    QuietTextArea {
        visible: root.fields.stage === "review"
        Layout.fillWidth: true
        Layout.preferredHeight: 160
        text: root.fields.steps.join("\n")
        readOnly: true
    }
}
