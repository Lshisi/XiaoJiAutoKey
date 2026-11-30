import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property var entries
    property int currentPage: 0
    property int measurementRevision: 0
    readonly property int labelWidth: 56
    readonly property int columnGap: 12
    readonly property int rowPadding: 8
    readonly property real pagerHeight: Math.max(previousPage.implicitHeight, nextPage.implicitHeight, pageLabel.implicitHeight)
    readonly property int maximumLines: Math.max(1, Math.floor((height - pagerHeight - 8) / metrics.lineSpacing))
    readonly property var pages: {
        if (measurementRevision === 0 || measurements.count === 0) return [[]]
        const full = paginate(height)
        return full.length > 1 ? paginate(height - pagerHeight - 8) : full
    }
    readonly property var pageEntries: pages[Math.min(currentPage, pages.length - 1)] || []

    function paginate(availableHeight) {
        const result = []
        let page = []
        let used = 0
        for (let index = 0; index < measurements.count; ++index) {
            const measured = measurements.itemAt(index)
            if (!measured) continue
            const rowHeight = Math.max(24, Math.ceil(measured.implicitHeight)) + 2 * root.rowPadding
            if (page.length > 0 && used + rowHeight > availableHeight) {
                result.push(page)
                page = []
                used = 0
            }
            page.push({ title: measured.modelData.title, value: measured.modelData.value, rowHeight: rowHeight })
            used += rowHeight
        }
        if (page.length > 0) result.push(page)
        return result.length > 0 ? result : [[]]
    }

    onEntriesChanged: currentPage = 0
    onPagesChanged: currentPage = Math.min(currentPage, pages.length - 1)

    FontMetrics {
        id: metrics
        font.family: Theme.fontFamily
        font.pixelSize: Theme.bodyFontSize
        font.weight: Theme.bodyWeight
    }
    Item {
        visible: false
        Repeater {
            id: measurements
            model: root.entries
            onItemAdded: root.measurementRevision += 1
            onItemRemoved: root.measurementRevision += 1
            delegate: QuietLabel {
                required property var modelData
                width: Math.max(1, root.width - root.labelWidth - root.columnGap)
                text: modelData.value
                maximumLineCount: root.maximumLines
                elide: Text.ElideRight
            }
        }
    }
    ColumnLayout {
        anchors.fill: parent
        spacing: 8
        Item {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 0
            Column {
                width: parent.width
                Repeater {
                    model: root.pageEntries
                    delegate: Item {
                        id: activity
                        required property var modelData
                        required property int index
                        width: parent.width
                        height: modelData.rowHeight
                        Rectangle {
                            visible: activity.index > 0
                            width: parent.width
                            height: 1
                            color: Theme.divider
                            Accessible.ignored: true
                        }
                        RowLayout {
                            anchors.left: parent.left
                            anchors.right: parent.right
                            anchors.top: parent.top
                            anchors.topMargin: root.rowPadding
                            spacing: root.columnGap
                            QuietLabel {
                                Layout.minimumWidth: root.labelWidth
                                Layout.preferredWidth: root.labelWidth
                                Layout.maximumWidth: root.labelWidth
                                Layout.alignment: Qt.AlignTop
                                text: activity.modelData.title
                                color: Theme.muted
                            }
                            QuietLabel {
                                id: valueLabel
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                Layout.alignment: Qt.AlignTop
                                text: activity.modelData.value
                                maximumLineCount: root.maximumLines
                                elide: Text.ElideRight
                                activeFocusOnTab: truncated
                                HoverHandler { id: valueHover }
                                QuietToolTip {
                                    text: valueLabel.text
                                    visible: valueLabel.truncated && (valueHover.hovered || valueLabel.activeFocus)
                                }
                            }
                        }
                    }
                }
            }
        }
        RowLayout {
            visible: root.pages.length > 1
            Layout.fillWidth: true
            ActionButton {
                id: previousPage
                text: qsTr("上一页")
                quiet: true
                compact: true
                enabled: root.currentPage > 0
                onClicked: root.currentPage -= 1
            }
            QuietLabel {
                id: pageLabel
                Layout.fillWidth: true
                text: qsTr("%1 / %2").arg(root.currentPage + 1).arg(root.pages.length)
                color: Theme.muted
                horizontalAlignment: Text.AlignHCenter
            }
            ActionButton {
                id: nextPage
                text: qsTr("下一页")
                quiet: true
                compact: true
                enabled: root.currentPage + 1 < root.pages.length
                onClicked: root.currentPage += 1
            }
        }
    }
}
