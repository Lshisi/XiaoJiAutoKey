import QtQuick
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults
import "RateMeter.js" as RateMeter

QtObject {
    id: model
    required property QtObject pluginApi
    property bool liveWindowVisible: true
    property var meter: RateMeter.createMeter()
    property var rateReading: ({
        totalCps: 0,
        keysCps: 0,
        macroCps: 0,
        keysSessionActions: 0,
        macroSessionActions: 0,
        lifetimeConfirmedActions: 0
    })
    property int eqPhase: 0
    property int drawerEqPhase: 0

    readonly property var options: Defaults.settings(pluginApi.settings)
    readonly property bool islandOpen: Defaults.islandVisible(options)
    readonly property bool anyRunning: pluginApi.state.repeatRunning === true || pluginApi.state.macroRunning === true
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
    readonly property color resolvedTextColor: Defaults.effectiveTextHex(options, islandDark)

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
        pluginApi.state,
        options,
        pluginApi.theme,
        rateReading,
        eqPhase,
        drawerEqPhase,
        brightThemeAccent,
        deepThemeAccent,
        islandDark,
        resolvedTextColor
    )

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

    function repeatBlock(repeat, state, opts) {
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
        if (repeat.available) {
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
            kind: "keys",
            name: qsTr("连发"),
            statusLabel: statusLabel,
            title: qsTr("连发：%1").arg(statusLabel),
            active: blockActive,
            paused: blockPaused,
            lines: lines
        }
    }

    function macroBlock(macro, state, opts) {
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
        if (macro.available) {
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
            kind: "macro",
            name: qsTr("循环"),
            statusLabel: statusLabel,
            title: qsTr("循环：%1").arg(statusLabel),
            active: blockActive,
            paused: blockPaused,
            lines: lines
        }
    }

    function build(details, state, opts, themeColors, reading, phase, subPhase, lightAccent, darkAccent, isDarkSurface, primaryTextCol) {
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

        const rBlock = repeatBlock(repeat, s, opts)
        const mBlock = macroBlock(macro, s, opts)
        const anyPausedOnly = anyBusy && !rBlock.active && !mBlock.active && (rBlock.paused || mBlock.paused || s.repeatPaused === true || s.macroPaused === true)

        let tone = "idle"
        let primaryText = ""
        let rateText = RateMeter.formatCps(0)

        if (fault) {
            tone = "fault"
            primaryText = qsTr("%1 · 驱动未就绪").arg(factionName)
            rateText = qsTr("未就绪")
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
                : reading.totalCps >= 0.05 ? "active" : "waiting"
            rateText = RateMeter.formatCps(reading.totalCps)
        } else if (backendSelected) {
            if (backendReady) {
                const readySuffix = s.gameGateEnabled === true ? qsTr("门控就绪") : qsTr("驱动就绪")
                tone = "ready"
                primaryText = qsTr("%1 · %2").arg(factionName).arg(readySuffix)
                rateText = RateMeter.formatCps(0)
            } else {
                tone = "unready"
                primaryText = qsTr("%1 · 驱动未就绪").arg(factionName)
                rateText = qsTr("未就绪")
            }
        } else {
            tone = "idle"
            primaryText = qsTr("%1 · 待命").arg(factionName)
            rateText = RateMeter.formatCps(0)
        }

        const showEqualizer = anyBusy && !fault
        let equalizerAmplitude = 0
        if (showEqualizer && tone !== "restricted" && tone !== "waiting" && reading.totalCps >= 0.05) {
            equalizerAmplitude = reading.totalCps < 5 ? 0.52 : (reading.totalCps <= 22 ? 0.80 : 1.0)
        }

        let podRateLine = ""
        if (fault) {
            podRateLine = driverError
        } else if (fgHint.length && anyBusy) {
            podRateLine = qsTr("%1 · 速率已归零 (0.0 次/s)").arg(fgHint)
        } else if (keysBusy && macroBusy) {
            podRateLine = qsTr("连发 %1 · 循环 %2 · 累计 %3 次")
                .arg(RateMeter.formatCps(reading.keysCps))
                .arg(RateMeter.formatCps(reading.macroCps))
                .arg(reading.keysSessionActions + reading.macroSessionActions)
        } else if (keysBusy) {
            podRateLine = qsTr("连发 %1 · 本轮累计 %2 次")
                .arg(RateMeter.formatCps(reading.keysCps))
                .arg(reading.keysSessionActions)
        } else if (macroBusy) {
            podRateLine = qsTr("循环 %1 · 本轮累计 %2 次")
                .arg(RateMeter.formatCps(reading.macroCps))
                .arg(reading.macroSessionActions)
        } else {
            podRateLine = qsTr("待命 · 当前 %1 · 累计 %2 次")
                .arg(RateMeter.formatCps(0))
                .arg(reading.lifetimeConfirmedActions)
        }

        const podLedgerLine = backendSelected
            ? qsTr("输出驱动 · %1%2").arg(driverName.length ? driverName : driverId).arg(backendReady ? "" : qsTr("（未就绪）"))
            : qsTr("未选用输出驱动 · 点击前往驱动管理")

        const blocks = []
        if (opts.showRepeat) blocks.push(rBlock)
        if (opts.showMacro) blocks.push(mBlock)
        if (blocks.length > 0 && fgHint.length > 0) {
            const first = Object.assign({}, blocks[0])
            first.lines = first.lines.concat([bannerLine(fgHint, "warning")])
            blocks[0] = first
        }

        const opacity = opts.opacity
        const transparentMode = opacity === 0
        const alpha = opacity / 100
        const hasCustomColor = opts.textColor.length === 7
        const liquidGlass = Defaults.effectiveLiquidGlass(opts)

        // 对齐 bilalgursen/liquid-glass 的 GlassCard 中性玻璃底色（浅色 #FFFFFF，深色 #20232A），仅在驱动故障时提示红色细边。
        const glassTintColor = isLightSurface
            ? Qt.rgba(1, 1, 1, 1)
            : Qt.rgba(32 / 255, 35 / 255, 42 / 255, 1)
        const glassRimAccent = danger
        const glassAccentGlow = fault ? 0.48 : 0.0

        // 按灵动岛明暗玻璃底板计算对比度层级，支持跟随主程序或独立覆写明暗外观。
        const mutedTextCol = hasCustomColor
            ? withAlpha(primaryTextCol, isLightSurface ? 0.78 : 0.84)
            : (isLightSurface ? defaultDarkMutedColor : withAlpha(defaultLightMutedColor, 0.88))
        const dimTextCol = hasCustomColor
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

        let rimColor = Qt.rgba(0, 0, 0, 0)
        if (!transparentMode) {
            if (fault) rimColor = withAlpha(danger, 0.65)
            else if (tone === "restricted" || tone === "unready") rimColor = withAlpha(warning, 0.54)
            else if (anyBusy) rimColor = withAlpha(islandAccent, 0.52)
            else if (isLightSurface) rimColor = Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.16 * Math.max(0.5, alpha))
            else rimColor = Qt.rgba(1, 1, 1, 0.20 * Math.max(0.45, Math.min(1.0, alpha * 1.35)))
        }

        const rateColor = tone === "fault" ? danger
            : (tone === "restricted" || tone === "unready") ? warning
            : tone === "active" ? emerald
            : tone === "ready" ? withAlpha(primaryTextCol, 0.92)
            : mutedTextCol

        const podRateColor = tone === "fault" ? danger
            : tone === "restricted" ? warning
            : tone === "active" ? emerald
            : withAlpha(primaryTextCol, 0.95)

        const tintBase = isLightSurface ? slateInkColor : (hasCustomColor ? primaryTextCol : whiteColor)
        const lockWellBg = opts.locked
            ? (transparentMode ? Qt.rgba(0, 0, 0, 0) : withAlpha(tintBase, 0.08 + 0.06 * alpha))
            : Qt.rgba(0, 0, 0, 0)
        const lockHoverBg = opts.locked
            ? (transparentMode ? withAlpha(tintBase, 0.16) : withAlpha(tintBase, Math.min(0.24, 0.14 + 0.08 * alpha)))
            : (transparentMode ? withAlpha(tintBase, 0.14) : withAlpha(tintBase, Math.min(0.18, 0.10 + 0.06 * alpha)))
        const lockGlyphColor = opts.locked
            ? withAlpha(primaryTextCol, 0.92)
            : (hasCustomColor ? withAlpha(primaryTextCol, 0.66) : withAlpha(mutedTextCol, 0.85))

        return {
            islandVisible: Defaults.islandVisible(opts),
            showRepeat: opts.showRepeat,
            showMacro: opts.showMacro,
            pinnedExpanded: opts.pinnedExpanded,
            locked: opts.locked,
            opacity: opacity,
            transparentMode: transparentMode,
            alpha: alpha,
            glassMode: opts.glassMode,
            liquidGlass: liquidGlass,
            effectiveBlur: Defaults.effectiveBlur(opts),
            glassTintColor: glassTintColor,
            glassRimAccent: glassRimAccent,
            glassAccentGlow: glassAccentGlow,
            hasCustomColor: hasCustomColor,
            themeMode: opts.themeMode,
            isDarkSurface: isDarkSurface,
            isLightSurface: isLightSurface,
            isDarkText: isDarkText,
            needsTextHalo: needsTextHalo,
            textHaloColor: textHaloColor,
            animationsEnabled: colors.motionEnabled !== false,
            themeTransitionDuration: 240,
            factionName: factionName,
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
            compactWidth: Defaults.compactWidthFor(keysBusy, macroBusy, fault),
            primaryText: primaryText,
            rateText: rateText,
            showEqualizer: showEqualizer,
            equalizerAmplitude: equalizerAmplitude,
            eqPhase: equalizerAmplitude > 0 && colors.motionEnabled !== false ? phase : 0,
            drawerEqPhase: colors.motionEnabled !== false ? subPhase : 0,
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
                : (hasCustomColor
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
