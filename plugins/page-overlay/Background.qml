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
        const surface = {clickThrough: options.locked, nativeBlur: options.nativeBlur, cornerRadius: 10}
        const surfaceKey = JSON.stringify(surface)
        if (!overlay.open || surfaceState !== surfaceKey) {
            surfaceState = surfaceKey
            pluginApi.configureWindow("overlay", surface)
        }
        if (!lock.visible) pluginApi.showWindow("lock")
        const anchor = {anchorWindow: "overlay", anchorX: (overlay.width || 178) - 40, anchorY: 8, clickThrough: false}
        const anchorKey = JSON.stringify(anchor)
        if (!lock.open || anchorState !== anchorKey) {
            anchorState = anchorKey
            pluginApi.configureWindow("lock", anchor)
        }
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
