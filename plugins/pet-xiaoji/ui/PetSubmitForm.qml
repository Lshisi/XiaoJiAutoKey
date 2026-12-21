pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetCenterApi.js" as Api

ColumnLayout {
    id: root
    required property QtObject client
    property bool busy: false
    property string challengeToken: ""
    property string challengeQuestion: ""
    property string statusText: ""
    signal submitted(string author, string summary, string licenseName, string token, string answer)
    signal cancelled()
    spacing: 8

    function refreshChallenge() {
        root.statusText = ""
        root.challengeToken = ""
        root.challengeQuestion = qsTr("正在获取验证题…")
        answerField.clear()
        root.client.fetchChallenge((ok, data, error) => {
            if (!ok || !data || !data.token) {
                root.challengeQuestion = ""
                root.statusText = error || qsTr("获取验证题失败")
                return
            }
            root.challengeToken = data.token
            root.challengeQuestion = data.question || ""
        })
    }

    Component.onCompleted: root.refreshChallenge()

    QuietLabel {
        Layout.fillWidth: true
        wrapMode: Text.WordWrap
        color: Theme.muted
        text: qsTr("免登录投稿至官网桌宠广场，人工审核通过后公开上架给大家领养。")
    }
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietTextField {
            id: authorField
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            maximumLength: 24
            placeholderText: qsTr("创作者昵称（必填）")
            Accessible.name: qsTr("创作者昵称")
        }
        QuietCombo {
            id: licenseCombo
            Layout.preferredWidth: 120
            model: Api.licenses
            currentIndex: 0
            Accessible.name: qsTr("授权协议")
        }
    }
    QuietTextField {
        id: summaryField
        Layout.fillWidth: true
        Layout.minimumWidth: 0
        maximumLength: 120
        placeholderText: qsTr("一句话简介（选填）")
        Accessible.name: qsTr("作品简介")
    }
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietLabel {
            text: root.challengeQuestion ? qsTr("验证：%1").arg(root.challengeQuestion) : qsTr("验证题未就绪")
            color: Theme.bodyText
        }
        QuietTextField {
            id: answerField
            Layout.preferredWidth: 84
            maximumLength: 6
            placeholderText: qsTr("答案")
            Accessible.name: qsTr("人机验证答案")
        }
        ActionButton {
            text: qsTr("换一题")
            compact: true
            enabled: !root.busy
            onClicked: root.refreshChallenge()
        }
        Item { Layout.fillWidth: true }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: text.length > 0
        wrapMode: Text.WordWrap
        color: Theme.accent
        text: root.statusText
    }
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        ActionButton {
            text: root.busy ? qsTr("提交中…") : qsTr("提交审核")
            primary: true
            enabled: !root.busy && authorField.text.trim().length > 0
                && root.challengeToken.length > 0 && answerField.text.trim().length > 0
            onClicked: root.submitted(
                authorField.text.trim(),
                summaryField.text.trim(),
                Api.licenses[licenseCombo.currentIndex] || "CC-BY-NC",
                root.challengeToken,
                answerField.text.trim()
            )
        }
        ActionButton {
            text: qsTr("取消")
            enabled: !root.busy
            onClicked: root.cancelled()
        }
    }
}
