pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetCharacters.js" as Characters
import "PetCenterApi.js" as Api

ColumnLayout {
    id: root
    required property QtObject client
    property var items: []
    property bool loading: false
    property string errorText: ""
    property string selectedBase: ""
    signal selectCode(string code)
    spacing: 8

    function reload() {
        root.loading = true
        root.errorText = ""
        root.client.fetchPlaza(searchField.text, root.selectedBase, (ok, data, error) => {
            root.loading = false
            if (!ok || !data || !Array.isArray(data.items)) {
                root.errorText = error || qsTr("加载官网桌宠广场失败")
                return
            }
            root.items = data.items
        })
    }

    Component.onCompleted: root.reload()

    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietTextField {
            id: searchField
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            placeholderText: qsTr("搜索社区桌宠名、作者或 XJP 短码")
            Accessible.name: qsTr("搜索社区桌宠")
            onAccepted: root.reload()
        }
        QuietCombo {
            id: factionFilter
            Layout.preferredWidth: 108
            model: [qsTr("全部门派")].concat(Characters.characters.map(c => c.name))
            currentIndex: 0
            Accessible.name: qsTr("按门派筛选")
            onActivated: index => {
                root.selectedBase = index === 0 ? "" : Characters.characters[index - 1].id
                root.reload()
            }
        }
        ActionButton {
            text: root.loading ? qsTr("加载中…") : qsTr("刷新")
            compact: true
            enabled: !root.loading
            onClicked: root.reload()
        }
        ActionButton {
            text: qsTr("官网")
            compact: true
            onClicked: Qt.openUrlExternally(Api.plazaPageUrl)
        }
    }

    QuietLabel {
        Layout.fillWidth: true
        visible: text.length > 0
        wrapMode: Text.WordWrap
        color: Theme.muted
        text: root.errorText || (root.loading ? qsTr("正在连接官网桌宠中心…")
            : root.items.length === 0 ? qsTr("官网桌宠广场暂无匹配作品，可在官网投稿或用上方短码领养。") : "")
    }

    ColumnLayout {
        Layout.fillWidth: true
        spacing: 6
        visible: root.items.length > 0
        Repeater {
            model: root.items
            delegate: Rectangle {
                id: card
                required property var modelData
                Layout.fillWidth: true
                implicitHeight: cardRow.implicitHeight + 16
                radius: Theme.buttonRadius
                color: Theme.surface
                border.color: Theme.border
                RowLayout {
                    id: cardRow
                    anchors.fill: parent
                    anchors.margins: 8
                    spacing: 10
                    Rectangle {
                        Layout.preferredWidth: 48
                        Layout.preferredHeight: 48
                        radius: Theme.inputRadius
                        color: Theme.field
                        border.color: Theme.divider
                        Image {
                            anchors.fill: parent
                            anchors.margins: 4
                            source: Api.absoluteUrl(card.modelData.previewUrl)
                            sourceSize: Qt.size(48, 48)
                            fillMode: Image.PreserveAspectFit
                            asynchronous: true
                            smooth: false
                            Accessible.ignored: true
                        }
                    }
                    ColumnLayout {
                        Layout.fillWidth: true
                        spacing: 2
                        RowLayout {
                            Layout.fillWidth: true
                            spacing: 6
                            QuietLabel {
                                text: card.modelData.title || card.modelData.code
                                font.weight: Font.DemiBold
                                elide: Text.ElideRight
                                Layout.fillWidth: true
                            }
                            QuietLabel {
                                text: card.modelData.code || ""
                                color: Theme.muted
                                font.pixelSize: Theme.captionFontSize
                            }
                        }
                        QuietLabel {
                            Layout.fillWidth: true
                            color: Theme.muted
                            font.pixelSize: Theme.captionFontSize
                            elide: Text.ElideRight
                            text: qsTr("%1 · %2 · %3 次领养")
                                .arg(Characters.resolve(card.modelData.base).name)
                                .arg(card.modelData.author || qsTr("匿名侠士"))
                                .arg(card.modelData.downloads || 0)
                        }
                    }
                    ActionButton {
                        text: qsTr("预览领养")
                        compact: true
                        onClicked: root.selectCode(card.modelData.code)
                    }
                }
            }
        }
    }
}
