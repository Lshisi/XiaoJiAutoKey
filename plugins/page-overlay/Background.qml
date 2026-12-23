import QtQuick
import "ui/OverlayDefaults.js" as Defaults

QtObject {
    id: root
    required property QtObject pluginApi
    property bool live: false
    property bool pending: false
    property string surfaceSignature: ""
    property string lockAnchorSignature: ""

    function schedule() {
        if (!live || pending) return
        pending = true
        Qt.callLater(reconcile)
    }

    function hasDriverFault(state) {
        if (!state) return false
        const selected = (typeof state.driverId === "string" && state.driverId.length > 0)
            || (typeof state.driver === "string" && state.driver.length > 0)
        return selected && state.driverReady === false
            && typeof state.driverError === "string" && state.driverError.length > 0
    }

    // 后台同步显隐、材质与锁扣位置，主窗统一计算缩放和归位时的实际尺寸。
    function reconcile() {
        pending = false
        if (!live || !pluginApi.active) return
        const options = Defaults.settings(pluginApi.settings)
        const windows = pluginApi.runtime.windows || []
        const overlay = windows.find(window => window.id === "overlay") || ({})
        const lock = windows.find(window => window.id === "lock") || ({})

        if (!Defaults.islandVisible(options)) {
            if (lock.visible) pluginApi.hideWindow("lock")
            if (overlay.visible) pluginApi.hideWindow("overlay")
            return
        }

        if (!overlay.visible) pluginApi.showWindow("overlay")

        const zoom = options.scalePercent / 100
        const blurEnabled = Defaults.effectiveBlur(options)
        const liquidEnabled = Defaults.effectiveLiquidGlass(options)
        const surface = {
            clickThrough: options.locked,
            nativeBlur: blurEnabled,
            liquidGlass: liquidEnabled
        }
        const nextSurfaceSig = JSON.stringify(surface)
        const clickThroughChanged = overlay.clickThrough !== options.locked
        if (!overlay.open || clickThroughChanged || surfaceSignature !== nextSurfaceSig) {
            surfaceSignature = nextSurfaceSig
            pluginApi.configureWindow("overlay", !overlay.open
                ? { clickThrough: options.locked, nativeBlur: blurEnabled, liquidGlass: liquidEnabled, cornerRadius: Math.round(Defaults.CAPSULE_HEIGHT * zoom / 2) }
                : surface)
        }

        if (!options.locked) {
            if (lock.visible) pluginApi.hideWindow("lock")
            lockAnchorSignature = ""
            return
        }

        const alignMode = Defaults.anchorAlignment(overlay, pluginApi.runtime.screens)
        const pillWidth = options.pinnedExpanded ? Defaults.ISLAND_EXPANDED_WIDTH : Defaults.compactWidthFor(
            pluginApi.state.repeatRunning === true,
            pluginApi.state.macroRunning === true,
            hasDriverFault(pluginApi.state)
        )
        const offset = Defaults.lockAnchorOffset(pillWidth, alignMode, zoom)
        const anchor = {
            anchorWindow: "overlay",
            anchorX: offset.x,
            anchorY: offset.y,
            clickThrough: false
        }
        const nextAnchorSig = JSON.stringify(anchor)
        const attachLock = !lock.open || !overlay.open || lockAnchorSignature === ""
        if (!lock.open) pluginApi.showWindow("lock")
        if (attachLock) pluginApi.hideWindow("lock")
        if (attachLock || lock.clickThrough || lockAnchorSignature !== nextAnchorSig) {
            lockAnchorSignature = nextAnchorSig
            pluginApi.configureWindow("lock", anchor)
        }
        if (attachLock || !lock.visible || !overlay.visible || clickThroughChanged) {
            pluginApi.showWindow("lock")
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
        function onStateChanged() { root.schedule() }
    }
}
