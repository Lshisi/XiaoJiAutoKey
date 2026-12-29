pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Window as QmlWindow
import XiaoJi.UI
import "ui"
import "ui/OverlayDefaults.js" as Defaults

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId

    // 在根 Item 上提取宿主窗口引用，确保子 Binding 目标指向真实 QQuickWindow 而非非 Item 的 Binding 自身。
    readonly property QtObject hostWindow: QmlWindow.Window.window
    readonly property bool windowVisible: hostWindow !== null
        && hostWindow.visible
        && hostWindow.visibility !== QmlWindow.Window.Minimized
    readonly property bool hostBackdropReady: hostWindow !== null
        && hostWindow.backdropReady === true
    readonly property bool hostGpuGlassActive: hostWindow !== null
        && hostWindow.gpuGlassActive === true
    readonly property string hostBackdropUrl: (hostWindow !== null
        && hostWindow.backdropUrl !== undefined)
        ? hostWindow.backdropUrl : ""
    readonly property int hostBackdropMargin: (hostWindow !== null
        && hostWindow.backdropMargin > 0)
        ? hostWindow.backdropMargin : 28
    readonly property rect hostBackdropRect: (hostWindow !== null
        && hostWindow.backdropRect !== undefined)
        ? hostWindow.backdropRect : Qt.rect(0, 0, 0, 0)
    readonly property point hostCursorPos: (hostWindow !== null
        && hostWindow.cursorLocalPos !== undefined)
        ? hostWindow.cursorLocalPos : Qt.point(0, 0)
    readonly property bool hostCursorNear: hostWindow !== null
        && hostWindow.cursorNear === true
    readonly property var appearance: model.appearance
    readonly property var overlayWindow: {
        const list = pluginApi.runtime.windows || []
        for (let i = 0; i < list.length; ++i) {
            if (list[i].id === windowId) return list[i]
        }
        return { open: false, visible: false, altUnlocked: false, x: 0, y: 0, width: Defaults.CANVAS_WIDTH, height: Defaults.COLLAPSED_CANVAS_HEIGHT }
    }
    readonly property var lockWindow: {
        const list = pluginApi.runtime.windows || []
        for (let i = 0; i < list.length; ++i) {
            if (list[i].id === "lock") return list[i]
        }
        return { open: false, visible: false, clickThrough: false }
    }
    readonly property bool altUnlocked: overlayWindow.altUnlocked === true
    readonly property string alignMode: Defaults.anchorAlignment(overlayWindow, pluginApi.runtime.screens)

    property bool effectiveHovered: false
    property int appliedWindowHeight: Defaults.COLLAPSED_CANVAS_HEIGHT
    property int appliedResetSeq: -1
    property string lastGeometrySignature: ""
    property string lastLockAnchorSignature: ""
    property bool lockWindowRequestedVisible: false

    // 统一阻尼弹簧状态：所有形变（外包络宽、顶栏高、总高、圆角、水滴分离/回融、融合脉冲）在同一时钟下 C1 连续推进，
    // 确保任意阶段被打断或连续联动时首尾位置与速度自然衔接，静止时自动停表零开销。
    property bool motionInitialized: false
    property real motionPendingDt: 0.0
    property real curEnvelopeWidth: Defaults.ISLAND_IDLE_WIDTH
    property real envWidthV: 0.0
    property real curHeaderHeight: Defaults.CAPSULE_HEIGHT
    property real headerHeightV: 0.0
    property real curPillHeight: Defaults.CAPSULE_HEIGHT
    property real pillHeightV: 0.0
    property real curRadius: Defaults.CAPSULE_HEIGHT / 2
    property real radiusV: 0.0

    property real dropletT: 0.0
    property real dropletV: 0.0
    property real closingDir: 0.0
    property real mergeGlowVal: 0.0
    property real mergeGlowV: 0.0
    property var pendingAckBannerId: 0
    property var pendingMergeCommitId: 0
    property bool dropletMergingOut: false
    property bool mergeGlowTriggered: false
    property var retainedBanner: ({})
    property int lastUnreadCount: 0
    property real showOpacity: 1.0

    // 缓存最近一次活跃的流光配置，流光淡出至 0 期间沿用原色板，避免熄灭途中跳变为默认门派色。
    property var activeWaveConfigCache: ({
        enabled: false,
        intensity: 0.85,
        hueWidth: 48,
        flow: 1.0,
        motionMode: 0,
        flowModeIndex: 0,
        textGuard: 0.64,
        innerTextureMode: 0,
        comets: true,
        formula: 3,
        lattice: { rings: 6, lattice: 4, waves: 5, arms: 3 },
        stain: "#47160A",
        hueA: "#FF963C",
        hueB: "#FF4F8F",
        bright: "#FFE178"
    })
    readonly property var effectiveWaveConfig: appearance.waveActive === true
        ? appearance.waveConfig
        : activeWaveConfigCache
    readonly property bool wantsFrostedWave: !appearance.liquidGlass
        && !appearance.transparentMode
        && windowVisible
        && appearance.waveActive === true

    readonly property bool canInteract: !appearance.locked || altUnlocked
    readonly property bool bannerVisible: (appearance.hasActiveBanner === true || dropletMergingOut) && !appearance.pinnedExpanded && !effectiveHovered
    readonly property var activeBannerDisplay: appearance.hasActiveBanner === true ? appearance.activeBanner : retainedBanner
    readonly property bool bannerActionableEffective: !!(activeBannerDisplay && activeBannerDisplay.actionable === true)
    readonly property bool expanded: appearance.pinnedExpanded || (canInteract && !bannerVisible && effectiveHovered)
    readonly property bool bannerAcking: (bannerVisible || dropletMergingOut) && pendingAckBannerId !== 0 && pendingAckBannerId === (activeBannerDisplay.id || 0)
    readonly property bool wantsDropletApart: appearance.hasActiveBanner === true && !dropletMergingOut && bannerVisible && bannerActionableEffective && !bannerAcking && canInteract
    readonly property real targetDropletT: wantsDropletApart ? 1.0 : 0.0

    readonly property real zoom: model.options.scalePercent / 100
    readonly property int canvasWidth: Math.round(Defaults.ISLAND_EXPANDED_WIDTH * zoom) + 2 * Defaults.CANVAS_PAD_X
    readonly property real totalBannerWidth: bannerActionableEffective
        ? Defaults.BANNER_ACTIONABLE_WIDTH
        : Defaults.BANNER_TRANSIENT_WIDTH
    readonly property real targetHeaderHeight: bannerVisible ? Defaults.BANNER_HEIGHT : Defaults.CAPSULE_HEIGHT
    readonly property real targetEnvelopeWidth: expanded
        ? Defaults.ISLAND_EXPANDED_WIDTH
        : (bannerVisible ? totalBannerWidth : appearance.compactWidth)
    readonly property real targetPillHeight: expanded
        ? (Defaults.CAPSULE_HEIGHT + Math.ceil(drawerContent.implicitHeight))
        : targetHeaderHeight
    readonly property real targetRadius: targetHeaderHeight / 2
    readonly property int targetCanvasHeight: Math.min(2048,
        Defaults.CANVAS_PAD_TOP + Math.ceil(targetPillHeight * zoom) + Defaults.CANVAS_PAD_BOTTOM)

    // 统一外包络宽 + 水滴回缩公式：无论紧凑胶囊、横幅、水滴分离/回融还是展开抽屉，主胶囊与水滴共用同一坐标基准，消除切换跳变。
    readonly property bool dropletActive: dropletT > 0.002
    readonly property real dropletPullDesign: curHeaderHeight * (1.0 + Defaults.DROPLET_GAP_RATIO) * Math.max(0.0, Math.min(1.08, dropletT))
    readonly property real curPillWidth: Math.max(148, curEnvelopeWidth - dropletPullDesign)
    readonly property real pillBaseLeft: Defaults.pillLeftFor(curEnvelopeWidth, alignMode, zoom)
    property real dropletHoverScale: (dropletHover.hovered && wantsDropletApart) ? 1.06 : 1.0
    Behavior on dropletHoverScale {
        enabled: root.appearance.animationsEnabled && root.windowVisible
        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
    }
    readonly property real dropletRadiusDesign: (curHeaderHeight * 0.5) * dropletHoverScale
    readonly property real dropletCenterWinX: pillBaseLeft + (curEnvelopeWidth - curHeaderHeight * 0.5) * zoom
    readonly property real dropletCenterWinY: Defaults.CANVAS_PAD_TOP + curHeaderHeight * 0.5 * zoom
    readonly property point liveMergeGlowPos: Qt.point(pill.x + pill.width * root.zoom, root.dropletCenterWinY)
    readonly property bool dropletInteractiveVisible: bannerVisible && dropletT > 0.16 && bannerActionableEffective && !dropletMergingOut
    readonly property bool dropletHitSplit: dropletActive && bannerVisible && bannerActionableEffective && dropletT > 0.22 && !bannerAcking && !dropletMergingOut
    readonly property real dropletMeltKPx: {
        if (dropletT <= 0.002) return 0.0
        const t = Math.max(0.0, Math.min(1.08, dropletT))
        const s1 = Math.max(0.0, Math.min(1.0, t / 0.15))
        const smOpen = s1 * s1 * (3.0 - 2.0 * s1)
        const s2 = Math.max(0.0, Math.min(1.0, (t - 0.78) / 0.22))
        const smSnap = s2 * s2 * (3.0 - 2.0 * s2)
        const bridge = curHeaderHeight * 0.36 * smOpen * (1.0 - smSnap)
        const dip = Math.hypot(curHeaderHeight * 0.5, dropletPullDesign * 0.5) - curHeaderHeight * 0.5
        const kDesign = bridge * (1.0 - closingDir) + Math.min(bridge, 4.0 * dip) * closingDir
        return Math.max(0.05, kDesign * zoom)
    }

    // 任意宽高、圆角、水滴或横幅淡出形变期间均由胶囊内联锁扣逐帧平滑跟随，完全落稳后再原地交回独立伴生锁窗。
    readonly property bool heightMorphing: Math.abs(curPillHeight - targetPillHeight) > 0.35
        || Math.abs(pillHeightV) > 0.5
    readonly property bool geometryMorphing: Math.abs(curEnvelopeWidth - targetEnvelopeWidth) > 0.35
        || Math.abs(envWidthV) > 0.5
        || heightMorphing
        || Math.abs(curHeaderHeight - targetHeaderHeight) > 0.2
        || Math.abs(headerHeightV) > 0.5
        || Math.abs(curRadius - targetRadius) > 0.2
        || Math.abs(radiusV) > 0.5
        || Math.abs(dropletT - targetDropletT) > 0.002
        || Math.abs(dropletV) > 0.002
        || dropletMergingOut
    readonly property bool pillMorphing: geometryMorphing
        || dropletActive
        || bannerBar.opacity > 0.01
    readonly property bool companionLockWanted: windowVisible
        && overlayWindow.open === true
        && appearance.islandVisible === true
        && appearance.locked === true
        && !bannerVisible
        && !altUnlocked
        && !(expanded && !appearance.pinnedExpanded)
        && !pillMorphing
    readonly property bool useInlineLock: !appearance.locked
        || altUnlocked
        || !companionLockWanted
        || lockWindow.visible !== true
    readonly property bool glassInteractiveActive: moveDrag.active || pillMorphing
    readonly property bool glassLowPowerScene: appearance.gameForeground === true
        || (appearance.locked === true && !altUnlocked)
    readonly property var glassFpsTargets: Defaults.resolveGlassFps(
        appearance.glassFpsMode,
        glassInteractiveActive,
        glassLowPowerScene,
        appearance.performanceMode === true && !hostGpuGlassActive,
        appearance.animationsEnabled
    )

    implicitWidth: canvasWidth
    implicitHeight: targetCanvasHeight

    OverlayModel {
        id: model
        pluginApi: root.pluginApi
        liveWindowVisible: root.windowVisible
        drawerOpen: model.options.pinnedExpanded || root.effectiveHovered || drawerFadeAnim.running
    }

    // 同步胶囊实时弹簧动画框给宿主圆角模糊层（磨砂模糊或降级回退态），避免系统模糊窗按终态 contentInsets 提前弹出大矩形。
    Binding {
        target: root.hostWindow
        property: "liveBlurRect"
        value: Qt.rect(pill.x, pill.y, pill.width * root.zoom, pill.height * root.zoom)
        when: root.hostWindow !== null
        restoreMode: Binding.RestoreNone
    }
    Binding {
        target: root.hostWindow
        property: "liveBlurRadius"
        value: pill.radius * root.zoom
        when: root.hostWindow !== null
        restoreMode: Binding.RestoreNone
    }
    Binding {
        target: root.hostWindow
        property: "backdropFps"
        value: root.glassFpsTargets.backdropFps
        when: root.hostWindow !== null && root.windowVisible && root.appearance.liquidGlass
        restoreMode: Binding.RestoreNone
    }

    Behavior on showOpacity {
        enabled: root.appearance.animationsEnabled && root.windowVisible
        NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
    }

    function stepDampedSpring(pos, vel, target, omega, zeta, dt, epsPos, epsVel) {
        const h = Math.min(dt, 0.032)
        const f = 1.0 + 2.0 * h * zeta * omega
        const oo = omega * omega
        const hoo = h * oo
        const hhoo = h * hoo
        const inv = 1.0 / (f + hhoo)
        let nx = (f * pos + h * vel + hhoo * target) * inv
        let nv = (vel + hoo * (target - pos)) * inv
        if (Math.abs(nx - target) < epsPos && Math.abs(nv) < epsVel) {
            nx = target
            nv = 0.0
        }
        return { x: nx, v: nv }
    }

    function snapMotionToTargets() {
        curEnvelopeWidth = targetEnvelopeWidth
        envWidthV = 0.0
        curHeaderHeight = targetHeaderHeight
        headerHeightV = 0.0
        curPillHeight = targetPillHeight
        pillHeightV = 0.0
        curRadius = targetRadius
        radiusV = 0.0
        if (!wantsDropletApart) {
            dropletT = 0.0
            dropletV = 0.0
            closingDir = 1.0
        } else if (!appearance.animationsEnabled) {
            dropletT = 1.0
            dropletV = 0.0
            closingDir = 0.0
        }
        if (!appearance.animationsEnabled) {
            mergeGlowVal = 0.0
            mergeGlowV = 0.0
        }
        motionInitialized = true
    }

    function finishDropletMerge() {
        mergeSafetyTimer.stop()
        const commitId = pendingMergeCommitId
        pendingMergeCommitId = 0
        pendingAckBannerId = 0
        dropletMergingOut = false
        mergeGlowTriggered = false
        if (commitId && pluginApi.active) {
            pluginApi.activateNotification(commitId)
        }
        Qt.callLater(syncWindowEnvelope)
    }

    function triggerDropletAccept() {
        if (!bannerVisible || !bannerActionableEffective || bannerAcking || dropletMergingOut) return
        const id = activeBannerDisplay.id || 0
        if (!id) return
        if (!appearance.animationsEnabled || dropletT <= 0.02) {
            if (pluginApi.active) pluginApi.activateNotification(id)
            return
        }
        retainedBanner = activeBannerDisplay
        pendingAckBannerId = id
        pendingMergeCommitId = id
        dropletMergingOut = true
        mergeGlowTriggered = false
        mergeSafetyTimer.restart()
        Qt.callLater(syncWindowEnvelope)
    }

    // 兜底定时器：仅防止极端掉帧或窗口隐藏打断时回融状态滞留，正常情况下由弹簧抵达回融阈值后零停顿收尾。
    Timer {
        id: mergeSafetyTimer
        interval: 460
        repeat: false
        onTriggered: {
            root.dropletT = 0.0
            root.dropletV = 0.0
            root.finishDropletMerge()
        }
    }

    FrameAnimation {
        id: motionAnim
        running: root.windowVisible && (
            root.geometryMorphing
            || root.mergeGlowVal > 0.002
            || Math.abs(root.mergeGlowV) > 0.001
        )
        onTriggered: {
            if (!root.appearance.animationsEnabled) {
                root.motionPendingDt = 0.0
                root.snapMotionToTargets()
                if (root.dropletMergingOut) root.finishDropletMerge()
                else Qt.callLater(root.syncWindowEnvelope)
                return
            }
            let dt = Math.min(0.04, Math.max(0.001, frameTime))
            const targetMotionFps = root.appearance.liquidGlass
                ? (root.glassFpsTargets.motionFps || 0)
                : 60
            if (targetMotionFps > 0) {
                const rawDt = Math.max(0.0, frameTime)
                root.motionPendingDt += rawDt
                const minStep = 1.0 / targetMotionFps
                if (root.motionPendingDt + rawDt * 0.45 < minStep) return
                dt = Math.min(0.04, Math.max(0.001, root.motionPendingDt))
                root.motionPendingDt = 0.0
            } else {
                root.motionPendingDt = 0.0
            }

            // 1. 外包络宽度：展开略带克制弹性，收起临界阻尼干脆落稳，切换目标时延续当前速度无跳变。
            if (Math.abs(root.curEnvelopeWidth - root.targetEnvelopeWidth) > 0.05 || Math.abs(root.envWidthV) > 0.05) {
                const growingW = root.targetEnvelopeWidth >= root.curEnvelopeWidth
                const sw = root.stepDampedSpring(
                    root.curEnvelopeWidth, root.envWidthV, root.targetEnvelopeWidth,
                    growingW ? 16.5 : 17.5, growingW ? 0.86 : 0.94, dt, 0.25, 0.4)
                root.curEnvelopeWidth = sw.x
                root.envWidthV = sw.v
            } else {
                root.curEnvelopeWidth = root.targetEnvelopeWidth
                root.envWidthV = 0.0
            }

            // 2. 顶栏高度与圆角：与包络宽高同频推进，避免玻璃倒角 restHeight 与胶囊圆角错拍。
            if (Math.abs(root.curHeaderHeight - root.targetHeaderHeight) > 0.05 || Math.abs(root.headerHeightV) > 0.05) {
                const sh = root.stepDampedSpring(
                    root.curHeaderHeight, root.headerHeightV, root.targetHeaderHeight,
                    17.0, 0.92, dt, 0.15, 0.3)
                root.curHeaderHeight = sh.x
                root.headerHeightV = sh.v
            } else {
                root.curHeaderHeight = root.targetHeaderHeight
                root.headerHeightV = 0.0
            }

            if (Math.abs(root.curRadius - root.targetRadius) > 0.05 || Math.abs(root.radiusV) > 0.05) {
                const sr = root.stepDampedSpring(
                    root.curRadius, root.radiusV, root.targetRadius,
                    17.0, 0.92, dt, 0.15, 0.3)
                root.curRadius = sr.x
                root.radiusV = sr.v
            } else {
                root.curRadius = root.targetRadius
                root.radiusV = 0.0
            }

            // 3. 总高度（含抽屉展开/收起及通知↔明细切换的高度自适应）。
            if (Math.abs(root.curPillHeight - root.targetPillHeight) > 0.05 || Math.abs(root.pillHeightV) > 0.05) {
                const growingH = root.targetPillHeight >= root.curPillHeight
                const sph = root.stepDampedSpring(
                    root.curPillHeight, root.pillHeightV, root.targetPillHeight,
                    growingH ? 16.5 : 18.0, growingH ? 0.88 : 0.95, dt, 0.25, 0.4)
                root.curPillHeight = sph.x
                root.pillHeightV = sph.v
            } else {
                root.curPillHeight = root.targetPillHeight
                root.pillHeightV = 0.0
            }

            // 4. 右侧液态水滴分离/回融：回融采用近临界阻尼消除负向过冲与停顿，抵达接触阈值零延迟衔接缩回阶段。
            if (Math.abs(root.dropletT - root.targetDropletT) > 0.0008 || Math.abs(root.dropletV) > 0.001 || root.dropletMergingOut) {
                if (root.wantsDropletApart) {
                    root.closingDir = Math.max(0.0, root.closingDir - dt * 10.0)
                    const sp = root.stepDampedSpring(root.dropletT, root.dropletV, 1.0, 6.2, 0.74, dt, 0.0008, 0.001)
                    root.dropletT = sp.x
                    root.dropletV = sp.v
                } else {
                    root.closingDir = Math.min(1.0, root.closingDir + dt * 12.0)
                    const sp = root.stepDampedSpring(root.dropletT, root.dropletV, 0.0, 14.5, 0.94, dt, 0.0008, 0.001)
                    root.dropletT = Math.max(0.0, sp.x)
                    root.dropletV = root.dropletT <= 0.0 ? 0.0 : sp.v
                    // 仅在点击水滴确认跳转回融且水滴与主胶囊相融瞬间点亮融合脉冲高光。
                    if (root.pendingAckBannerId !== 0 && !root.mergeGlowTriggered && root.dropletT <= 0.44) {
                        root.mergeGlowTriggered = true
                        root.mergeGlowVal = 1.0
                        root.mergeGlowV = 0.0
                    }
                    if (root.dropletMergingOut && root.dropletT <= 0.025) {
                        root.dropletT = 0.0
                        root.dropletV = 0.0
                        root.finishDropletMerge()
                    }
                }
            }

            // 5. 水滴融合高光脉冲自然衰减（锚点随胶囊右边缘实时跟随）。
            if (root.mergeGlowVal > 0.001 || Math.abs(root.mergeGlowV) > 0.001) {
                const gs = root.stepDampedSpring(root.mergeGlowVal, root.mergeGlowV, 0.0, 8.5, 0.88, dt, 0.001, 0.001)
                root.mergeGlowVal = Math.max(0.0, gs.x)
                root.mergeGlowV = gs.v
            }
        }
        onRunningChanged: if (!running) {
            root.motionPendingDt = 0.0
            Qt.callLater(root.syncWindowEnvelope)
            Qt.callLater(root.syncLockCompanion)
        }
    }

    onAppearanceChanged: {
        if (appearance.waveActive === true && appearance.waveConfig) {
            activeWaveConfigCache = appearance.waveConfig
        }
        if (!appearance.animationsEnabled && (geometryMorphing || dropletMergingOut)) {
            snapMotionToTargets()
            if (dropletMergingOut) finishDropletMerge()
        }
        if (!canInteract && effectiveHovered) {
            hoverExpandTimer.stop()
            hoverCollapseTimer.stop()
            effectiveHovered = false
        }
        if (appearance.unreadCount > lastUnreadCount) {
            drawerContent.peekEngineDetails = false
        }
        lastUnreadCount = appearance.unreadCount
        if (appearance.hasActiveBanner === true) {
            if (expanded) {
                // 抽屉已展开展示通知列表时直接消化横幅计时，避免收起抽屉后重复播放已读/已见横幅动画。
                if (pluginApi.active) Qt.callLater(() => pluginApi.dismissBanner())
            } else {
                const incomingId = appearance.activeBanner.id || 0
                if (dropletMergingOut && incomingId !== 0 && incomingId !== (retainedBanner.id || 0)) {
                    // 新通知到来打断上一轮回融收尾，从当前 dropletT 与速度平滑反转接管展示。
                    mergeSafetyTimer.stop()
                    dropletMergingOut = false
                    pendingAckBannerId = 0
                    pendingMergeCommitId = 0
                    mergeGlowTriggered = false
                }
                retainedBanner = appearance.activeBanner
            }
        } else if (!dropletMergingOut) {
            // 横幅自动超时或被忽略时，若右侧水滴仍处于分离态，保持横幅视觉快照直到完整回融后零停顿缩回。
            if (dropletT > 0.02 && retainedBanner && retainedBanner.actionable === true
                && !appearance.pinnedExpanded && !effectiveHovered && appearance.animationsEnabled && windowVisible) {
                dropletMergingOut = true
                mergeGlowTriggered = false
                mergeSafetyTimer.restart()
            } else {
                pendingAckBannerId = 0
                pendingMergeCommitId = 0
            }
        }
        Qt.callLater(syncWindowEnvelope)
    }

    onAltUnlockedChanged: {
        if (!altUnlocked && appearance.locked && effectiveHovered) {
            hoverExpandTimer.stop()
            hoverCollapseTimer.stop()
            effectiveHovered = false
        }
        Qt.callLater(syncWindowEnvelope)
    }

    onExpandedChanged: {
        if (expanded) {
            if (dropletMergingOut) {
                finishDropletMerge()
            }
            if (appearance.hasActiveBanner === true && pluginApi.active) {
                // 展开抽屉接管通知后清理横幅定时，防止收起抽屉时再次重播同一横幅。
                Qt.callLater(() => pluginApi.dismissBanner())
            }
        }
        // 扩张窗口包络同步提前执行，避免首帧抽屉底部被旧窗口高度裁切。
        if (targetCanvasHeight > appliedWindowHeight) syncWindowEnvelope()
        else Qt.callLater(syncWindowEnvelope)
    }

    onWindowVisibleChanged: {
        if (!windowVisible) {
            hoverExpandTimer.stop()
            hoverCollapseTimer.stop()
            motionPendingDt = 0.0
            effectiveHovered = false
            if (dropletMergingOut) finishDropletMerge()
            showOpacity = appearance.animationsEnabled ? 0.0 : 1.0
        } else {
            snapMotionToTargets()
            if (appearance.animationsEnabled) {
                showOpacity = 0.0
                Qt.callLater(() => { if (root.windowVisible) root.showOpacity = 1.0 })
            } else {
                showOpacity = 1.0
            }
            syncWindowEnvelope()
        }
        Qt.callLater(syncLockCompanion)
    }

    onCompanionLockWantedChanged: {
        if (!companionLockWanted) syncLockCompanion()
        else Qt.callLater(syncLockCompanion)
    }

    onDropletHitSplitChanged: Qt.callLater(syncWindowEnvelope)

    onHeightMorphingChanged: {
        if (!heightMorphing && targetCanvasHeight < appliedWindowHeight) {
            Qt.callLater(syncWindowEnvelope)
        }
    }

    onTargetCanvasHeightChanged: {
        if (targetCanvasHeight > appliedWindowHeight) syncWindowEnvelope()
        else Qt.callLater(syncWindowEnvelope)
    }
    onCanvasWidthChanged: Qt.callLater(syncWindowEnvelope)
    onOverlayWindowChanged: {
        if (overlayWindow.open && appliedResetSeq < 0) Qt.callLater(syncWindowEnvelope)
        if (overlayWindow.open) Qt.callLater(syncLockCompanion)
    }
    onLockWindowChanged: {
        if (lockWindow.visible) lockWindowRequestedVisible = false
        if (companionLockWanted) Qt.callLater(syncLockCompanion)
    }
    onTargetEnvelopeWidthChanged: {
        Qt.callLater(syncWindowEnvelope)
        Qt.callLater(syncLockCompanion)
    }
    onAlignModeChanged: {
        Qt.callLater(syncWindowEnvelope)
        Qt.callLater(syncLockCompanion)
    }
    onZoomChanged: Qt.callLater(syncLockCompanion)
    Component.onCompleted: {
        if (appearance.waveActive === true && appearance.waveConfig) {
            activeWaveConfigCache = appearance.waveConfig
        }
        snapMotionToTargets()
        Qt.callLater(syncWindowEnvelope)
        Qt.callLater(syncLockCompanion)
    }

    // 主浮窗统一协调伴生锁窗显隐与落稳锚点：形变、横幅或按住 Alt 期间由内联锁扣平滑接管，落稳后再原地切换回伴生锁窗。
    function syncLockCompanion() {
        if (!pluginApi.active) return
        if (!appearance.locked || !windowVisible || !appearance.islandVisible) {
            if (lockWindow.open || lockWindow.visible || lockWindowRequestedVisible || lastLockAnchorSignature !== "") {
                const shouldClose = lockWindow.open || lockWindowRequestedVisible
                lastLockAnchorSignature = ""
                lockWindowRequestedVisible = false
                if (shouldClose) pluginApi.closeWindow("lock")
            }
            return
        }
        if (!companionLockWanted) {
            if (lockWindow.visible || lockWindowRequestedVisible || lastLockAnchorSignature !== "") {
                const shouldHide = lockWindow.open || lockWindow.visible || lockWindowRequestedVisible
                lastLockAnchorSignature = ""
                lockWindowRequestedVisible = false
                if (shouldHide) pluginApi.hideWindow("lock")
            }
            return
        }
        const offset = Defaults.lockAnchorOffset(targetEnvelopeWidth, alignMode, zoom)
        const anchor = {
            anchorWindow: "overlay",
            anchorX: offset.x,
            anchorY: offset.y,
            clickThrough: false
        }
        const nextAnchorSig = JSON.stringify(anchor)
        const attachLock = !lockWindow.open || lastLockAnchorSignature === ""
        if (!lockWindow.open) {
            pluginApi.showWindow("lock")
            pluginApi.hideWindow("lock")
        }
        if (attachLock || lockWindow.clickThrough || lastLockAnchorSignature !== nextAnchorSig) {
            lastLockAnchorSignature = nextAnchorSig
            pluginApi.configureWindow("lock", anchor)
        }
        if (attachLock || (!lockWindow.visible && !lockWindowRequestedVisible)) {
            lockWindowRequestedVisible = true
            pluginApi.showWindow("lock")
        }
    }

    // 一次提交缩放后的边距、命中区（含分离水滴双矩形，中间 0.25H 裂隙保持穿透）和位置。
    function syncWindowEnvelope() {
        if (!pluginApi.active || !overlayWindow.open) return
        const options = model.options
        const firstPlacement = !options.islandPlaced && (pluginApi.settings.legacyOverlayImported !== true
            || (overlayWindow.width > 0 && overlayWindow.width < Defaults.ISLAND_IDLE_WIDTH))
        const reset = firstPlacement || options.positionResetPending === true
            || (appliedResetSeq >= 0 && options.positionResetSeq !== appliedResetSeq)
        const alignment = reset ? "center" : alignMode
        const morphRunning = geometryMorphing
        const desiredHeight = (targetCanvasHeight >= appliedWindowHeight || !heightMorphing)
            ? targetCanvasHeight
            : appliedWindowHeight
        const envelopeWidthDesign = targetEnvelopeWidth
        const settledTotalW = Math.round(envelopeWidthDesign * zoom)
        const settledH = Math.round(targetPillHeight * zoom)
        const settledLeft = Math.round(Defaults.pillLeftFor(envelopeWidthDesign, alignment, zoom))
        const splitBlurBackdrop = !appearance.liquidGlass && dropletHitSplit
        const bodyDesignWidth = Math.max(148, envelopeWidthDesign - targetHeaderHeight * (1.0 + Defaults.DROPLET_GAP_RATIO))
        const settledBackdropW = splitBlurBackdrop ? Math.round(bodyDesignWidth * zoom) : settledTotalW
        const insets = {
            left: settledLeft,
            top: Defaults.CANVAS_PAD_TOP,
            right: Math.max(0, canvasWidth - settledLeft - settledBackdropW),
            bottom: Math.max(0, desiredHeight - Defaults.CANVAS_PAD_TOP - settledH)
        }

        const hitRegions = []
        if (dropletHitSplit) {
            const bodyHitW = Math.round(curPillWidth * zoom)
            const dropDiameter = Math.ceil(dropletRadiusDesign * 2 * zoom)
            hitRegions.push({ x: Math.round(pillBaseLeft), y: Defaults.CANVAS_PAD_TOP, width: bodyHitW, height: settledH })
            hitRegions.push({
                x: Math.round(dropletCenterWinX - dropDiameter * 0.5),
                y: Math.round(dropletCenterWinY - dropDiameter * 0.5),
                width: dropDiameter,
                height: dropDiameter
            })
        } else {
            const hitWidth = morphRunning ? canvasWidth - 2 * Defaults.CANVAS_PAD_X : settledTotalW
            const hitLeft = morphRunning ? Defaults.CANVAS_PAD_X : settledLeft
            const hitHeight = morphRunning
                ? Math.max(settledH, desiredHeight - Defaults.CANVAS_PAD_TOP - Defaults.CANVAS_PAD_BOTTOM)
                : settledH
            hitRegions.push({ x: hitLeft, y: Defaults.CANVAS_PAD_TOP, width: hitWidth, height: hitHeight })
        }
        const radiusInt = Math.round(targetRadius * zoom)

        const payload = {
            width: canvasWidth,
            height: desiredHeight,
            cornerRadius: radiusInt,
            contentInsets: insets,
            hitRegions: hitRegions
        }
        const sig = JSON.stringify(payload)
        if (!reset && sig === lastGeometrySignature) return
        if (reset) {
            payload.resetPosition = true
            payload.dockCorner = "topCenter"
        } else if (overlayWindow.width !== canvasWidth) {
            const anchor = alignment === "left" ? 0 : alignment === "right" ? 1 : 0.5
            payload.x = Math.round(overlayWindow.x + (overlayWindow.width - canvasWidth) * anchor)
        }
        if (!pluginApi.configureWindow(windowId, payload)) return
        lastGeometrySignature = sig
        appliedWindowHeight = desiredHeight
        appliedResetSeq = options.positionResetSeq
        if (firstPlacement || options.positionResetPending) {
            const ack = {}
            if (firstPlacement) ack.islandPlaced = true
            if (options.positionResetPending) ack.positionResetPending = false
            pluginApi.saveSettings(ack)
        }
    }

    Timer {
        id: hoverExpandTimer
        interval: capsuleBar.inlineLockHovered ? 200 : (root.bannerVisible ? 260 : 45)
        repeat: false
        onTriggered: {
            if (root.canInteract && !root.bannerAcking && !root.dropletMergingOut && pillHover.hovered && !dropletHover.hovered && !moveDrag.active) {
                root.effectiveHovered = true
            }
        }
    }

    Timer {
        id: hoverCollapseTimer
        interval: 150
        repeat: false
        onTriggered: {
            if (!pillHover.hovered && !dropletHover.hovered && !moveDrag.active) {
                root.effectiveHovered = false
            }
        }
    }

    // 紧致裁剪着色器视口，同时覆盖主胶囊与右侧分离水滴及浮影包围盒。
    Loader {
        id: glassLoader
        readonly property real rightMostEdge: Math.max(
            pill.x + pill.width * root.zoom,
            root.dropletActive
                ? (root.dropletCenterWinX + root.dropletRadiusDesign * root.zoom)
                : 0
        )
        x: Math.max(0, Math.floor(pill.x - Defaults.CANVAS_PAD_X))
        y: 0
        width: Math.max(1, Math.min(root.width - x, Math.ceil(rightMostEdge - x + Defaults.CANVAS_PAD_X)))
        height: Math.max(1, Math.min(root.height, Math.ceil(pill.y + pill.height * root.zoom + Defaults.CANVAS_PAD_BOTTOM)))
        opacity: root.showOpacity
        active: root.appearance.liquidGlass && root.windowVisible
        sourceComponent: OverlayGlass {
            backdrop: root.hostBackdropUrl
            hasBackdrop: root.hostBackdropReady
            gpuDirectActive: root.hostGpuGlassActive
            sampleMargin: root.hostBackdropMargin
            backdropRect: root.hostBackdropRect
            fullWindowSize: Qt.size(root.width, root.height)
            viewportOffset: Qt.point(glassLoader.x, glassLoader.y)
            canvasSize: Qt.size(glassLoader.width, glassLoader.height)
            panelRect: Qt.rect(pill.x - glassLoader.x, pill.y - glassLoader.y, pill.width * root.zoom, pill.height * root.zoom)
            cornerRadius: pill.radius * root.zoom
            restHeight: root.curHeaderHeight * root.zoom
            castShadow: true
            pointerPos: dropletHover.hovered
                ? Qt.point(dropletButton.x - glassLoader.x + dropletHover.point.position.x,
                           dropletButton.y - glassLoader.y + dropletHover.point.position.y)
                : (pillHover.hovered
                    ? Qt.point(pill.x - glassLoader.x + pillHover.point.position.x * root.zoom,
                               pill.y - glassLoader.y + pillHover.point.position.y * root.zoom)
                    : (root.hostCursorNear
                        ? Qt.point(root.hostCursorPos.x - glassLoader.x, root.hostCursorPos.y - glassLoader.y)
                        : Qt.point(-1024, -1024)))
            pointerNear: root.hostCursorNear || pillHover.hovered || dropletHover.hovered
            pointerHovered: pillHover.hovered || dropletHover.hovered
            pointerPressed: pillTap.pressed || dropletTap.pressed || moveDrag.active
            animationsEnabled: root.appearance.animationsEnabled
            surfaceColor: root.appearance.glassTintColor
            materialOpacity: root.appearance.alpha
            lightMode: root.appearance.isLightSurface
            accentColor: root.appearance.glassRimAccent
            accentGlow: root.appearance.glassAccentGlow

            dropletCenter: Qt.point(root.dropletCenterWinX - glassLoader.x, root.dropletCenterWinY - glassLoader.y)
            dropletRadius: root.dropletActive ? (root.dropletRadiusDesign * root.zoom) : 0.0
            dropletMeltK: root.dropletMeltKPx
            mergeGlowOrigin: Qt.point(root.liveMergeGlowPos.x - glassLoader.x, root.liveMergeGlowPos.y - glassLoader.y)
            mergeGlowStrength: root.mergeGlowVal

            waveEnabled: root.appearance.waveActive === true
            waveMaxFps: root.glassFpsTargets.waveMaxFps
            waveIntensity: root.effectiveWaveConfig.intensity
            waveHueWidth: root.effectiveWaveConfig.hueWidth * root.zoom
            waveFlow: root.effectiveWaveConfig.flow
            waveMotionMode: root.effectiveWaveConfig.motionMode
            waveFlowMode: root.effectiveWaveConfig.flowModeIndex
            waveTextGuard: root.effectiveWaveConfig.textGuard
            waveInnerTexture: root.effectiveWaveConfig.innerTextureMode
            waveComets: root.effectiveWaveConfig.comets
            waveFormula: root.effectiveWaveConfig.formula
            waveLattice: Qt.vector4d(
                root.effectiveWaveConfig.lattice.rings,
                root.effectiveWaveConfig.lattice.lattice,
                root.effectiveWaveConfig.lattice.waves,
                root.effectiveWaveConfig.lattice.arms
            )
            waveStainColor: root.effectiveWaveConfig.stain
            waveHueAColor: root.effectiveWaveConfig.hueA
            waveHueBColor: root.effectiveWaveConfig.hueB
            waveBrightColor: root.effectiveWaveConfig.bright

            Behavior on surfaceColor {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
            Behavior on accentColor {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }
    }

    readonly property color liquidHitLayerColor: root.canInteract
        ? (root.appearance.isLightSurface ? Qt.rgba(1, 1, 1, 1 / 255) : Qt.rgba(12 / 255, 15 / 255, 22 / 255, 1 / 255))
        : Qt.rgba(0, 0, 0, 0)

    Rectangle {
        id: pill
        y: Defaults.CANVAS_PAD_TOP
        x: root.pillBaseLeft
        transformOrigin: Item.TopLeft
        scale: root.zoom
        width: root.curPillWidth
        height: root.curPillHeight
        radius: root.curRadius
        opacity: root.showOpacity
        color: root.appearance.liquidGlass ? root.liquidHitLayerColor : root.appearance.cardBg
        border.width: (!root.appearance.liquidGlass && root.appearance.showRim) ? 1 : 0
        border.color: root.appearance.rimColor
        clip: true

        Behavior on color {
            enabled: root.appearance.animationsEnabled && root.windowVisible && !root.appearance.liquidGlass
            ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
        }

        Behavior on border.color {
            enabled: root.appearance.animationsEnabled && root.windowVisible
            ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
        }

        // 磨砂模糊与纯色性能模式下的零着色器柔和双色渐变底衬：彻底避免加载 129KB 折射着色器，静止时 0 CPU 重绘。
        Rectangle {
            id: frostedWaveTint
            readonly property color hueAColor: root.effectiveWaveConfig.hueA
            readonly property color hueBColor: root.effectiveWaveConfig.hueB
            readonly property color stainColor: root.effectiveWaveConfig.stain
            readonly property real waveStrength: Math.max(0.0, Math.min(1.0, root.effectiveWaveConfig.intensity))
            readonly property real centerCalm: 1.0 - 0.55 * Math.max(0.45, Math.min(0.95, root.effectiveWaveConfig.textGuard))
            property real fadeProgress: root.wantsFrostedWave ? 1.0 : 0.0
            anchors.fill: parent
            anchors.margins: pill.border.width
            radius: Math.max(0, pill.radius - pill.border.width)
            opacity: fadeProgress
            visible: !root.appearance.liquidGlass && !root.appearance.transparentMode && opacity > 0.005
            Accessible.ignored: true

            Behavior on fadeProgress {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                NumberAnimation {
                    duration: root.wantsFrostedWave ? 180 : 280
                    easing.type: Easing.OutCubic
                }
            }

            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop {
                    position: 0.0
                    color: Qt.alpha(frostedWaveTint.hueAColor, (root.appearance.isLightSurface ? 0.24 : 0.34) * frostedWaveTint.waveStrength)
                }
                GradientStop {
                    position: 0.5
                    color: Qt.alpha(frostedWaveTint.stainColor, (root.appearance.isLightSurface ? 0.10 : 0.18) * frostedWaveTint.waveStrength * frostedWaveTint.centerCalm)
                }
                GradientStop {
                    position: 1.0
                    color: Qt.alpha(frostedWaveTint.hueBColor, (root.appearance.isLightSurface ? 0.22 : 0.32) * frostedWaveTint.waveStrength)
                }
            }
        }

        Rectangle {
            anchors.top: parent.top
            anchors.topMargin: 1
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.leftMargin: Math.min(parent.radius, 14)
            anchors.rightMargin: Math.min(parent.radius, 14)
            height: 1
            visible: !root.appearance.liquidGlass && root.appearance.showSpecular
            color: root.appearance.specularColor
            Accessible.ignored: true
            Behavior on color {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }

        HoverHandler {
            id: pillHover
            enabled: root.canInteract
            onHoveredChanged: {
                if (hovered) {
                    hoverCollapseTimer.stop()
                    if (root.canInteract && !root.bannerAcking && !root.dropletMergingOut && !root.effectiveHovered && !root.appearance.pinnedExpanded && !moveDrag.active) {
                        hoverExpandTimer.restart()
                    }
                } else {
                    hoverExpandTimer.stop()
                    if (root.effectiveHovered && !moveDrag.active) {
                        hoverCollapseTimer.restart()
                    }
                }
            }
        }

        DragHandler {
            id: moveDrag
            target: null
            enabled: !root.appearance.locked
            acceptedButtons: Qt.LeftButton
            onActiveChanged: {
                if (active) {
                    hoverExpandTimer.stop()
                    hoverCollapseTimer.stop()
                    root.pluginApi.startWindowMove(root.windowId)
                } else if (!pillHover.hovered && root.effectiveHovered) {
                    hoverCollapseTimer.restart()
                }
            }
        }

        TapHandler {
            id: pillTap
            enabled: root.canInteract
            acceptedButtons: Qt.LeftButton
            onSingleTapped: {
                if (root.bannerVisible) {
                    if (root.dropletMergingOut) return
                    if (root.bannerActionableEffective) {
                        root.triggerDropletAccept()
                    } else {
                        root.pluginApi.dismissBanner()
                    }
                    return
                }
                if (root.canInteract && !root.appearance.pinnedExpanded && !root.effectiveHovered) {
                    hoverExpandTimer.stop()
                    hoverCollapseTimer.stop()
                    root.effectiveHovered = true
                }
            }
            onDoubleTapped: {
                if (!root.bannerVisible) {
                    root.pluginApi.navigate(root.appearance.defaultPage)
                }
            }
        }

        IslandCapsuleBar {
            id: capsuleBar
            anchors.left: parent.left
            anchors.right: parent.right
            y: Math.round((root.curHeaderHeight - height) * 0.5)
            height: Defaults.CAPSULE_HEIGHT
            opacity: root.bannerVisible ? 0.0 : 1.0
            visible: opacity > 0.01
            appearance: root.appearance
            rateText: model.liveRateText
            equalizerAmplitude: model.liveEqualizerAmplitude
            eqPhase: model.liveEqPhase
            useInlineLock: root.useInlineLock
            Behavior on opacity {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
            onInlineLockHoveredChanged: {
                if (pillHover.hovered && !root.effectiveHovered && !root.appearance.pinnedExpanded) {
                    hoverExpandTimer.restart()
                }
            }
            onLockToggleRequested: {
                hoverExpandTimer.stop()
                hoverCollapseTimer.stop()
                if (!root.appearance.locked) {
                    root.effectiveHovered = false
                }
                root.pluginApi.saveSetting("locked", !root.appearance.locked)
            }
        }

        IslandNotificationBanner {
            id: bannerBar
            anchors.left: parent.left
            anchors.right: parent.right
            y: Math.round((root.curHeaderHeight - height) * 0.5)
            height: Defaults.BANNER_HEIGHT
            opacity: root.bannerVisible ? 1.0 : 0.0
            visible: opacity > 0.01
            appearance: root.appearance
            bannerData: root.activeBannerDisplay
            lockedHintVisible: root.appearance.locked && !root.altUnlocked && root.bannerActionableEffective
            Behavior on opacity {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
        }

        Item {
            id: drawerWrapper
            anchors.top: capsuleBar.bottom
            anchors.left: parent.left
            anchors.right: parent.right
            height: drawerContent.implicitHeight
            visible: root.expanded || drawerFadeAnim.running || opacity > 0.01
            opacity: root.expanded ? 1.0 : 0.0
            onVisibleChanged: {
                // 延迟到抽屉完全淡出隐藏后再复位临时连发视图，避免收起动画中途闪烁切回通知列表。
                if (!visible && !root.expanded) {
                    drawerContent.peekEngineDetails = false
                }
            }

            Behavior on opacity {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                NumberAnimation {
                    id: drawerFadeAnim
                    duration: root.expanded ? 170 : 115
                    easing.type: Easing.OutCubic
                }
            }

            // 固定展开态设计宽度，按停靠方向平滑露出/遮蔽，消除宽度形变期间子布局逐帧重排抖动与按钮挤压。
            IslandDrawer {
                id: drawerContent
                width: Defaults.ISLAND_EXPANDED_WIDTH
                x: root.alignMode === "left"
                    ? 0
                    : (root.alignMode === "right"
                        ? (drawerWrapper.width - width)
                        : (drawerWrapper.width - width) * 0.5)
                y: -6 * (1.0 - drawerWrapper.opacity)
                appearance: root.appearance
                drawerEqPhase: model.liveDrawerEqPhase
                interactive: root.expanded && root.canInteract
                onPinToggleRequested: {
                    root.pluginApi.saveSetting("pinnedExpanded", !root.appearance.pinnedExpanded)
                }
                onOpenSettingsRequested: {
                    if (root.pluginApi.saveSetting("tab", 0))
                        root.pluginApi.showWindow("settings")
                }
                onStopAllRequested: {
                    if (root.appearance.keysBusy) root.pluginApi.requestEngine(false, false)
                    if (root.appearance.macroBusy) root.pluginApi.requestEngine(true, false)
                }
                onNavigateActionRequested: {
                    root.pluginApi.navigate(root.appearance.actionPage)
                }
                onActivateNotificationRequested: id => {
                    root.pluginApi.activateNotification(id)
                }
                onDismissNotificationRequested: id => {
                    root.pluginApi.dismissNotification(id)
                }
                onClearNotificationsRequested: {
                    root.pluginApi.clearNotifications()
                }
            }
        }
    }

    // 右侧 ActionButton 分离水滴热区与图标（液态玻璃模式下背景由同一张 OverlayGlass SDF 渲染，非液态玻璃模式下提供一致的圆形底板）。
    Rectangle {
        id: dropletButton
        visible: root.dropletActive && (root.dropletInteractiveVisible || root.dropletT > 0.03)
        readonly property real diameter: root.dropletRadiusDesign * 2 * root.zoom
        x: Math.round(root.dropletCenterWinX - diameter * 0.5)
        y: Math.round(root.dropletCenterWinY - diameter * 0.5)
        width: Math.max(1, Math.round(diameter))
        height: width
        radius: width * 0.5
        color: root.appearance.liquidGlass
            ? root.liquidHitLayerColor
            : (root.appearance.isLightSurface
                ? Qt.rgba(0.95, 0.96, 0.98, Math.max(0.86, root.appearance.alpha))
                : Qt.rgba(0.11, 0.13, 0.17, Math.max(0.86, root.appearance.alpha)))
        border.width: (!root.appearance.liquidGlass && root.appearance.showRim) ? 1 : 0
        border.color: root.appearance.rimColor
        opacity: root.showOpacity * Math.max(0.0, Math.min(1.0, (root.dropletT - 0.04) / 0.31))
        Accessible.role: Accessible.Button
        Accessible.name: qsTr("打开通知对应页面")

        Rectangle {
            id: dropletWaveTint
            readonly property color hueAColor: root.effectiveWaveConfig.hueA
            readonly property color hueBColor: root.effectiveWaveConfig.hueB
            readonly property real waveStrength: Math.max(0.0, Math.min(1.0, root.effectiveWaveConfig.intensity))
            anchors.fill: parent
            anchors.margins: dropletButton.border.width
            radius: width * 0.5
            visible: !root.appearance.liquidGlass && !root.appearance.transparentMode && root.wantsFrostedWave
            Accessible.ignored: true
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop {
                    position: 0.0
                    color: Qt.alpha(dropletWaveTint.hueAColor, (root.appearance.isLightSurface ? 0.24 : 0.34) * dropletWaveTint.waveStrength)
                }
                GradientStop {
                    position: 1.0
                    color: Qt.alpha(dropletWaveTint.hueBColor, (root.appearance.isLightSurface ? 0.20 : 0.30) * dropletWaveTint.waveStrength)
                }
            }
        }

        HoverHandler {
            id: dropletHover
            enabled: root.canInteract && root.dropletInteractiveVisible
            onHoveredChanged: {
                if (hovered) hoverExpandTimer.stop()
            }
        }

        TapHandler {
            id: dropletTap
            enabled: root.canInteract && root.dropletInteractiveVisible
            acceptedButtons: Qt.LeftButton
            onTapped: root.triggerDropletAccept()
        }

        QuietLabel {
            anchors.centerIn: parent
            text: root.bannerAcking ? "✓" : "→"
            color: root.bannerAcking ? root.appearance.emerald : root.appearance.text
            font.family: root.appearance.fontFamily
            font.pixelSize: Math.round(14 * root.zoom)
            font.weight: root.appearance.headingWeight
            style: root.appearance.needsTextHalo ? Text.Raised : Text.Normal
            styleColor: root.appearance.textHaloColor
            opacity: Math.max(0.0, Math.min(1.0, (root.dropletT - 0.35) / 0.50))
            scale: root.bannerAcking ? 1.08 : (dropletHover.hovered ? 1.08 : 1.0)
            Behavior on scale {
                enabled: root.appearance.animationsEnabled
                NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
            }
            Behavior on color {
                enabled: root.appearance.animationsEnabled
                ColorAnimation { duration: 120; easing.type: Easing.OutCubic }
            }
        }
    }
}
