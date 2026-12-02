pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

QuietScrollView {
    id: root
    required property QtObject pluginApi
    property bool previewMode: false
    property string testNotice: ""
    // The Windows switch is read on demand: it can change while the page is open.
    property var notificationState: ({})
    readonly property var prefs: pluginApi.settings
    readonly property int dailyMinute: prefs.dailyMinute === undefined ? 480 : prefs.dailyMinute
    readonly property string dailyTime: String(Math.floor(dailyMinute / 60)).padStart(2, "0") + ":" + String(dailyMinute % 60).padStart(2, "0")
    readonly property int lead: prefs.leadMinutes || 3
    function refreshNotification() {
        notificationState = root.previewMode || !root.pluginApi.notificationState
            ? {available: true, enabled: true, reason: ""}
            : root.pluginApi.notificationState()
    }
    Component.onCompleted: root.refreshNotification()
    function subscribe(key, enabled) {
        if (!!prefs[key] === enabled) return
        const changes = {}
        changes[key] = enabled
        if (enabled) changes[key + "Since"] = Date.now()
        if (pluginApi.saveSettings(changes) && enabled && !pluginApi.runtime.backgroundRunning)
            pluginApi.setBackgroundRunning(true)
    }
    ColumnLayout {
        width: root.availableWidth
        spacing: Theme.cardGap
        QuietHeading { text: qsTr("提醒设置") }
        RowLayout {
            QuietLabel { text: qsTr("接收 Windows 通知") }
            QuietSwitch {
                Accessible.name: qsTr("接收 Windows 通知")
                checked: !!root.pluginApi.runtime.backgroundRunning
                onCheckedChanged: {
                    if (checked !== !!root.pluginApi.runtime.backgroundRunning)
                        root.pluginApi.setBackgroundRunning(checked)
                }
            }
        }
        QuietLabel { Layout.fillWidth: true; color: Theme.muted; text: root.pluginApi.runtime.error || qsTr("小叽在托盘运行时可接收 Windows 通知。退出后暂停。") }
        QuietLabel {
            Layout.fillWidth: true
            visible: root.notificationState.enabled === false
            text: root.notificationState.reason || qsTr("Windows 通知当前不可用")
            color: Theme.danger
        }
        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            ActionButton {
                text: qsTr("发送测试通知")
                enabled: !!root.pluginApi.runtime.backgroundRunning
                onClicked: {
                    if (root.previewMode) { root.testNotice = qsTr("预览不发送通知。"); return }
                    root.pluginApi.notify(qsTr("测试通知"), qsTr("这是一条测试通知，收到说明提醒已经可以正常工作。"), "plugin:" + root.pluginApi.pluginId + "/main")
                    root.refreshNotification()
                    root.testNotice = root.notificationState.enabled === false
                        ? (root.notificationState.reason || qsTr("Windows 通知当前不可用"))
                        : qsTr("已发送测试通知。")
                }
            }
            ActionButton { quiet: true; compact: true; text: qsTr("重新检测"); onClicked: root.refreshNotification() }
            QuietLabel { Layout.fillWidth: true; visible: root.testNotice.length > 0; text: root.testNotice; color: Theme.muted }
        }
        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            QuietCheck {
                text: qsTr("每日活动简报")
                checked: !!root.prefs.daily
                onCheckedChanged: root.subscribe("daily", checked)
            }
            QuietLabel {
                visible: !!root.prefs.daily
                text: qsTr("发送时间（北京时间）")
                color: Theme.muted
            }
            QuietTextField {
                visible: !!root.prefs.daily
                Layout.preferredWidth: 68
                text: root.dailyTime
                inputMask: "99:99;_"
                validator: RegularExpressionValidator { regularExpression: /([01][0-9]|2[0-3]):[0-5][0-9]/ }
                inputMethodHints: Qt.ImhTime
                horizontalAlignment: TextInput.AlignHCenter
                Accessible.name: qsTr("每日活动简报发送时间，北京时间，24 小时制")
                onEditingFinished: {
                    if (acceptableInput) {
                        const minute = Number(text.slice(0, 2)) * 60 + Number(text.slice(3))
                        if (minute !== root.dailyMinute) root.pluginApi.saveSetting("dailyMinute", minute)
                    }
                    text = Qt.binding(() => root.dailyTime)
                }
                onActiveFocusChanged: {
                    if (!activeFocus && !acceptableInput) text = Qt.binding(() => root.dailyTime)
                }
            }
        }
        Repeater {
            model: [{key: "maintenance", title: qsTr("维护公告")}, {key: "rework", title: qsTr("武学技改")}, {key: "weibo", title: qsTr("官博新帖 · @剑网3官方微博")}]
            delegate: QuietCheck {
                required property var modelData
                text: modelData.title
                checked: !!root.prefs[modelData.key]
                onCheckedChanged: root.subscribe(modelData.key, checked)
            }
        }
        RowLayout {
            QuietCheck { text: qsTr("已选地图场次"); checked: !!root.prefs.regionAlerts; onCheckedChanged: root.subscribe("regionAlerts", checked) }
            QuietCombo {
                visible: !!root.prefs.regionAlerts
                readonly property var minutes: [1, 3, 5]
                Layout.preferredWidth: 120
                model: [qsTr("提前 1 分钟"), qsTr("提前 3 分钟"), qsTr("提前 5 分钟")]
                currentIndex: minutes.indexOf(root.lead)
                Accessible.name: qsTr("地图提醒提前量")
                onActivated: index => root.pluginApi.saveSetting("leadMinutes", minutes[index])
            }
        }
    }
}
