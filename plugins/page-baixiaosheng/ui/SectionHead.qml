import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

// Compact section header bar: title, optional muted subtitle, and optional right-side note.
RowLayout {
    id: head
    property string title: ""
    property string meta: ""
    property string note: ""
    spacing: 8
    QuietHeading { text: head.title; elide: Text.ElideRight; wrapMode: Text.NoWrap }
    QuietLabel {
        Layout.fillWidth: true
        Layout.minimumWidth: 0
        visible: head.meta.length > 0
        text: head.meta
        color: Theme.muted
        font.pixelSize: Theme.captionFontSize
        elide: Text.ElideRight
        wrapMode: Text.NoWrap
    }
    Item { Layout.fillWidth: true; visible: head.meta.length === 0 }
    QuietLabel {
        visible: head.note.length > 0
        text: head.note
        color: Theme.accent
        font.weight: Theme.headingWeight
        elide: Text.ElideRight
        wrapMode: Text.NoWrap
    }
}
