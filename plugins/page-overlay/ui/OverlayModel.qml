import QtQuick
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults
import "RateMeter.js" as RateMeter

QtObject {
    id: model
    required property QtObject pluginApi
    property bool liveWindowVisible: true
    property bool drawerOpen: true
    property var meter: RateMeter.createMeter()
    property var rateReading: ({
        totalCps: 0
    })
    property int eqPhase: 0
    property int drawerEqPhase: 0

    readonly property var options: Defaults.settings(pluginApi.settings)
    readonly property bool islandOpen: Defaults.islandVisible(options)
    readonly property string stateDriver: typeof pluginApi.state.driver === "string" ? pluginApi.state.driver : ""
    readonly property string stateDriverId: typeof pluginApi.state.driverId === "string" ? pluginApi.state.driverId : ""
    readonly property bool stateHasDriverReady: pluginApi.state.driverReady !== undefined
    readonly property bool stateDriverReadyRaw: pluginApi.state.driverReady === true
    readonly property string stateDriverError: typeof pluginApi.state.driverError === "string" ? pluginApi.state.driverError : ""
    readonly property bool stateRepeatRunning: pluginApi.state.repeatRunning === true
    readonly property bool stateMacroRunning: pluginApi.state.macroRunning === true
    readonly property bool stateRepeatPaused: pluginApi.state.repeatPaused === true
    readonly property bool stateMacroPaused: pluginApi.state.macroPaused === true
    readonly property bool stateGameGatePaused: pluginApi.state.gameGatePaused === true
    readonly property bool stateGameGateEnabled: pluginApi.state.gameGateEnabled === true
    readonly property bool stateGameForeground: pluginApi.state.gameForeground === true
    readonly property var lowFreqState: ({
        driver: stateDriver,
        driverId: stateDriverId,
        driverReady: stateHasDriverReady ? stateDriverReadyRaw : (stateDriverId.length > 0 || stateDriver.length > 0),
        driverError: stateDriverError,
        repeatRunning: stateRepeatRunning,
        macroRunning: stateMacroRunning,
        repeatPaused: stateRepeatPaused,
        macroPaused: stateMacroPaused,
        gameGatePaused: stateGameGatePaused,
        gameGateEnabled: stateGameGateEnabled,
        gameForeground: stateGameForeground
    })
    readonly property bool anyRunning: stateRepeatRunning || stateMacroRunning
    readonly property bool hasActiveOutputRate: rateReading.totalCps >= 0.05
    readonly property bool animationsEnabled: pluginApi.theme.motionEnabled !== false

    // 通过 QML 强类型 color 属性承接 C++ QColor 或十六进制色值，避免向 Qt.color() 传入 QColor 对象引发运行时异常。
    readonly property color rawThemeAccent: (pluginApi.theme.crispyThemeEnabled === true
        ? pluginApi.theme.crispyAccent
        : pluginApi.theme.accent) || "#60A5FA"
    readonly property color brightThemeAccent: Qt.rgba(
        rawThemeAccent.r * 0.74 + 0.26,
        rawThemeAccent.g * 0.74 + 0.26,
        rawThemeAccent.b * 0.74 + 0.26,
        1
    )
    readonly property color deepThemeAccent: Qt.rgba(
        rawThemeAccent.r * 0.78,
        rawThemeAccent.g * 0.78,
        rawThemeAccent.b * 0.78,
        1
    )
    readonly property bool islandDark: Defaults.resolveIslandDark(options, pluginApi.theme)
    readonly property color rawFactionTextSeed: (pluginApi.theme.crispyThemeEnabled === true
        ? (islandDark ? "#FF8793" : (pluginApi.theme.crispyBrand || "#C41230"))
        : pluginApi.theme.accent) || "#60A5FA"
    readonly property color resolvedTextColor: Defaults.effectiveTextHex(options, islandDark, rawFactionTextSeed)

    // 深色背景配亮色系语义色，浅色底/深色字配深色系语义色，保证透明背景下的清晰对比度。
    readonly property color lightEmeraldColor: "#34D399"
    readonly property color darkEmeraldColor: "#059669"
    readonly property color lightWarningColor: "#FCD34D"
    readonly property color darkWarningColor: "#D97706"
    readonly property color lightDangerColor: "#FDA4AF"
    readonly property color darkDangerColor: "#E11D48"
    readonly property color defaultLightMutedColor: "#DCE4EE"
    readonly property color defaultLightDimColor: "#AAB6C5"
    readonly property color defaultDarkMutedColor: "#475569"
    readonly property color defaultDarkDimColor: "#64748B"
    readonly property color whiteColor: "#FFFFFF"
    readonly property color slateInkColor: "#0F172A"

    function colorToHex(col) {
        return "#" + Defaults.toHexByte(col.r * 255) + Defaults.toHexByte(col.g * 255) + Defaults.toHexByte(col.b * 255)
    }

    function withAlpha(col, a) {
        return Qt.rgba(col.r, col.g, col.b, Math.max(0, Math.min(1, a)))
    }

    function relativeLuminance(col) {
        return 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b
    }

    property Timer pulseTimer: Timer {
        interval: 180
        repeat: true
        running: model.pluginApi.active && model.liveWindowVisible && model.islandOpen
            && (model.anyRunning || model.rateReading.totalCps > 0)
        onTriggered: {
            model.sampleRate()
            if (model.animationsEnabled && model.anyRunning) {
                model.eqPhase = (model.eqPhase + 1) % 5
                model.drawerEqPhase = (model.drawerEqPhase + 1) % 3
            } else {
                model.eqPhase = 0
                model.drawerEqPhase = 0
            }
        }
    }

    function sampleRate() {
        if (!pluginApi.active) return
        const now = pluginApi.clock()
        if (now.suspended) {
            meter.reset()
            rateReading = meter.reading()
            return
        }
        if (meter.observe(now.monotonicMs, pluginApi.state)) {
            rateReading = meter.reading()
        }
    }

    Component.onCompleted: sampleRate()

    property Connections stateBridge: Connections {
        target: model.pluginApi
        function onStateChanged() { model.sampleRate() }
        function onPowerStateChanged(suspended) {
            if (suspended) {
                model.meter.reset()
                model.rateReading = model.meter.reading()
            } else {
                model.sampleRate()
            }
        }
    }

    readonly property var appearance: build(
        pluginApi.engineDetails,
        lowFreqState,
        options,
        pluginApi.theme,
        hasActiveOutputRate,
        drawerOpen,
        brightThemeAccent,
        deepThemeAccent,
        islandDark,
        resolvedTextColor,
        "notifications" in pluginApi ? pluginApi.notifications : ({})
    )

    readonly property string liveRateText: (appearance.fault || appearance.tone === "unready")
        ? qsTr("未就绪")
        : (appearance.anyBusy ? RateMeter.formatCps(rateReading.totalCps) : RateMeter.formatCps(0))
    readonly property real liveEqualizerAmplitude: (appearance.showEqualizer
        && appearance.tone !== "restricted"
        && appearance.tone !== "waiting"
        && hasActiveOutputRate)
        ? (rateReading.totalCps < 5 ? 0.52 : (rateReading.totalCps <= 22 ? 0.80 : 1.0))
        : 0
    readonly property int liveEqPhase: (liveEqualizerAmplitude > 0 && animationsEnabled) ? eqPhase : 0
    readonly property int liveDrawerEqPhase: animationsEnabled ? drawerEqPhase : 0

    function capsLine(label, caps, extra, suffix, tooltip, tone) {
        return {
            kind: "caps",
            label: label,
            caps: caps,
            extra: extra || "",
            suffix: suffix || "",
            tooltip: tooltip || "",
            tone: tone || "normal"
        }
    }

    function kvLine(label, value, tooltip, tone) {
        return {
            kind: "kv",
            label: label,
            value: value,
            tooltip: tooltip || (label + "：" + value),
            tone: tone || "normal"
        }
    }

    function bannerLine(text, tone) {
        return {
            kind: "banner",
            text: text,
            tooltip: text,
            tone: tone || "warning"
        }
    }

    function keysLine(prefix, names, tone) {
        const count = names.length
        const visibleCaps = names.slice(0, 2)
        const suffix = count > 2 ? qsTr("等%1键").arg(count) : ""
        const cleanLabel = prefix.replace(/[：:\s]+$/, "")
        const tip = cleanLabel + "：" + names.join(", ") + (suffix.length ? " " + suffix : "")
        return capsLine(cleanLabel, visibleCaps, "", suffix, tip, tone || "normal")
    }

    function repeatBlock(repeat, state, opts, includeLines) {
        const bindings = repeat.bindings || []
        const held = repeat.holdKeys || []
        const hasPausable = bindings.some(binding => binding.mode !== 1)
        const pausedByEngine = repeat.running === true && repeat.paused === true && hasPausable
        const gatePaused = state.gameGatePaused === true && repeat.running === true
        const statusLabel = !repeat.available ? qsTr("无配置")
            : !repeat.enabled ? qsTr("配置停用")
            : gatePaused ? qsTr("前台挂起")
            : pausedByEngine ? (held.length ? qsTr("部分暂停") : qsTr("已暂停"))
            : repeat.running ? qsTr("已开启") : qsTr("已关闭")
        const blockActive = repeat.available === true && repeat.enabled === true && repeat.running === true
            && !gatePaused && (!pausedByEngine || held.length > 0)
        const blockPaused = repeat.available === true && repeat.enabled === true && repeat.running === true
            && (gatePaused || pausedByEngine) && !blockActive

        const lines = []
        if (includeLines && repeat.available) {
            if (opts.repeatHotkey) {
                const hk = repeat.hotkey || "[-]"
                lines.push(capsLine(qsTr("启停"), [hk], "", "", qsTr("启停：%1").arg(hk), repeat.running ? "active" : "normal"))
            }
            const modeDefs = [
                { shown: opts.repeatIndependent, mode: 2, name: qsTr("独立模式") },
                { shown: opts.repeatHold, mode: 1, name: qsTr("按压模式") },
                { shown: opts.repeatToggle, mode: 0, name: qsTr("开关模式") },
                { shown: opts.repeatLongPress, mode: 4, name: qsTr("长按模式") },
                { shown: opts.repeatSequence, mode: 3, name: qsTr("切换模式") }
            ]
            for (let i = 0; i < modeDefs.length; ++i) {
                const def = modeDefs[i]
                if (!def.shown) continue
                const modeBindings = bindings.filter(b => b.mode === def.mode)
                if (!modeBindings.length) continue

                const running = repeat.enabled === true && repeat.running === true
                const yieldedToHold = running && def.mode !== 1 && repeat.holdPriorityActive === true
                const modePaused = running && (gatePaused || (def.mode !== 1 && repeat.paused === true) || yieldedToHold)

                if (def.mode === 2) {
                    const activeLabel = repeat.independentKey && repeat.independentKey.label ? repeat.independentKey.label : ""
                    if (activeLabel.length) {
                        const stateTag = modePaused ? (yieldedToHold ? qsTr(" · 让位") : qsTr(" · 暂停")) : (running ? qsTr(" · 运行中") : "")
                        lines.push(keysLine(def.name + stateTag, [activeLabel], modePaused ? "warning" : (running ? "active" : "muted")))
                    } else {
                        lines.push(kvLine(def.name, modePaused ? qsTr("已暂停") : qsTr("未激活"), "", modePaused ? "warning" : "muted"))
                    }
                } else if (def.mode === 1) {
                    if (held.length) {
                        const labels = held.map(k => k.label)
                        lines.push(keysLine(def.name + (gatePaused ? qsTr(" · 暂停") : qsTr(" · 按住中")), labels, gatePaused ? "warning" : "active"))
                    } else {
                        lines.push(kvLine(def.name, qsTr("未按压"), "", "muted"))
                    }
                } else if (def.mode === 3) {
                    const selected = modeBindings.find(b => b.id === repeat.sequenceTaskId)
                    if (selected) {
                        const seqTag = modePaused ? (yieldedToHold ? qsTr(" · 让位") : qsTr(" · 暂停")) : (running ? qsTr(" · 当前段") : "")
                        lines.push(keysLine(def.name + seqTag, [selected.label], modePaused ? "warning" : (running ? "active" : "muted")))
                    } else {
                        lines.push(kvLine(def.name, qsTr("未激活"), "", "muted"))
                    }
                } else {
                    const stateSuffix = modePaused ? (yieldedToHold ? qsTr(" · 让位") : qsTr(" · 暂停")) : (running ? qsTr(" · 运行中") : "")
                    const tone = modePaused ? "warning" : (running ? "active" : "muted")
                    lines.push(keysLine(def.name + stateSuffix, modeBindings.map(b => b.label), tone))
                }
            }
            if (opts.repeatSequenceHotkey && repeat.sequenceHotkey) {
                lines.push(capsLine(qsTr("切换键"), [repeat.sequenceHotkey], "", "", qsTr("切换键：%1").arg(repeat.sequenceHotkey), "normal"))
            }
            if (opts.repeatPauseKeys && repeat.pauseKeys && repeat.pauseKeys.length) {
                lines.push(keysLine(qsTr("暂停键"), repeat.pauseKeys, "normal"))
            }
        }
        return {
            name: qsTr("连发"),
            statusLabel: statusLabel,
            active: blockActive,
            paused: blockPaused,
            lines: lines
        }
    }

    function macroBlock(macro, state, opts, includeLines) {
        const gatePaused = state.gameGatePaused === true && (macro.running === true || state.macroRunning === true)
        const paused = (macro.running === true && macro.paused === true) || gatePaused
        const running = macro.running === true
        const statusLabel = !macro.available ? qsTr("无配置")
            : !macro.enabled ? qsTr("配置停用")
            : gatePaused ? qsTr("前台挂起")
            : paused ? qsTr("已暂停")
            : running ? qsTr("已开启") : qsTr("已关闭")
        const blockActive = macro.available === true && macro.enabled === true && running && !paused
        const blockPaused = macro.available === true && macro.enabled === true && running && paused

        const lines = []
        if (includeLines && macro.available) {
            const hasHk = opts.macroHotkey === true
            const hk = macro.hotkey || "[-]"
            const modeText = opts.macroTriggerMode ? (macro.triggerMode === 1 ? qsTr("按压") : qsTr("开关")) : ""
            const loopText = (opts.macroLoopCount && macro.triggerMode === 0)
                ? (macro.loopCount <= 0 ? qsTr("无限循环") : qsTr("%1次循环").arg(macro.loopCount))
                : ""
            const tags = []
            if (modeText.length) tags.push(modeText)
            if (loopText.length) tags.push(loopText)

            if (hasHk) {
                const extra = tags.join(" · ")
                const tip = qsTr("启停：%1").arg(hk) + (extra.length ? "（" + extra + "）" : "")
                lines.push(capsLine(qsTr("启停"), [hk], extra, "", tip, running ? "active" : "normal"))
            } else if (tags.length) {
                lines.push(kvLine(qsTr("触发"), tags.join(" · "), "", "normal"))
            }
            if (opts.macroCurrentStep && running && macro.currentStepLabel) {
                lines.push(kvLine(qsTr("当前步"), macro.currentStepLabel, qsTr("当前步：%1").arg(macro.currentStepLabel), paused ? "warning" : "active"))
            }
            if (opts.macroPauseKeys && macro.pauseKeys && macro.pauseKeys.length) {
                lines.push(keysLine(qsTr("暂停键"), macro.pauseKeys, "normal"))
            }
        }
        return {
            name: qsTr("循环"),
            statusLabel: statusLabel,
            active: blockActive,
            paused: blockPaused,
            lines: lines
        }
    }

    function build(details, state, opts, themeColors, activeRate, includeDrawerLines, lightAccent, darkAccent, isDarkSurface, primaryTextCol, notifSnapshot) {
        const repeat = (details && details.repeat) || ({ available: false, bindings: [], holdKeys: [], independentKey: {}, pauseKeys: [] })
        const macro = (details && details.macro) || ({ available: false, pauseKeys: [] })
        const s = state || ({})
        const colors = themeColors || ({})

        const factionName = colors.factionName || qsTr("小叽")
        const factionIcon = colors.factionIcon || "qrc:/assets/factions/cangjian.svg"
        const crispyTheme = colors.crispyThemeEnabled === true

        const isLightSurface = !isDarkSurface
        const isDarkText = relativeLuminance(primaryTextCol) < 0.45
        const islandAccent = isLightSurface ? darkAccent : lightAccent
        const emerald = isLightSurface ? darkEmeraldColor : lightEmeraldColor
        const warning = isLightSurface ? darkWarningColor : lightWarningColor
        const danger = isLightSurface ? darkDangerColor : lightDangerColor

        const driverName = typeof s.driver === "string" ? s.driver : ""
        const driverId = typeof s.driverId === "string" ? s.driverId : ""
        const backendSelected = driverId.length > 0 || driverName.length > 0
        const backendReady = s.driverReady !== undefined ? s.driverReady === true : backendSelected
        const driverError = typeof s.driverError === "string" ? s.driverError : ""
        const fault = backendSelected && !backendReady && driverError.length > 0

        const keysBusy = s.repeatRunning === true
        const macroBusy = s.macroRunning === true
        const anyBusy = keysBusy || macroBusy
        const gatePaused = s.gameGatePaused === true && anyBusy
        const fgHint = gatePaused ? qsTr("非游戏窗口 · 已暂停") : ""

        const rBlock = repeatBlock(repeat, s, opts, includeDrawerLines)
        const mBlock = macroBlock(macro, s, opts, includeDrawerLines)
        const anyPausedOnly = anyBusy && !rBlock.active && !mBlock.active && (rBlock.paused || mBlock.paused || s.repeatPaused === true || s.macroPaused === true)

        let tone = "idle"
        let primaryText = ""

        if (fault) {
            tone = "fault"
            primaryText = qsTr("%1 · 驱动未就绪").arg(factionName)
        } else if (anyBusy) {
            if (fgHint.length) {
                primaryText = fgHint
            } else if (keysBusy && macroBusy) {
                primaryText = qsTr("%1 · 连发 + 循环运行中").arg(factionName)
            } else if (keysBusy) {
                primaryText = qsTr("%1 · 连发%2").arg(factionName).arg(rBlock.statusLabel)
            } else {
                const completedLoops = Number(macro.completedLoops || 0)
                if (completedLoops > 0 && macro.running === true) {
                    primaryText = qsTr("%1 · 循环已完 %2 轮").arg(factionName).arg(completedLoops)
                } else {
                    primaryText = qsTr("%1 · 循环%2").arg(factionName).arg(mBlock.statusLabel)
                }
            }
            tone = (fgHint.length > 0 || anyPausedOnly) ? "restricted"
                : activeRate ? "active" : "waiting"
        } else if (backendSelected) {
            if (backendReady) {
                const readySuffix = s.gameGateEnabled === true ? qsTr("门控就绪") : qsTr("驱动就绪")
                tone = "ready"
                primaryText = qsTr("%1 · %2").arg(factionName).arg(readySuffix)
            } else {
                tone = "unready"
                primaryText = qsTr("%1 · 驱动未就绪").arg(factionName)
            }
        } else {
            tone = "idle"
            primaryText = qsTr("%1 · 待命").arg(factionName)
        }

        const showEqualizer = anyBusy && !fault

        const podRateLine = fault ? driverError : ""

        const podLedgerLine = backendSelected
            ? qsTr("输出驱动 · %1%2").arg(driverName.length ? driverName : driverId).arg(backendReady ? "" : qsTr("（未就绪）"))
            : qsTr("未选用输出驱动 · 点击前往驱动管理")

        const blocks = []
        if (opts.showRepeat) blocks.push(rBlock)
        if (opts.showMacro) blocks.push(mBlock)
        if (includeDrawerLines && blocks.length > 0 && fgHint.length > 0) {
            const first = Object.assign({}, blocks[0])
            first.lines = first.lines.concat([bannerLine(fgHint, "warning")])
            blocks[0] = first
        }

        const opacity = opts.opacity
        const transparentMode = opacity === 0
        const alpha = opacity / 100
        const usesTintedText = Defaults.isCustomTextColor(opts) || Defaults.isFactionTextColor(opts)
        const performanceMode = colors.performanceMode === true
        const liquidGlass = Defaults.effectiveLiquidGlass(opts)

        const notif = notifSnapshot || ({})
        const notificationItems = Defaults.toList(notif.items)
        const unreadCount = Number.isFinite(notif.unreadCount) ? Math.max(0, notif.unreadCount) : notificationItems.length
        const hasUnread = unreadCount > 0
        const activeBanner = (notif.activeBanner && notif.activeBanner.id > 0) ? notif.activeBanner : ({})
        const hasActiveBanner = !!(activeBanner && activeBanner.id > 0)
        const bannerTransient = hasActiveBanner && activeBanner.transient === true
        const studioActive = notif.studioActive === true
        const accentHex = colorToHex(rawThemeAccent)
        const rawWaveSource = studioActive
            ? (notif.studioWave || ({}))
            : (hasActiveBanner && activeBanner.innerWave ? activeBanner.innerWave : (notif.latestWave || ({})))
        const waveConfig = Defaults.resolveWaveConfig(
            rawWaveSource,
            opts.waveLightMode,
            accentHex,
            isDarkSurface,
            studioActive,
            opts.waveMotionMode,
            opts.waveFlowMode
        )
        // 瞬态提示（如配置切换）不留未读流光；仅当试炼台活跃、有未读通知或有可留存横幅时唤醒满铺内层流光。
        const waveActive = waveConfig.enabled && (studioActive || hasUnread || (hasActiveBanner && !bannerTransient))

        // 对齐 bilalgursen/liquid-glass 的 GlassCard 中性玻璃底色（浅色 #FFFFFF，深色 #20232A），仅在驱动故障时提示红色细边。
        const glassTintColor = isLightSurface
            ? Qt.rgba(1, 1, 1, 1)
            : Qt.rgba(32 / 255, 35 / 255, 42 / 255, 1)
        const glassRimAccent = danger
        const glassAccentGlow = fault ? 0.48 : 0.0

        // 按灵动岛明暗玻璃底板计算对比度层级，支持跟随主程序或独立覆写明暗外观。
        const mutedTextCol = usesTintedText
            ? withAlpha(primaryTextCol, isLightSurface ? 0.78 : 0.84)
            : (isLightSurface ? defaultDarkMutedColor : withAlpha(defaultLightMutedColor, 0.88))
        const dimTextCol = usesTintedText
            ? withAlpha(primaryTextCol, isLightSurface ? 0.60 : 0.68)
            : (isLightSurface ? defaultDarkDimColor : withAlpha(defaultLightDimColor, 0.78))

        // 极低不透明度与 0% 全透明模式下启用 1px 柔和字影，不侵蚀汉字笔画，保证在亮色或暗色桌面窗口上均清晰可读。
        const needsTextHalo = opacity <= 10
        const haloStrength = transparentMode ? 0.72 : 0.48
        const textHaloColor = isDarkText
            ? Qt.rgba(1, 1, 1, Math.min(0.85, haloStrength + 0.10))
            : Qt.rgba(8 / 255, 10 / 255, 16 / 255, haloStrength)

        const cardBg = transparentMode
            ? (opts.locked
                ? Qt.rgba(0, 0, 0, 0)
                : (isLightSurface ? Qt.rgba(1, 1, 1, 1 / 255) : Qt.rgba(12 / 255, 15 / 255, 22 / 255, 1 / 255)))
            : (isLightSurface
                ? Qt.rgba(248 / 255, 250 / 255, 252 / 255, alpha)
                : Qt.rgba(12 / 255, 15 / 255, 22 / 255, alpha))

        const frostedMode = opts.glassMode === Defaults.GLASS_MODE_FROSTED
        const neutralRimColor = isLightSurface
            ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.16 * Math.max(0.5, alpha))
            : Qt.rgba(1, 1, 1, 0.20 * Math.max(0.45, Math.min(1.0, alpha * 1.35)))
        let rimColor = Qt.rgba(0, 0, 0, 0)
        if (!transparentMode) {
            // 磨砂模糊模式下始终保持中性边框，不随运行、暂停或故障状态变色。
            if (frostedMode) rimColor = neutralRimColor
            else if (fault) rimColor = withAlpha(danger, 0.65)
            else if (tone === "restricted" || tone === "unready") rimColor = withAlpha(warning, 0.54)
            else if (anyBusy) rimColor = withAlpha(islandAccent, 0.52)
            else rimColor = neutralRimColor
        }

        const rateColor = tone === "fault" ? danger
            : (tone === "restricted" || tone === "unready") ? warning
            : tone === "active" ? emerald
            : tone === "ready" ? withAlpha(primaryTextCol, 0.92)
            : mutedTextCol

        const podRateColor = danger

        const tintBase = isLightSurface ? slateInkColor : (usesTintedText ? primaryTextCol : whiteColor)
        const lockWellBg = opts.locked
            ? (transparentMode ? Qt.rgba(0, 0, 0, 0) : withAlpha(tintBase, 0.08 + 0.06 * alpha))
            : Qt.rgba(0, 0, 0, 0)
        const lockHoverBg = opts.locked
            ? (transparentMode ? withAlpha(tintBase, 0.16) : withAlpha(tintBase, Math.min(0.24, 0.14 + 0.08 * alpha)))
            : (transparentMode ? withAlpha(tintBase, 0.14) : withAlpha(tintBase, Math.min(0.18, 0.10 + 0.06 * alpha)))
        const lockGlyphColor = opts.locked
            ? withAlpha(primaryTextCol, 0.92)
            : (usesTintedText ? withAlpha(primaryTextCol, 0.66) : withAlpha(mutedTextCol, 0.85))

        return {
            islandVisible: Defaults.islandVisible(opts),
            pinnedExpanded: opts.pinnedExpanded,
            locked: opts.locked,
            transparentMode: transparentMode,
            alpha: alpha,
            performanceMode: performanceMode,
            liquidGlass: liquidGlass,
            glassFpsMode: opts.glassFpsMode,
            gameForeground: state.gameForeground === true,
            glassTintColor: glassTintColor,
            glassRimAccent: glassRimAccent,
            glassAccentGlow: glassAccentGlow,
            isDarkSurface: isDarkSurface,
            isLightSurface: isLightSurface,
            needsTextHalo: needsTextHalo,
            textHaloColor: textHaloColor,
            animationsEnabled: colors.motionEnabled !== false,
            themeTransitionDuration: 240,
            factionIcon: factionIcon,
            crispyTheme: crispyTheme,
            tone: tone,
            fault: fault,
            backendSelected: backendSelected,
            backendReady: backendReady,
            keysBusy: keysBusy,
            macroBusy: macroBusy,
            anyBusy: anyBusy,
            canStop: anyBusy,
            compactWidth: Defaults.compactWidthFor(keysBusy, macroBusy, fault, hasUnread),
            waveLightMode: opts.waveLightMode,
            accentHex: accentHex,
            unreadCount: unreadCount,
            hasUnread: hasUnread,
            notificationItems: notificationItems,
            activeBanner: activeBanner,
            hasActiveBanner: hasActiveBanner,
            waveActive: waveActive,
            waveConfig: waveConfig,
            primaryText: primaryText,
            showEqualizer: showEqualizer,
            podRateLine: podRateLine,
            podLedgerLine: podLedgerLine,
            blocks: blocks,
            defaultPage: opts.showRepeat ? "keys" : (opts.showMacro ? "macro" : "keys"),
            actionPage: (fault || !backendSelected || !backendReady) ? "driver" : (opts.showRepeat ? "keys" : (opts.showMacro ? "macro" : "keys")),
            cardBg: cardBg,
            rimColor: rimColor,
            showRim: !transparentMode,
            showSpecular: !transparentMode && !isLightSurface,
            showDividers: !transparentMode,
            specularColor: Qt.rgba(1, 1, 1, 0.18 * Math.max(0.45, alpha)),
            dividerColor: isLightSurface ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.10) : Qt.rgba(1, 1, 1, 0.12),
            lockDividerColor: isLightSurface
                ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.15 * Math.max(0.5, alpha))
                : Qt.rgba(1, 1, 1, 0.16 * Math.max(0.45, alpha)),
            surfaceSubtleFill: isLightSurface
                ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, liquidGlass ? 0.075 : 0.06)
                : Qt.rgba(1, 1, 1, liquidGlass ? 0.12 : 0.09),
            surfaceHoverFill: isLightSurface
                ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, liquidGlass ? 0.14 : 0.12)
                : Qt.rgba(1, 1, 1, liquidGlass ? 0.22 : 0.18),
            keycapFill: isLightSurface
                ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, Math.max(0.07, Math.min(0.15, alpha * 0.13)))
                : (liquidGlass
                    ? Qt.rgba(1, 1, 1, 0.12)
                    : Qt.rgba(30 / 255, 36 / 255, 52 / 255, Math.max(0.24, Math.min(0.92, alpha * 0.92)))),
            keycapBorder: isLightSurface
                ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, transparentMode ? 0.36 : 0.20)
                : (usesTintedText
                    ? withAlpha(primaryTextCol, transparentMode ? 0.48 : 0.30)
                    : Qt.rgba(1, 1, 1, transparentMode ? 0.42 : 0.24)),
            text: primaryTextCol,
            muted: mutedTextCol,
            dim: dimTextCol,
            accent: islandAccent,
            emerald: emerald,
            warning: warning,
            danger: danger,
            rateColor: rateColor,
            podRateColor: podRateColor,
            lockWellBg: lockWellBg,
            lockHoverBg: lockHoverBg,
            lockGlyphColor: lockGlyphColor,
            lockHoverGlyphColor: primaryTextCol,
            fontFamily: Theme.fontFamily,
            titleFontSize: Theme.bodyFontSize,
            captionFontSize: Theme.captionFontSize,
            headingWeight: Theme.headingWeight,
            bodyWeight: Theme.bodyWeight
        }
    }
}
