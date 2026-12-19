import QtQuick
import "ui/OverlayDefaults.js" as Defaults

QtObject {
    id: root
    required property QtObject pluginApi
    property bool live: false
    property bool pending: false
    property string surfaceState: ""
    property string anchorState: ""

    function schedule() {
        if (!live || pending) return
        pending = true
        Qt.callLater(reconcile)
    }

    // 不透明底板无需模糊。保留用户开关，调低不透明度后自动恢复模糊。
    function reconcile() {
        pending = false
        if (!live) return
        const options = Defaults.settings(pluginApi.settings)
        const windows = pluginApi.runtime.windows || []
        const overlay = windows.find(window => window.id === "overlay") || ({})
        const lock = windows.find(window => window.id === "lock") || ({})
        if (!options.showRepeat && !options.showMacro) {
            if (lock.visible) pluginApi.hideWindow("lock")
            if (overlay.visible) pluginApi.hideWindow("overlay")
            return
        }
        if (!overlay.visible) pluginApi.showWindow("overlay")
        const surface = {clickThrough: options.locked, nativeBlur: options.nativeBlur && options.opacity < 100,
            cornerRadius: pluginApi.theme.cardRadius}
        const surfaceKey = JSON.stringify(surface)
        const clickThroughChanged = overlay.clickThrough !== options.locked
        if (!overlay.open || clickThroughChanged || surfaceState !== surfaceKey) {
            surfaceState = surfaceKey
            pluginApi.configureWindow("overlay", surface)
        }
        const anchor = {anchorWindow: "overlay", anchorX: (overlay.width || 178) - 40, anchorY: 8, clickThrough: false}
        const anchorKey = JSON.stringify(anchor)
        const attachLock = !lock.open || !overlay.open || anchorState === ""
        // showWindow creates the lock. Qt adopts its native owner when it is shown with the anchor set.
        if (!lock.open) pluginApi.showWindow("lock")
        if (attachLock) pluginApi.hideWindow("lock")
        if (attachLock || lock.clickThrough || anchorState !== anchorKey) {
            anchorState = anchorKey
            pluginApi.configureWindow("lock", anchor)
        }
        if (attachLock || !lock.visible || !overlay.visible || clickThroughChanged) pluginApi.showWindow("lock")
    }

    property Connections bridge: Connections {
        target: root.pluginApi
        function onLifecycleEvent(phase, reason) {
            if (phase === "started") { root.live = true; root.schedule() }
            else if (phase === "stopping") root.live = false
        }
        function onSettingsChanged() { root.schedule() }
        function onRuntimeChanged() { root.schedule() }
    }
}
