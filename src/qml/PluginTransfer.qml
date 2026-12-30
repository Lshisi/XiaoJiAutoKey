import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Shapes
import XiaoJi.UI

ActionButton {
    id: control
    required property var record
    required property QtObject page
    property bool repair: false
    property bool pill: false
    property bool compactChipWhenInstalled: false
    readonly property bool updating: !repair && record.updateAvailable === true
    readonly property bool installed: !repair && !updating && record.installed === true
    readonly property bool installedChip: installed && compactChipWhenInstalled
    readonly property bool ready: repair ? !!record.repairDownloaded : !!record.downloaded
    readonly property var progress: page.downloads[record.id]
    readonly property string failure: page.downloadErrors[record.id] || ""
    readonly property bool active: progress !== undefined
    readonly property bool transferring: typeof progress === "number"
    readonly property string version: (updating ? record.latestVersion : record.version) || ""
    signal requested(string operation, string argument)

    compact: true
    implicitWidth: installedChip
        ? (contentItem.implicitWidth + leftPadding + rightPadding)
        : Math.max(pill ? 54 : 58, contentItem.implicitWidth + leftPadding + rightPadding)
    implicitHeight: Math.max(installedChip ? 24 : (pill ? 26 : Theme.compactButtonHeight), contentItem.implicitHeight + topPadding + bottomPadding)
    leftPadding: installedChip ? 9 : (pill ? 11 : 10)
    rightPadding: installedChip ? 9 : (pill ? 11 : 10)
    topPadding: installedChip ? 3 : 4
    bottomPadding: installedChip ? 3 : 4
    font.pixelSize: installedChip ? Theme.captionFontSize : Theme.bodyFontSize
    quiet: transferring || installedChip
    accented: !active && !installed && !ready && (updating || repair || !pill || hovered)
    primary: ready && !installed && !active
    enabled: active ? progress !== "installing" : !installed && (repair ? !record.repairRequiresRestart : updating || !!record.compatible)
    text: transferring ? "" : progress === "queued" ? qsTr("排队中") : active ? qsTr("安装中")
        : installed ? qsTr("已安装") : failure ? qsTr("重试") : repair ? qsTr("重新安装")
        : updating ? qsTr("更新") : qsTr("安装")
    hint: transferring ? qsTr("已下载 %1%，点击取消").arg(progress) : progress === "queued" ? qsTr("点击取消排队")
        : failure ? failure : repair && record.repairRequiresRestart ? qsTr("请先重启应用")
        : installed ? "" : ready ? qsTr("从已下载的包安装 v%1").arg(version) : qsTr("下载并安装 v%1").arg(version)
    Accessible.name: (active && enabled ? hint : text) + " " + record.name
    onClicked: control.requested(active ? "cancel-download" : repair ? "repair-plugin" : updating ? "update" : "install", version)

    background: Rectangle {
        radius: control.pill || control.installedChip ? Math.round(height / 2) : Theme.buttonRadius
        color: control.installedChip
            ? Theme.field
            : !control.enabled
                ? (control.quiet ? "transparent" : Qt.alpha(Theme.field, 0.55))
            : control.primary
                ? (control.down ? Theme.primaryPressed : control.hovered ? Theme.primaryHover : Theme.primaryFill)
            : control.accented
                ? (control.down ? Qt.alpha(Theme.accent, Theme.dark ? 0.34 : 0.20) : control.hovered ? Qt.alpha(Theme.accent, Theme.dark ? 0.26 : 0.15) : Theme.accentSoft)
            : control.down
                ? Theme.accentSoft
            : control.hovered
                ? (control.quiet ? Theme.hover : Theme.accentSoft)
            : control.quiet
                ? "transparent"
                : Theme.surface
        border.width: control.visualFocus ? 2 : (control.primary || control.transferring || control.installedChip ? 0 : 1)
        border.color: control.visualFocus ? Theme.accent
            : !control.enabled ? Theme.divider
            : (control.accented || (control.pill && control.hovered)) ? Theme.accentBorder
            : Theme.border
    }

    Rectangle {
        anchors.centerIn: parent
        visible: control.transferring
        width: 22
        height: 22
        radius: 11
        color: "transparent"
        border.width: 2
        border.color: Theme.accentSoft
        Accessible.ignored: true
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
                    centerX: 11
                    centerY: 11
                    radiusX: 10
                    radiusY: 10
                    startAngle: -90
                    sweepAngle: control.transferring && control.progress > 0 ? control.progress * 3.6 : 50
                }
            }
            RotationAnimator on rotation {
                onStopped: parentArc.rotation = 0
                running: control.visible && control.active && !control.progress && Theme.motionEnabled
                from: 0
                to: 360
                duration: 950
                loops: Animation.Infinite
            }
        }
        Rectangle {
            anchors.centerIn: parent
            width: 7
            height: 7
            radius: 2
            color: Theme.accent
        }
    }
}
