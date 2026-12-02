import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

// 心法小药: purple (top-tier) and blue (everyday) recommendations in a two-column card grid.
ColumnLayout {
    id: root
    required property var book
    readonly property var kungfus: root.book.foodNames
    readonly property var foods: root.book.records
        .filter(row => row.kungfu === root.book.kungfu)
        .sort((a, b) => (a.color === "紫" ? 0 : 1) - (b.color === "紫" ? 0 : 1))
    spacing: Theme.cardGap
    RowLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietCombo {
            Layout.preferredWidth: 128
            Layout.preferredHeight: Theme.buttonHeight
            model: root.kungfus
            currentIndex: model.indexOf(root.book.kungfu)
            Accessible.name: qsTr("心法")
            onActivated: index => root.book.kungfu = model[index]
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
        title: (root.book.kungfu || qsTr("心法")) + qsTr(" · 小吃小药")
        meta: {
            const first = root.foods.length ? root.foods[0] : null
            return first && first.school ? first.school : ""
        }
        note: qsTr("紫药顶配 / 蓝药平替")
    }
    QuietScrollView {
        id: scroll
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        ColumnLayout {
            width: scroll.availableWidth
            spacing: 8
            GridLayout {
                Layout.fillWidth: true
                columns: root.width >= 560 ? 2 : 1
                columnSpacing: 8
                rowSpacing: 8
                Repeater {
                    model: root.foods
                    delegate: Rectangle {
                        id: food
                        required property var modelData
                        readonly property bool purple: modelData.color === "紫"
                        Layout.fillWidth: true
                        Layout.preferredHeight: foodBody.implicitHeight + 20
                        radius: Theme.buttonRadius
                        color: Theme.field
                        border.color: Theme.border
                        Accessible.role: Accessible.ListItem
                        Accessible.name: (food.purple ? qsTr("紫色 ") : qsTr("蓝色 ")) + modelData.title
                        RowLayout {
                            id: foodBody
                            anchors.left: parent.left
                            anchors.right: parent.right
                            anchors.top: parent.top
                            anchors.margins: 10
                            spacing: 8
                            Rectangle {
                                Layout.preferredWidth: 4
                                Layout.preferredHeight: name.implicitHeight
                                radius: 2
                                color: food.purple ? Theme.accent : Theme.colors.info
                                Accessible.ignored: true
                            }
                            ColumnLayout {
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                spacing: 2
                                RowLayout {
                                    spacing: 6
                                    QuietLabel { id: name; Layout.fillWidth: true; text: food.modelData.title; font.weight: Theme.headingWeight; elide: Text.ElideRight; wrapMode: Text.NoWrap }
                                    Chip { text: food.purple ? qsTr("紫") : qsTr("蓝"); tint: food.purple ? "accent" : "neutral" }
                                }
                                QuietLabel { Layout.fillWidth: true; text: food.modelData.detail; color: Theme.muted; font.pixelSize: Theme.captionFontSize; elide: Text.ElideRight; wrapMode: Text.NoWrap }
                            }
                        }
                    }
                }
            }
            QuietLabel {
                Layout.fillWidth: true
                visible: !root.foods.length
                horizontalAlignment: Text.AlignHCenter
                color: Theme.muted
                text: root.book.busy ? qsTr("更新中…") : root.book.errorText ? root.book.errorText : qsTr("暂无该心法的小药")
            }
        }
    }
}
