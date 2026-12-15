import QtQuick
import QtQuick.Shapes
import XiaoJi.UI

ActionButton {
    id: control
    required property var record
    required property QtObject page
    property bool repair: false
    readonly property bool updating: !repair && record.updateAvailable === true
    readonly property bool installed: !repair && !updating && record.installed === true
    readonly property bool ready: repair ? !!record.repairDownloaded : !!record.downloaded
    readonly property var progress: page.downloads[record.id]
    readonly property string failure: page.downloadErrors[record.id] || ""
    readonly property bool active: progress !== undefined
    readonly property bool transferring: typeof progress === "number"
    readonly property string version: (updating ? record.latestVersion : record.version) || ""
    signal requested(string operation, string argument)

    implicitWidth: Math.max(60, implicitContentWidth + leftPadding + rightPadding)
    compact: true
    implicitHeight: Math.max(Theme.buttonHeight, implicitContentHeight + topPadding + bottomPadding)
    quiet: transferring
    accented: !active && !installed && !ready
    primary: ready && !installed && !active
    enabled: active ? progress !== "installing" : !installed && (repair ? !record.repairRequiresRestart : updating || !!record.compatible)
    text: transferring ? "" : progress === "queued" ? qsTr("排队中") : active ? qsTr("安装中")
        : installed ? qsTr("已安装") : failure ? qsTr("重试") : repair ? qsTr("重新安装")
        : updating ? (version.includes("-rc.") ? qsTr("试用 RC") : qsTr("更新")) : qsTr("安装")
    hint: transferring ? qsTr("已下载 %1%，点击取消").arg(progress) : progress === "queued" ? qsTr("点击取消排队")
        : failure ? failure : repair && record.repairRequiresRestart ? qsTr("请先重启应用")
        : installed ? "" : ready ? qsTr("从已下载的包安装 v%1").arg(version) : qsTr("下载并安装 v%1").arg(version)
    Accessible.name: (active && enabled ? hint : text) + " " + record.name
    onClicked: control.requested(active ? "cancel-download" : repair ? "repair-plugin" : updating ? "update" : "install", version)
    Rectangle {
        anchors.centerIn: parent
        visible: control.transferring
        width: 24; height: 24; radius: 12
        color: "transparent"
        border.width: 2
        border.color: Theme.accentSoft
        Shape {
            id: parentArc
            anchors.fill: parent
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                fillColor: "transparent"
                strokeColor: Theme.accent
                strokeWidth: 2
                capStyle: ShapePath.RoundCap
                PathAngleArc {
                    centerX: 12; centerY: 12; radiusX: 11; radiusY: 11
                    startAngle: -90
                    sweepAngle: control.transferring && control.progress > 0 ? control.progress * 3.6 : 50
                }
            }
            NumberAnimation on rotation {
                onStopped: parentArc.rotation = 0
                running: control.visible && control.active && !control.progress && Theme.motionEnabled
                from: 0; to: 360; duration: 950; loops: Animation.Infinite
            }
        }
        Rectangle { anchors.centerIn: parent; width: 8; height: 8; radius: 2; color: Theme.accent }
    }
}
