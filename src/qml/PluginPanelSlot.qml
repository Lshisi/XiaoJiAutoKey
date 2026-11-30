import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    required property string slot
    property bool running: false
    readonly property var contributions: {
        const panels = pluginCenterModel.panelContributions
        return panels.filter(panel => panel.slot === root.slot)
    }
    visible: contributions.length > 0
    spacing: 4

    Repeater {
        model: root.contributions
        delegate: ColumnLayout {
            id: panel
            required property var modelData
            readonly property QtObject api: pluginCenterModel.contextForPanel(panel.modelData.id)
            Layout.fillWidth: true
            spacing: 4
            PluginPageHost {
                id: host
                Layout.fillWidth: true
                contentSized: true
                source: panel.modelData.source
                api: panel.api
                panelContext: ({ slot: root.slot, running: root.running })
            }
            QuietLabel {
                Layout.fillWidth: true
                visible: host.error.length > 0
                text: qsTr("%1界面加载失败").arg(panel.modelData.pluginName)
                color: Theme.danger
                wrapMode: Text.Wrap
            }
        }
    }
}
