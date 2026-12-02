import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

// 家园鲜花: grouped by home map; each line shows the price multiplier and a colour swatch.
ColumnLayout {
    id: root
    required property var book
    required property QtObject pluginApi
    readonly property var maps: Array.from(new Set(root.book.rows.map(row => row.map)))
    readonly property real bestPrice: root.book.rows.length ? Math.max(...root.book.rows.map(row => Number(row.price) || 0)) : 0
    spacing: Theme.cardGap
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietTextField {
            id: serverBox
            Layout.preferredWidth: Math.min(148, root.width)
            Layout.preferredHeight: Theme.buttonHeight
            maximumLength: 32
            text: root.book.server
            placeholderText: qsTr("输入区服，回车查询")
            Accessible.name: qsTr("鲜花区服，回车查询")
            onAccepted: root.selectServer()
        }
        QuietCombo {
            Layout.preferredWidth: 136
            Layout.preferredHeight: Theme.buttonHeight
            model: root.book.homeMaps
            currentIndex: model.indexOf(root.book.homeMap)
            Accessible.name: qsTr("家园地图")
            onActivated: index => root.book.homeMap = model[index]
        }
        QuietCombo {
            Layout.preferredWidth: 105
            Layout.preferredHeight: Theme.buttonHeight
            model: root.book.flowerNames
            currentIndex: model.indexOf(root.book.flower)
            Accessible.name: qsTr("花种")
            onActivated: index => root.book.flower = model[index]
        }
        Item { Layout.fillWidth: true }
        IconButton {
            Layout.preferredWidth: Theme.buttonHeight
            Layout.preferredHeight: Theme.buttonHeight
            iconName: "refresh"
            hint: qsTr("刷新")
            enabled: !root.book.busy
            onClicked: root.book.refresh(true)
        }
    }
    SectionHead {
        Layout.fillWidth: true
        title: root.book.server + qsTr(" · 家园花价")
        meta: root.book.rows.length ? qsTr("最高收购倍率 %1×").arg(root.bestPrice) : ""
    }
    QuietScrollView {
        id: scroll
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        ColumnLayout {
            width: scroll.availableWidth
            spacing: 10
            Repeater {
                model: root.maps
                delegate: ColumnLayout {
                    id: map
                    required property string modelData
                    Layout.fillWidth: true
                    spacing: 6
                    QuietLabel { text: map.modelData; font.weight: Theme.headingWeight; color: Theme.muted }
                    Flow {
                        Layout.fillWidth: true
                        spacing: 6
                        Repeater {
                            model: root.book.rows.filter(row => row.map === map.modelData)
                            delegate: Rectangle {
                                id: flower
                                required property var modelData
                                readonly property real price: Number(modelData.price) || 0
                                readonly property bool best: root.bestPrice > 0 && price >= root.bestPrice
                                width: Math.min(flower.parent ? flower.parent.width : root.width, flowerBody.implicitWidth + 24)
                                height: flowerBody.implicitHeight + 14
                                radius: Theme.buttonRadius
                                color: flower.best ? Theme.accentSubtle : Theme.field
                                border.color: flower.best ? Theme.accentBorder : Theme.border
                                Accessible.role: Accessible.ListItem
                                Accessible.name: modelData.title + " " + modelData.detail
                                RowLayout {
                                    id: flowerBody
                                    anchors.centerIn: parent
                                    spacing: 8
                                    // Colours are named in Chinese separated by "，"; show one dot per colour.
                                    Row {
                                        spacing: 3
                                        Repeater {
                                            model: String(flower.modelData.color || "").split("，").filter(Boolean).slice(0, 5)
                                            delegate: Rectangle {
                                                required property string modelData
                                                readonly property color swatch: root.swatch(modelData)
                                                width: 10
                                                height: 10
                                                radius: 5
                                                color: swatch
                                                border.color: Qt.alpha(Theme.text, 0.25)
                                                Accessible.ignored: true
                                            }
                                        }
                                    }
                                    QuietLabel { text: flower.modelData.flower; font.weight: Theme.headingWeight }
                                    QuietLabel { text: flower.price + "×"; color: flower.best ? Theme.accent : Theme.muted; font.weight: Theme.headingWeight }
                                    QuietLabel { text: qsTr("分线 %1").arg(flower.modelData.detail.replace(/^[^　]*　收购分线 /, "")); color: Theme.muted; font.pixelSize: Theme.captionFontSize }
                                }
                            }
                        }
                    }
                }
            }
            QuietLabel {
                Layout.fillWidth: true
                visible: !root.book.rows.length
                horizontalAlignment: Text.AlignHCenter
                color: Theme.muted
                text: root.book.busy ? qsTr("更新中…") : root.book.errorText ? root.book.errorText : qsTr("暂无收购记录")
            }
        }
    }
    // Flower colour names map to fixed swatches; the theme only decides the outline.
    function swatch(name) {
        if (name.indexOf("红") >= 0) return "#d9534f"
        if (name.indexOf("粉") >= 0) return "#e8a0bf"
        if (name.indexOf("紫") >= 0) return "#8e6bbf"
        if (name.indexOf("蓝") >= 0) return "#4f8fd9"
        if (name.indexOf("黄") >= 0 || name.indexOf("金") >= 0) return "#e0b23c"
        if (name.indexOf("橙") >= 0) return "#e0813c"
        if (name.indexOf("白") >= 0) return "#e8e6e0"
        if (name.indexOf("黑") >= 0) return "#4a4a4a"
        if (name.indexOf("绿") >= 0) return "#5fae6a"
        return Theme.muted
    }
    function selectServer() {
        const name = serverBox.text.trim()
        if (!name) return
        if (name === root.book.server) { root.book.refresh(); return }
        root.book.flower = qsTr("全部花种")
        root.book.homeMap = qsTr("全部家园")
        root.pluginApi.saveSetting("flowerServer", name)
    }
}
