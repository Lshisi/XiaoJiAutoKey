import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    readonly property QtObject page: aboutPageModel
    ColumnLayout {
        anchors.fill: parent
        QuietCard {
            watermark: true
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.leftMargin: Theme.canvasLeftInset
            Layout.rightMargin: Theme.pageMargin
            Layout.topMargin: Theme.canvasTopInset
            Layout.bottomMargin: Theme.canvasBottomInset
            implicitHeight: body.implicitHeight + topPadding + bottomPadding
            ColumnLayout {
                id: body
                anchors.fill: parent
                spacing: 10
                QuietHeading { text: qsTr("关于软件"); pageTitle: true }
                QuietCard {
                    nested: true
                    Layout.fillWidth: true
                    implicitHeight: info.implicitHeight + topPadding + bottomPadding
                    RowLayout {
                        id: info
                        anchors.fill: parent
                        spacing: 12
                        Image { Layout.preferredWidth: 48; Layout.preferredHeight: 48; source: "qrc:/assets/icon.png"; sourceSize: Qt.size(48 * Screen.devicePixelRatio, 48 * Screen.devicePixelRatio); fillMode: Image.PreserveAspectFit; Accessible.ignored: true }
                        ColumnLayout {
                            Layout.fillWidth: true
                            spacing: 2
                            QuietHeading { text: qsTr("小叽按键") }
                            QuietLabel { Layout.fillWidth: true; text: qsTr("一个轻量、高效的按键自动化工具"); color: Theme.muted }
                        }
                    }
                }
                QuietCard {
                    nested: true
                    Layout.fillWidth: true
                    implicitHeight: update.implicitHeight + topPadding + bottomPadding
                    ColumnLayout {
                        id: update
                        anchors.fill: parent
                        spacing: 10
                        QuietHeading { text: qsTr("软件更新") }
                        RowLayout {
                            Layout.fillWidth: true
                            spacing: 8
                            QuietLabel { text: qsTr("当前版本: V%1").arg(appView.version) }
                            QuietLabel { Layout.fillWidth: true; visible: root.page.state.latestVersion.length > 0; text: qsTr("发现新版本 V%1").arg(root.page.state.latestVersion); color: Theme.accent }
                            Item { Layout.fillWidth: true; visible: root.page.state.latestVersion.length === 0 }
                            ActionButton {
                                text: root.page.state.buttonText
                                enabled: root.page.state.canUpdate
                                primary: root.page.state.updateState === "available" || root.page.state.updateState === "staged"
                                onClicked: root.page.activateUpdate()
                            }
                        }
                    }
                }
                QuietCard {
                    nested: true
                    Layout.fillWidth: true
                    implicitHeight: usage.implicitHeight + topPadding + bottomPadding
                    ColumnLayout {
                        id: usage
                        anchors.fill: parent
                        spacing: 10
                        QuietHeading { text: qsTr("配置说明") }
                        RowLayout {
                            Layout.fillWidth: true
                            QuietLabel { Layout.fillWidth: true; text: qsTr("小叽按键配置说明") }
                            ActionButton { text: qsTr("使用说明"); onClicked: root.page.usageGuideRequested() }
                            ActionButton { text: qsTr("新手引导"); onClicked: root.page.onboardingRequested() }
                        }
                    }
                }
                QuietCard {
                    nested: true
                    Layout.fillWidth: true
                    implicitHeight: disclaimer.implicitHeight + topPadding + bottomPadding
                    ColumnLayout {
                        id: disclaimer
                        anchors.fill: parent
                        spacing: 10
                        QuietHeading { text: qsTr("免责声明") }
                        QuietLabel { Layout.fillWidth: true; text: qsTr("1. 本软件仅供学习和交流使用\n2. 使用本软件产生的一切后果由用户自行承担\n3. 作者不对软件使用造成的任何损失负责\n4. 禁止使用本软件进行任何违法活动"); color: Theme.muted }
                    }
                }
                Item { Layout.fillHeight: true }
            }
        }
    }
}
