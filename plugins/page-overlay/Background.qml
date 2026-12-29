import QtQuick
import "ui/OverlayDefaults.js" as Defaults

QtObject {
    id: root
    required property QtObject pluginApi
    property bool live: false
    property bool pending: false
    property string surfaceSignature: ""

    function schedule() {
        if (!live || pending) return
        pending = true
        Qt.callLater(reconcile)
    }

    // 后台同步浮窗显隐与材质；伴生锁窗的显隐和锚点由主浮窗结合实时形变状态统一协调。
    function reconcile() {
        pending = false
        if (!live || !pluginApi.active) return
        const options = Defaults.settings(pluginApi.settings)
        const windows = pluginApi.runtime.windows || []
        const overlay = windows.find(window => window.id === "overlay") || ({})
        const lock = windows.find(window => window.id === "lock") || ({})
        const studio = windows.find(window => window.id === "studio") || ({})

        // 旧宿主没有试炼台接口，恢复窗口状态时直接关闭残留窗口。
        if (studio.open && typeof pluginApi.clearWaveStudioOverride !== "function") {
            pluginApi.closeWindow("studio")
            return
        }
        if (!Defaults.islandVisible(options)) {
            if (studio.open) {
                pluginApi.clearWaveStudioOverride()
                pluginApi.closeWindow("studio")
            }
            if (lock.open) pluginApi.closeWindow("lock")
            if (overlay.open) pluginApi.closeWindow("overlay")
            surfaceSignature = ""
            return
        }

        if (options.glassMode !== Defaults.GLASS_MODE_LIQUID && studio.open) {
            pluginApi.clearWaveStudioOverride()
            pluginApi.closeWindow("studio")
        }

        if (!options.locked && lock.open) {
            pluginApi.closeWindow("lock")
        }

        if (!overlay.visible) pluginApi.showWindow("overlay")

        const zoom = options.scalePercent / 100
        const blurEnabled = Defaults.effectiveBlur(options)
        const liquidEnabled = Defaults.effectiveLiquidGlass(options)
        const surface = {
            clickThrough: options.locked,
            altUnlockClickThrough: options.locked,
            nativeBlur: blurEnabled,
            liquidGlass: liquidEnabled,
            captureVisible: options.captureVisible
        }
        const nextSurfaceSig = JSON.stringify(surface)
        const clickThroughChanged = overlay.clickThrough !== options.locked
        if (!overlay.open || clickThroughChanged || surfaceSignature !== nextSurfaceSig) {
            surfaceSignature = nextSurfaceSig
            pluginApi.configureWindow("overlay", !overlay.open
                ? { clickThrough: options.locked, altUnlockClickThrough: options.locked, nativeBlur: blurEnabled, liquidGlass: liquidEnabled, captureVisible: options.captureVisible, cornerRadius: Math.round(Defaults.CAPSULE_HEIGHT * zoom / 2) }
                : surface)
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
