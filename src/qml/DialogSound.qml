pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

GridLayout {
    id: sound
    readonly property var fields: dialogModel.dialogState
    readonly property var cue: fields.events.find(event => event.id === fields.selectedEvent)
    readonly property bool custom: cue.customPath.length > 0
    readonly property string fileName: custom ? cue.customPath.split(/[\\/]/).pop() : cue.defaultFile
    readonly property bool groupEnabled: fields.group === 0 ? fields.repeatGroupEnabled : fields.macroGroupEnabled
    readonly property bool stacked: width < 440
    columns: sound.stacked ? 1 : 3
    columnSpacing: Theme.cardGap
    rowSpacing: Theme.cardGap

    SoundEventList {
        id: eventList
        Layout.preferredWidth: sound.stacked ? -1 : Math.max(Theme.sidebarWidth, eventList.implicitWidth)
        Layout.minimumWidth: sound.stacked ? 0 : Theme.sidebarWidth
        Layout.fillWidth: sound.stacked
        Layout.alignment: Qt.AlignTop
        events: sound.fields.events
        selectedEvent: sound.fields.selectedEvent
        onEventSelected: eventId => dialogModel.edit("selectedEvent", eventId)
    }
    Rectangle {
        Layout.preferredWidth: 1
        Layout.fillHeight: true
        visible: !sound.stacked
        color: Theme.divider
        Accessible.ignored: true
    }
    ColumnLayout {
        Layout.fillWidth: true
        Layout.minimumWidth: 0
        Layout.alignment: Qt.AlignTop
        spacing: Theme.cardGap

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 4
            RowLayout {
                Layout.fillWidth: true
                spacing: 8
                QuietHeading { Layout.fillWidth: true; text: sound.cue.title }
                QuietLabel { text: qsTr("启用"); color: Theme.muted }
                QuietSwitch {
                    checked: sound.cue.enabled
                    onToggled: dialogModel.edit("cueEnabled", checked)
                    Accessible.name: qsTr("启用%1提示音").arg(sound.cue.title)
                }
            }
            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumHeight: Theme.buttonHeight
                text: sound.cue.description
                color: Theme.muted
            }
        }
        QuietCard {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            ColumnLayout {
                anchors.fill: parent
                spacing: Theme.cardGap
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 10
                    QuietIcon { name: "music"; pixelSize: Theme.navGlyphSize; color: Theme.accent }
                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        Layout.preferredWidth: 0
                        spacing: 2
                        QuietLabel {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            text: sound.fileName
                            wrapMode: Text.NoWrap
                            elide: Text.ElideMiddle
                            font.weight: Theme.headingWeight
                        }
                        QuietLabel {
                            text: sound.custom ? qsTr("自定义音频") : sound.cue.packed
                                ? sound.cue.packNames[sound.cue.packIndex] : qsTr("内置音频")
                            Layout.fillWidth: true
                            elide: Text.ElideRight
                            wrapMode: Text.NoWrap
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                        }
                        HoverHandler { id: fileHover; cursorShape: Qt.PointingHandCursor }
                        TapHandler { onTapped: dialogModel.dispatch("chooseSound") }
                        QuietToolTip { visible: fileHover.hovered; text: sound.custom ? sound.cue.customPath : sound.fileName }
                    }
                    ActionButton {
                        text: qsTr("更换")
                        compact: true
                        onClicked: dialogModel.dispatch("chooseSound")
                        Accessible.name: qsTr("更换%1音频文件").arg(sound.cue.title)
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8
                    visible: !sound.custom && (sound.cue.packNames.length > 1 || sound.cue.packIndex < 0)
                    QuietLabel { text: qsTr("来源") }
                    QuietCombo {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        Layout.preferredWidth: 120
                        model: sound.cue.packNames
                        currentIndex: sound.cue.packIndex
                        displayText: currentIndex < 0 ? qsTr("包不可用，已回退内置") : currentText
                        Accessible.name: qsTr("%1的提示音来源").arg(sound.cue.title)
                        onActivated: index => dialogModel.edit("cuePack", index)
                    }
                    ActionButton {
                        text: qsTr("应用到本页")
                        compact: true
                        quiet: true
                        enabled: sound.cue.packIndex >= 0
                        hint: qsTr("仅替换本页有对应音效的事件，保留自定义文件、音量和开关")
                        onClicked: dialogModel.edit("pagePack", sound.cue.packIndex)
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8
                    QuietLabel { text: qsTr("音量") }
                    QuietSlider {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        value: sound.cue.volume
                        onMoved: dialogModel.edit("cueVolume", Math.round(value))
                        Accessible.name: qsTr("%1提示音音量").arg(sound.cue.title)
                    }
                    QuietLabel {
                        Layout.minimumWidth: 36
                        horizontalAlignment: Text.AlignRight
                        text: qsTr("%1%").arg(sound.cue.volume)
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    ActionButton {
                        text: qsTr("试听")
                        leadingIcon: "play"
                        accented: true
                        hint: qsTr("试听%1，试听不受开关影响").arg(sound.cue.title)
                        enabled: sound.cue.available && sound.cue.volume > 0
                        onClicked: dialogModel.dispatch("previewSound")
                    }
                    Item { Layout.fillWidth: true }
                    ActionButton {
                        visible: sound.custom
                        text: qsTr("恢复默认")
                        leadingIcon: "refresh"
                        quiet: true
                        hint: qsTr("恢复默认音频：%1").arg(sound.cue.defaultFile)
                        onClicked: dialogModel.dispatch("resetSound")
                    }
                }
            }
        }
        QuietLabel {
            Layout.fillWidth: true
            text: !sound.cue.available
                ? (sound.custom ? qsTr("找不到自定义音频，请更换或恢复默认。")
                    : qsTr("缺少内置音频 audio/%1，请更换音频。").arg(sound.cue.defaultFile))
                : sound.fields.status || qsTr("支持 MP3、WAV、WMA、MID 和 MIDI 格式")
            color: sound.cue.available ? Theme.muted : Theme.warning
            font.pixelSize: Theme.captionFontSize
        }
        QuietLabel {
            Layout.fillWidth: true
            visible: !sound.groupEnabled
            text: sound.fields.group === 0 ? qsTr("按键页的整组提示音已关闭，单项设置仍可保存和试听。")
                : qsTr("循环页的整组提示音已关闭，单项设置仍可保存和试听。")
            color: Theme.muted
        }
    }
}
