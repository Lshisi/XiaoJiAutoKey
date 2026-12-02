import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

// One list entry styled as a card: optional left cover, text/extra body, and optional right-side actions.
Rectangle {
    id: card
    property string title: ""
    property string summary: ""
    property string meta: ""
    property url image: ""
    property bool interactive: false
    property int trailingAlignment: Qt.AlignVCenter
    // True while the card intersects its enclosing ListView viewport; off-screen cards fetch nothing.
    // contentY / height are read on purpose so the binding re-evaluates while the list scrolls.
    readonly property bool inViewport: {
        const view = card.ListView.view
        if (!view) return card.visible
        // Delegates are positioned in content coordinates, so card.y is already relative to contentY.
        const viewBottom = view.contentY + view.height
        return card.y + card.height >= view.contentY && card.y <= viewBottom
    }
    default property alias content: extra.data
    property alias trailing: trailingBox.data
    signal clicked()
    implicitHeight: body.implicitHeight + 2 * Theme.cardPadding
    radius: Theme.buttonRadius
    color: card.interactive && hover.hovered ? Theme.hover : Theme.field
    border.color: Theme.border
    Accessible.role: Accessible.ListItem
    Accessible.name: card.title
    data: [
        HoverHandler { id: hover },
        TapHandler { enabled: card.interactive; onTapped: card.clicked() },
        RowLayout {
            id: body
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.top: parent.top
            anchors.margins: Theme.cardPadding
            spacing: 12
            RemoteImage {
                visible: card.image.toString().length > 0
                // Covers follow the card's own visibility so off-screen rows never fetch.
                active: card.visible && card.inViewport
                Layout.preferredWidth: 72
                Layout.preferredHeight: 72
                Layout.alignment: Qt.AlignTop
                source: card.image
                shape: "cover"
            }
            ColumnLayout {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                spacing: 4
                QuietLabel { Layout.fillWidth: true; visible: card.title.length > 0; text: card.title; font.weight: Theme.headingWeight; maximumLineCount: 2; elide: Text.ElideRight }
                QuietLabel { Layout.fillWidth: true; visible: card.summary.length > 0; text: card.summary; color: Theme.muted; maximumLineCount: 2; elide: Text.ElideRight }
                QuietLabel { Layout.fillWidth: true; visible: card.meta.length > 0; text: card.meta; color: Theme.muted; font.pixelSize: Theme.captionFontSize }
                ColumnLayout {
                    id: extra
                    visible: children.length > 0
                    Layout.fillWidth: true
                    spacing: 6
                }
            }
            RowLayout {
                id: trailingBox
                visible: children.length > 0
                Layout.alignment: card.trailingAlignment
                spacing: 4
            }
        }
    ]
}
