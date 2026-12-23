#include "PreviewController.h"
#include "FactionTheme.h"
#include "ui/components/QmlIconProvider.h"
#include "ui/components/PluginQml.h"
#include <QUrl>
#include <QTimer>
#include <algorithm>

namespace {
QVariantMap baixiaoshengExample(const QString& pluginId) {
    return {{"id", pluginId}, {"name", QObject::tr("百晓生")}, {"author", QObject::tr("小叽官方")},
        {"version", "1.0.0"}, {"description", QObject::tr("查看活动日历、地图场次和江湖资讯，可按需开启提醒。")},
        {"source", QObject::tr("官方")}, {"official", true}, {"compatible", true}, {"hasPage", true}, {"hasDriver", false},
        {"hasBackground", true}, {"backgroundMode", "manual"}, {"backgroundEnabled", false},
        {"permissions", QStringList{"ui.page", "ui.notify", "settings.own", "runtime.background", "storage.own"}}};
}

bool hasPreviewBuiltin(const QVariantList& plugins, const QString& excluded) {
    for (const auto& value : plugins) {
        const auto row = value.toMap();
        if (row.value("id").toString() != excluded && row.value("builtin").toBool()
            && row.value("installed", true).toBool() && row.value("enabled").toBool()
            && row.value("hasDriver").toBool() && !row.value("blocked").toBool()
            && !row.value("invalid").toBool() && !row.value("newInstall").toBool()
            && !row.value("removalPendingRestart").toBool()) return true;
    }
    return false;
}

QString previewPluginIcon(const QString& pluginId, bool hasDriver, bool invalid) {
    if (invalid) return hasDriver ? QStringLiteral("keyboard") : QStringLiteral("puzzle");
    if (pluginId == QStringLiteral("xiaoji.driver.xiaoji"))
        return QmlIconProvider::pageIconName(QStringLiteral(":/plugin-examples/driver-xiaoji/icons/driver.svg"));
    if (pluginId == QStringLiteral("xiaoji.driver.dd"))
        return QmlIconProvider::pageIconName(QStringLiteral(":/plugin-examples/driver-dd/icons/driver.svg"));
    if (pluginId == QStringLiteral("xiaoji.driver.usb"))
        return QmlIconProvider::pageIconName(QStringLiteral(":/plugin-examples/driver-usb/icons/usb.svg"));
    if (pluginId == QStringLiteral("xiaoji.page.overlay"))
        return QmlIconProvider::pageIconName(QStringLiteral(":/plugin-examples/overlay/icons/overlay.svg"));
    if (pluginId == QStringLiteral("xiaoji.page.usage")) return QStringLiteral("bar-chart");
    if (pluginId == QStringLiteral("xiaoji.page.baixiaosheng"))
        return QmlIconProvider::pageIconName(QStringLiteral(":/plugin-examples/baixiaosheng/icons/baixiaosheng.svg"));
    if (pluginId == QStringLiteral("xiaoji.pet.xiaoji"))
        return QmlIconProvider::pageIconName(QStringLiteral(":/plugin-examples/xiaoji-pet/icons/pet.svg"));
    if (pluginId == QStringLiteral("example.status-page"))
        return QmlIconProvider::pageIconName(QStringLiteral(":/plugin-examples/status/icons/status.svg"));
    return hasDriver ? QStringLiteral("keyboard") : QStringLiteral("puzzle");
}
}

PreviewController::~PreviewController() {
    pluginCenter_.withdrawAllPluginUi();
    pluginCenter_.setTrayContextProvider({});
    pluginCenter_.setPageContextProvider({});
    pluginCenter_.setPanelContextProvider({});
    if (overlayRuntime_) {
        disconnect(overlayRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
        overlayRuntime_->shutdown(QStringLiteral("exit")); overlayRuntime_.reset();
    }
    if (usageRuntime_) {
        disconnect(usageRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
        usageRuntime_->shutdown(QStringLiteral("exit")); usageRuntime_.reset();
    }
    if (petRuntime_) {
        disconnect(petRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
        petRuntime_->shutdown(QStringLiteral("exit")); petRuntime_.reset();
    }
    petContext_.deactivate(); petContext_.releaseQmlEngine();
    baixiaoshengContext_.deactivate(); baixiaoshengContext_.releaseQmlEngine();
    usageContext_.deactivate(); usageContext_.releaseQmlEngine();
    overlayContext_.deactivate(); overlayContext_.releaseQmlEngine();
    pluginContext_.deactivate(); pluginContext_.releaseQmlEngine();
}

// 初始化预览插件列表，灵动岛沿用正式清单的采集权限，其他窗口按各自声明展示。
void PreviewController::initializePreviewPlugins(bool enabled) {
    if (usageRuntime_) {
        pluginCenter_.withdrawPluginUi(usageContext_.pluginId());
        disconnect(usageRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
        usageRuntime_->shutdown(QStringLiteral("updated")); usageRuntime_.reset();
        usageContext_.releaseQmlEngine();
    }
    previewPlugins_ = {
        QVariantMap{{"id", "xiaoji.driver.xiaoji"}, {"name", tr("小叽驱动")}, {"author", tr("小叽官方")}, {"version", "1.0.0"}, {"description", tr("默认输入驱动，支持键盘、鼠标与滚轮。")}, {"builtin", true}, {"bundled", true}, {"official", true}, {"enabled", true}, {"hasDriver", true}, {"hasPage", false}, {"source", tr("内置")}, {"installationSource", tr("随程序提供（示例）")}, {"permissions", QStringList{"driver.provide", "device.identify"}}},
        QVariantMap{{"id", "xiaoji.driver.dd"}, {"name", tr("DD 驱动")}, {"author", tr("小叽官方")}, {"version", "1.0.0"}, {"description", tr("支持键盘、鼠标移动与滚轮输出。")}, {"builtin", true}, {"bundled", true}, {"official", true}, {"enabled", true}, {"hasDriver", true}, {"hasPage", false}, {"source", tr("内置")}, {"installationSource", tr("随程序提供（示例）")}, {"permissions", QStringList{"driver.provide", "device.identify"}}}
    };
    baixiaoshengContext_.activate();
    baixiaoshengContext_.setSettings({{"demoData", enabled}});
    // The page caches API responses through storage.own; the preview answers from memory only.
    baixiaoshengContext_.setMemoryData(QStringLiteral("preview"), {});
    // 桌宠工坊预览只存内存，避免写入正式角色库。
    petContext_.setMemoryData(QStringLiteral("characters"), {{"items", QVariantList{}}});
    previewPlugins_.append(QVariantMap{{"id", "xiaoji.page.overlay"}, {"name", tr("灵动岛浮窗")},
        {"author", tr("小叽官方")}, {"version", "1.0.0"}, {"description", tr("在桌面顶部悬浮显示灵动岛状态胶囊、实时按键速率与详情抽屉，支持顶栏一键开关、锁定穿透、0% 全透明、背景模糊与字体颜色自定义。")},
        {"builtin", true}, {"bundled", true}, {"official", true}, {"source", tr("随程序提供")}, {"enabled", true}, {"hasDriver", false}, {"hasPage", false},
        {"hasBackground", true}, {"hasWindow", true}, {"backgroundMode", "enabled"},
        {"permissions", QStringList{"runtime.background", "ui.window", "screen.backdrop", "ui.panel", "engine.read", "engine.inspect", "engine.control", "settings.own"}}});
    usageContext_.activate();
    usageContext_.setMemoryData(QStringLiteral("usage"), {{"schemaVersion", 1}, {"legacyImportVersion", 1},
        {"legacyDailyUsageMs", QVariantMap{}}, {"dailyUsageMs", QVariantMap{}}});
    previewPlugins_.append(QVariantMap{{"id", "xiaoji.page.usage"}, {"name", tr("使用统计")},
        {"author", tr("小叽官方")}, {"version", "1.0.0"}, {"description", tr("记录有效使用时长，查看每日热力图和全年月度趋势。")},
        {"source", tr("官方")}, {"official", true}, {"enabled", true}, {"hasPage", true}, {"hasBackground", true},
        {"backgroundMode", "enabled"}, {"permissions", QStringList{"ui.page", "runtime.background", "engine.read", "storage.own", "messaging.own", "log.write"}}});
    auto baixiaosheng = baixiaoshengExample(baixiaoshengContext_.pluginId());
    baixiaosheng.insert("enabled", true);
    previewPlugins_.append(baixiaosheng);
    if (enabled) previewPlugins_.append(QVariantMap{{"id", "example.status-page"}, {"name", tr("运行状态面板")},
        {"author", tr("SDK 示例")}, {"version", "1.0.0"}, {"latestVersion", "1.0.1"}, {"description", tr("读取运行状态，保存插件自己的显示标题。")},
        {"source", tr("本地")}, {"enabled", true}, {"hasPage", true}, {"hasDriver", false}, {"reviewed", false},
        {"permissions", QStringList{"ui.page", "engine.read", "settings.own"}}});
    if (enabled) previewPlugins_.append(QVariantMap{{"id", "xiaoji.pet.xiaoji"}, {"name", tr("江湖啾伴")},
        {"author", tr("小叽官方")}, {"version", "1.0.0"}, {"description", tr("剑网3 二十一门派像素桌宠。键盘模式跟随键鼠输入，支持三种配列和两种朝向。正常模式可摸头、漫步、触发门派招牌动作，还会跟随连发和循环演练。")},
        {"source", tr("官方")}, {"official", true}, {"enabled", true}, {"hasPage", true}, {"hasDriver", false}, {"hasBackground", true}, {"hasWindow", true},
        {"backgroundEnabled", false}, {"permissions", QStringList{"ui.page", "ui.window", "ui.tray", "runtime.background", "messaging.own", "settings.own", "storage.own", "engine.read", "input.observe"}}});
    // 只加载打入预览资源的两个示例，不访问用户安装目录。
    if (enabled) for (const auto* folder : {"theme-pack", "sound-pack"}) {
        Plugins::Manifest pack;
        QString error;
        if (!Plugins::readManifest(QStringLiteral(":/plugin-examples/%1/plugin.json").arg(QString::fromLatin1(folder)), &pack, &error)) continue;
        auto row = pack.presentation();
        row.insert("source", tr("本地"));
        row.insert("enabled", true);
        row.insert("colors", pack.themePack.toVariantMap());
        row.insert("soundFiles", QVariant::fromValue(pack.soundPack));
        previewPlugins_.append(row);
    }
    if (enabled) previewPlugins_.append(QVariantMap{{"id", "example.broken-page"}, {"name", tr("异常插件（示例）")},
        {"author", tr("SDK 示例")}, {"version", "1.0.0"}, {"description", tr("清单或文件异常时仍保留管理条目。")},
        {"source", tr("插件中心")}, {"enabled", false}, {"invalid", true}, {"blocked", true},
        {"integrityError", true}, {"canRepair", true}, {"repairRequiresRestart", false},
        {"installationSource", tr("插件中心下载（示例）")}, {"error", tr("插件文件已变化或缺失，已停止加载，请重新安装该版本。")}});
    if (enabled) previewPlugins_.append(QVariantMap{{"id", "example.self-described"}, {"name", tr("本地工具（示例）")},
        {"author", tr("小叽官方")}, {"version", "1.0.0"}, {"enabled", false}, {"source", tr("本地导入")},
        {"description", tr("作者文字由插件自行填写，显示名称不会授予官方身份。")}});
    syncPreviewPet();
    syncPreviewUsage();
    syncPreviewOverlay();
    refreshPreviewPlugins();
}

void PreviewController::syncPreviewUsage() {
    bool enabled = false;
    for (const auto& item : previewPlugins_) {
        const auto row = item.toMap();
        if (row.value("id").toString() == QStringLiteral("xiaoji.page.usage")) {
            enabled = row.value("enabled").toBool() && row.value("installed", true).toBool();
        }
    }
    if (!enabled) {
        pluginCenter_.withdrawPluginUi(usageContext_.pluginId());
        if (usageRuntime_) {
            disconnect(usageRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
            usageRuntime_->shutdown(QStringLiteral("disabled")); usageRuntime_.reset();
        }
        usageContext_.deactivate();
        usageContext_.releaseQmlEngine();
        return;
    }
    if (usageRuntime_) return;
    usageContext_.activate();
    Plugins::Manifest manifest;
    QString error;
    if (!Plugins::readManifest(QStringLiteral(":/plugin-examples/usage/plugin.json"), &manifest, &error)) {
        usageContext_.setRuntime({{"status", "error"}, {"backgroundRunning", false}, {"error", error}});
        return;
    }
    usageRuntime_ = std::make_unique<Plugins::PluginRuntime>(manifest, &usageContext_, QVariantMap{}, this);
    connect(usageRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
    connect(usageRuntime_.get(), &Plugins::PluginRuntime::backgroundRequested, this, [this](bool running) {
        handlePluginAction(QStringLiteral("background"), QStringLiteral("xiaoji.page.usage"), running);
    });
    connect(usageRuntime_.get(), &Plugins::PluginRuntime::backgroundFailed, this, [this](const QString&) {
        for (auto& item : previewPlugins_) {
            auto row = item.toMap();
            if (row.value("id").toString() == QStringLiteral("xiaoji.page.usage")) { row.insert("backgroundEnabled", false); item = row; }
        }
        refreshPreviewPlugins();
    });
    QTimer::singleShot(0, usageRuntime_.get(), [this] { if (usageRuntime_) usageRuntime_->startBackground(QStringLiteral("enabled")); });
}

void PreviewController::syncPreviewPet() {
    bool enabled = false;
    bool resume = false;
    for (const auto& row : previewPlugins_) if (row.toMap().value("id").toString() == QStringLiteral("xiaoji.pet.xiaoji")) {
        enabled = row.toMap().value("enabled").toBool(); resume = row.toMap().value("backgroundEnabled").toBool();
    }
    if (!enabled) {
        pluginCenter_.withdrawPluginUi(petContext_.pluginId());
        if (petRuntime_) {
            disconnect(petRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
            petRuntime_->shutdown(QStringLiteral("disabled")); petRuntime_.reset();
        }
        petContext_.deactivate();
        petContext_.releaseQmlEngine();
        return;
    }
    if (petRuntime_) return;
    petContext_.activate();
    Plugins::Manifest manifest;
    QString error;
    if (!Plugins::readManifest(QStringLiteral(":/plugin-examples/xiaoji-pet/plugin.json"), &manifest, &error)) {
        petContext_.setRuntime({{"status", "error"}, {"backgroundRunning", false}, {"error", error}});
        return;
    }
    petRuntime_ = std::make_unique<Plugins::PluginRuntime>(manifest, &petContext_, previewPetWindowState_, this);
    connect(petRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
    connect(petRuntime_.get(), &Plugins::PluginRuntime::windowStateSaved, this, [this](const QVariantMap& state) { previewPetWindowState_ = state; });
    connect(petRuntime_.get(), &Plugins::PluginRuntime::backgroundRequested, this, [this](bool running) {
        handlePluginAction(QStringLiteral("background"), QStringLiteral("xiaoji.pet.xiaoji"), running);
    });
    connect(petRuntime_.get(), &Plugins::PluginRuntime::backgroundFailed, this, [this](const QString&) {
        for (auto& item : previewPlugins_) {
            auto row = item.toMap();
            if (row.value("id").toString() == QStringLiteral("xiaoji.pet.xiaoji")) { row.insert("backgroundEnabled", false); item = row; }
        }
        refreshPreviewPlugins();
    });
    if (resume) QTimer::singleShot(0, petRuntime_.get(), [this] { if (petRuntime_) petRuntime_->startBackground(QStringLiteral("restore")); });
}

void PreviewController::refreshPluginRuntimeState() {
    const auto repeat = keys_.model()->state();
    const auto macro = macros_.model()->state();
    const bool repeatRunning = repeat.value("running").toBool();
    const bool macroRunning = macro.value("running").toBool();
    if (!previewWasRepeatRunning_ && repeatRunning) {
        ++previewRepeatSession_;
        previewRepeatSessionActions_ = 0;
    }
    previewWasRepeatRunning_ = repeatRunning;
    if (!previewWasMacroRunning_ && macroRunning) {
        ++previewMacroSession_;
        previewMacroSessionActions_ = 0;
    }
    previewWasMacroRunning_ = macroRunning;
    const bool repeatPaused = repeatRunning && repeat.value("overviewPaused").toBool();
    const bool macroPaused = macroRunning && macro.value("overviewPaused").toBool();
    const QStringList driverIds{QStringLiteral("xiaoji.driver.xiaoji/default"), QStringLiteral("xiaoji.driver.dd/default"), QStringLiteral("xiaoji.driver.usb/default")};
    const bool driverReady = (driverMode_ == DriverMode::Xiaoji && xiaojiInstalled_)
        || (driverMode_ == DriverMode::Legacy && ddInstalled_)
        || (driverMode_ == DriverMode::Usb && hidInstalled_);
    const QVariantMap state{{"version", version()},
        {"driver", QStringList{tr("小叽"), QStringLiteral("DD"), QStringLiteral("USB")}[static_cast<int>(driverMode_)]},
        {"driverId", driverIds[static_cast<int>(driverMode_)]},
        {"driverReady", driverReady},
        {"driverError", driverReady ? QString() : tr("示例驱动未安装或未就绪")},
        {"gameGateEnabled", settingsPage_.state().value("gameGateEnabled").toBool()},
        {"repeatRunning", repeatRunning}, {"macroRunning", macroRunning},
        {"repeatActive", repeatRunning && !repeatPaused}, {"macroActive", macroRunning && !macroPaused},
        {"repeatPaused", repeatPaused}, {"macroPaused", macroPaused}, {"gameGatePaused", false},
        {"gameForeground", repeatRunning || macroRunning},
        {"confirmedActions", QVariant::fromValue(qulonglong(previewConfirmedActions_))},
        {"repeatSession", QVariant::fromValue(qulonglong(previewRepeatSession_))},
        {"repeatSessionActions", QVariant::fromValue(qulonglong(previewRepeatSessionActions_))},
        {"macroSession", QVariant::fromValue(qulonglong(previewMacroSession_))},
        {"macroSessionActions", QVariant::fromValue(qulonglong(previewMacroSessionActions_))}};
    pluginContext_.setRuntimeState(state);
    petContext_.setRuntimeState(state);
    usageContext_.setRuntimeState(state);
    overlayContext_.setRuntimeState(state);
    QVariantList bindings, held;
    QVariantMap independent;
    QString sequence;
    for (const auto& value : keys_.model()->rows()) {
        const auto row = value.toMap();
        if (!row.value("enabled").toBool()) continue;
        const auto text = row.value("keyText").toString();
        const auto name = row.value("name").toString();
        const QVariantMap binding{{"id", row.value("id").toString()}, {"keyId", row.value("id").toString()},
            {"keyText", text}, {"label", name.isEmpty() ? text : tr("%1（%2）").arg(name, text)}, {"mode", row.value("mode")}};
        bindings.append(binding);
        if (repeatRunning && !repeatPaused && row.value("mode").toInt() == 1) held.append(binding);
        if (repeatRunning && row.value("mode").toInt() == 2 && independent.isEmpty()) independent = binding;
        if (repeatRunning && row.value("mode").toInt() == 3 && sequence.isEmpty()) sequence = row.value("id").toString();
    }
    QString stepLabel;
    int stepIndex = -1;
    const auto steps = macros_.model()->rows();
    for (qsizetype index = 0; index < steps.size(); ++index) {
        const auto step = steps[index].toMap();
        if (!step.value("enabled").toBool()) continue;
        stepIndex = static_cast<int>(index);
        stepLabel = step.value("name").toString().isEmpty() ? step.value("keyText").toString()
            : tr("%1（%2）").arg(step.value("name").toString(), step.value("keyText").toString());
        break;
    }
    overlayContext_.setEngineDetails({{"repeat", QVariantMap{{"available", true}, {"enabled", repeat.value("profileEnabled")},
        {"running", repeatRunning}, {"paused", repeatPaused}, {"holdPriorityActive", false}, {"hotkey", repeat.value("hotkey")},
        {"sequenceHotkey", repeat.value("hasSequenceKey").toBool() ? repeat.value("sequenceKey") : QVariant()},
        {"pauseKeys", repeat.value("pauseKeys").toStringList()}, {"bindings", bindings}, {"holdKeys", held},
        {"independentKey", independent}, {"sequenceTaskId", sequence}}},
        {"macro", QVariantMap{{"available", true}, {"enabled", macro.value("profileEnabled")}, {"running", macroRunning},
            {"paused", macroPaused}, {"hotkey", macro.value("hotkey")}, {"triggerMode", macro.value("triggerMode")},
            {"loopCount", macro.value("loopCount")}, {"completedLoops", macroRunning ? static_cast<int>(previewMacroSessionActions_ / 6) : 0},
            {"pauseKeys", macro.value("pauseKeys").toStringList()},
            {"currentStep", stepIndex}, {"currentStepLabel", stepLabel}}}});
}

void PreviewController::refreshPreviewPetInput() {
    const bool repeatActive = keys_.model()->state().value("running").toBool() && !keys_.model()->state().value("overviewPaused").toBool();
    const bool macroActive = macros_.model()->state().value("running").toBool() && !macros_.model()->state().value("overviewPaused").toBool();
    if (overlayContext_.active() && (repeatActive || macroActive)) {
        if (repeatActive) {
            previewRepeatSessionActions_ += 2;
            previewConfirmedActions_ += 2;
        }
        if (macroActive) {
            previewMacroSessionActions_ += 1;
            previewConfirmedActions_ += 1;
        }
        refreshPluginRuntimeState();
    }
    if (!petContext_.wantsInputActivity()) return;
    const auto state = petContext_.state();
    const bool active = state.value("repeatActive").toBool() || state.value("macroActive").toBool();
    const int codes[] = {0x31, 0x32, 0x70, 0x57, 0x20};
    const auto step = petInputStep_++;
    QVariantList keys;
    const auto appendKey = [&keys](int code, int hits, bool mouse = false) {
        keys.append(QVariantMap{{"code", code}, {"mouse", mouse},
            {"physicalDown", false}, {"physicalHits", 0}, {"outputDown", true}, {"outputHits", hits}});
    };
    const auto phase = step % 40;
    if (active && phase >= 12 && phase <= 16) {
        appendKey(0x65, phase == 12 ? 1 : 0);
        appendKey(0x46, phase == 12 ? 1 : 0);
        if (phase >= 14) appendKey(0x0d, phase == 14 ? 1 : 0);
    } else if (active && phase < 12 && step % 2 == 0) appendKey(codes[(step / 2) % 5], 1);
    else if (active && phase >= 20 && phase <= 25) {
        appendKey(1, phase == 20 ? 1 : 0, true);
        if (phase >= 23) appendKey(0x46, phase == 23 ? 1 : 0);
    }
    petContext_.setInputActivity({{"keys", keys}, {"privacy", false}, {"available", true},
        {"physicalWheel", 0}, {"outputWheel", 0}, {"outputActivity", !keys.isEmpty()}, {"physicalActivity", false}, {"error", QString()}});
}

// 根据示例插件启停状态同步页面、资源包与驱动，不执行系统操作。
void PreviewController::refreshPreviewPlugins() {
    // 百晓生提供一个仅供预览的 RC，开关变化同时反映到已安装、发现列表和角标。
    const bool includeRc = demoData_ && settingsPage_.state().value("pluginReleaseCandidates").toBool();
    const auto almanacVersion = includeRc ? QStringLiteral("1.0.1-rc.1") : QStringLiteral("1.0.0");
    QVariantList pages, panels, providers, installedPlugins, builtinPlugins;
    const QStringList ids{QStringLiteral("xiaoji.driver.xiaoji"), QStringLiteral("xiaoji.driver.dd"), QStringLiteral("xiaoji.driver.usb")};
    bool selectedAvailable = false;
    for (const auto& item : previewPlugins_) {
        const auto row = item.toMap();
        if (row.value("id").toString() == ids[static_cast<int>(driverMode_)] && row.value("enabled").toBool()
            && !row.value("blocked").toBool() && !row.value("newInstall").toBool()) selectedAvailable = true;
    }
    if (!selectedAvailable) for (const auto& item : previewPlugins_) {
        const auto row = item.toMap();
        const auto index = ids.indexOf(row.value("id").toString());
        if (index >= 0 && row.value("enabled").toBool() && !row.value("blocked").toBool() && !row.value("newInstall").toBool()) {
            driverMode_ = static_cast<DriverMode>(index); refreshDriver(); break;
        }
    }
    QVariantList themes;
    previewSounds_.clear();
    for (auto& value : previewPlugins_) {
        auto row = value.toMap();
        const bool baixiaosheng = row.value("id").toString() == baixiaoshengContext_.pluginId();
        const bool pet = row.value("id").toString() == QStringLiteral("xiaoji.pet.xiaoji");
        const bool usage = row.value("id").toString() == QStringLiteral("xiaoji.page.usage");
        const bool overlay = row.value("id").toString() == QStringLiteral("xiaoji.page.overlay");
        const bool installed = row.value("installed", true).toBool();
        row.insert("installed", installed);
        row.insert("icon", previewPluginIcon(row.value("id").toString(), row.value("hasDriver").toBool(),
            row.value("invalid").toBool() || row.value("integrityError").toBool()));
        if (!installed) row.insert("enabled", false);
        const bool bundled = row.value("bundled").toBool();
        const bool publisherVerified = !bundled && !row.value("integrityError").toBool()
            && (row.value("official").toBool() || row.value("publisherVerified").toBool());
        row.insert("publisherVerified", publisherVerified);
        const auto publisher = row.value("publisher").toString();
        const auto repository = row.value("repository").toString();
        row.insert("publisher", publisherVerified ? publisher.isEmpty() ? QStringLiteral("gitee:fourteen-fourteen") : publisher : QString());
        row.insert("repository", publisherVerified ? repository.isEmpty() ? QStringLiteral("https://gitee.com/fourteen-fourteen/xiao-ji-auto-key-plugins") : repository : QString());
        if (bundled) row.insert("source", tr("随程序提供"));
        else if (row.value("source").toString() == tr("本地")) row.insert("source", tr("本地导入"));
        else if (row.value("source").toString() == tr("官方") || row.value("source").toString() == tr("社区")
            || row.value("source").toString() == tr("随程序提供")) row.insert("source", tr("插件中心"));
        if (bundled || row.value("integrityError").toBool()) row.insert("reviewed", false);
        row.insert("minHostVersion", row.value("official").toBool() || row.value("hasTheme").toBool() || row.value("hasSound").toBool()
            ? QStringLiteral("1.1.9") : QStringLiteral("1.1.8"));
        if (baixiaosheng) row.insert("latestVersion", almanacVersion);
        const auto latestVersion = row.value("latestVersion").toString();
        const bool updateAvailable = installed && demoData_ && !row.value("pending").toBool() && !latestVersion.isEmpty()
            && Plugins::compareVersions(latestVersion, row.value("version").toString()) > 0;
        row.insert("latestReviewed", false);
        row.insert("updateAvailable", updateAvailable);
        row.insert("notes", !updateAvailable ? QString() : baixiaosheng ? tr("试用新版活动日历。") : tr("SDK 示例更新，优化运行状态显示。"));
        row.insert("currentDriver", row.value("id").toString() == ids[static_cast<int>(driverMode_)]);
        const bool lastBuiltin = row.value("builtin").toBool() && row.value("hasDriver").toBool() && !hasPreviewBuiltin(previewPlugins_, row.value("id").toString());
        row.insert("canDisable", installed && !lastBuiltin);
        row.insert("canRemove", installed && !lastBuiltin);
        row.insert("canEnable", !row.value("removalPendingRestart").toBool());
        row.insert("disableReason", installed && lastBuiltin ? tr("至少保留一个可用的内置驱动，请先安装并启用另一种内置驱动。") : QString());
        row.insert("hasSystemDriverUninstall", row.value("id").toString() == ids[0] || row.value("id").toString() == ids[1]);
        if (overlay) {
            row.insert("hasPanel", true);
            const auto runtime = overlayRuntime_ ? overlayRuntime_->presentation() : overlayContext_.runtime();
            row.insert("runtimeStatus", runtime.value("status", "stopped")); row.insert("backgroundRunning", runtime.value("backgroundRunning", false));
            row.insert("runtimeError", runtime.value("error")); row.insert("windows", runtime.value("windows"));
        } else if (usage) {
            const auto runtime = usageRuntime_ ? usageRuntime_->presentation() : usageContext_.runtime();
            row.insert("runtimeStatus", runtime.value("status", "stopped")); row.insert("backgroundRunning", runtime.value("backgroundRunning", false));
            row.insert("runtimeError", runtime.value("error")); row.insert("commands", runtime.value("commands"));
        } else if (pet && petRuntime_) {
            const auto runtime = petRuntime_->presentation();
            row.insert("runtimeStatus", runtime.value("status")); row.insert("backgroundRunning", runtime.value("backgroundRunning"));
            row.insert("runtimeError", runtime.value("error")); row.insert("windows", runtime.value("windows")); row.insert("commands", runtime.value("commands"));
        } else if (pet) {
            row.insert("runtimeStatus", petContext_.runtime().value("status", "stopped")); row.insert("backgroundRunning", false);
            row.insert("runtimeError", petContext_.runtime().value("error")); row.insert("windows", QVariantList{}); row.insert("commands", QVariantList{});
        }
        if (baixiaosheng) {
            const bool running = installed && row.value("enabled").toBool() && row.value("backgroundEnabled").toBool();
            const QString status = running ? QStringLiteral("running") : QStringLiteral("stopped");
            baixiaoshengContext_.setRuntime({{"status", status}, {"backgroundRunning", running}, {"backgroundMode", "manual"}});
            row.insert("runtimeStatus", status);
            row.insert("backgroundRunning", running);
        }
        const auto cached = previewPackages_.value(row.value("id").toString());
        row.insert("downloaded", !cached.isEmpty() && cached == latestVersion);
        row.insert("repairDownloaded", !cached.isEmpty() && cached == row.value("version").toString());
        value = row;
        if (row.value("builtin").toBool()) builtinPlugins.append(row);
        if (installed) installedPlugins.append(row);
        if (!installed || !row.value("enabled").toBool() || row.value("blocked").toBool() || row.value("newInstall").toBool()) continue;
        const auto packId = row.value("id").toString();
        if (row.value("hasTheme").toBool()) {
            auto colors = row.value("colors").toMap();
            colors.insert("id", packId);
            colors.insert("name", row.value("name"));
            themes.append(colors);
        }
        if (row.value("hasSound").toBool())
            previewSounds_.insert(packId, Plugins::SoundPack{row.value("name").toString(), {},
                row.value("soundFiles").value<QMap<QString, QString>>()});
        if (overlay) {
            Plugins::Manifest manifest;
            QString error;
            if (Plugins::readManifest(QStringLiteral(":/plugin-examples/overlay/plugin.json"), &manifest, &error))
                for (const auto& panel : manifest.panels) panels.append(QVariantMap{{"id", manifest.providerId(panel.id)},
                    {"pluginId", manifest.id}, {"pluginName", manifest.name}, {"slot", panel.slot}, {"order", panel.order}, {"source", Plugins::qmlSource(manifest, panel.file)}});
        }
        if (row.value("hasPage").toBool()) {
            pages.append(QVariantMap{{"id", QStringLiteral("plugin:") + row.value("id").toString() + (pet ? QStringLiteral("/settings") : QStringLiteral("/main"))},
                {"pluginId", row.value("id")}, {"version", row.value("version")}, {"title", usage ? tr("使用统计") : baixiaosheng ? tr("百晓生") : pet ? tr("江湖啾伴") : tr("运行面板")},
                {"icon", previewPluginIcon(row.value("id").toString(), false, false)},
                {"source", QUrl(usage ? QStringLiteral("qrc:/plugin-examples/usage/Main.qml") : baixiaosheng ? QStringLiteral("qrc:/plugin-examples/BaixiaoshengPreview.qml")
                    : pet ? QStringLiteral("qrc:/plugin-examples/xiaoji-pet/Main.qml") : QStringLiteral("qrc:/plugin-examples/status/Main.qml"))}});
        }
        if (row.value("hasDriver").toBool()) providers.append(QVariantMap{{"id", row.value("id").toString() + QStringLiteral("/default")}, {"name", row.value("name")}});
    }
    QVariantList discover{
        baixiaoshengExample(baixiaoshengContext_.pluginId()),
        QVariantMap{{"id", "xiaoji.driver.xiaoji"}, {"name", tr("小叽驱动")}, {"author", tr("小叽官方")},
            {"version", "1.0.0"}, {"description", tr("内置驱动的独立发行版本，可从发现安装或更新。")},
            {"builtin", true}, {"official", true}, {"hasDriver", true}, {"compatible", true}, {"source", tr("官方")}},
        QVariantMap{{"id", "xiaoji.driver.dd"}, {"name", tr("DD 驱动")}, {"author", tr("小叽官方")},
            {"version", "1.0.0"}, {"description", tr("内置驱动的独立发行版本，可从发现安装或更新。")},
            {"builtin", true}, {"official", true}, {"hasDriver", true}, {"compatible", true}, {"source", tr("官方")}},
        QVariantMap{{"id", "xiaoji.page.overlay"}, {"name", tr("灵动岛浮窗")}, {"author", tr("小叽官方")},
            {"version", "1.0.0"}, {"description", tr("随程序提供，也可独立安装和更新。支持灵动岛胶囊、实时速率、顶栏一键开关与详情抽屉。")},
            {"builtin", true}, {"official", true}, {"hasDriver", false}, {"hasPage", false}, {"hasBackground", true}, {"hasWindow", true},
            {"backgroundMode", "enabled"}, {"compatible", true}, {"source", tr("官方")},
            {"permissions", QStringList{"runtime.background", "ui.window", "screen.backdrop", "ui.panel", "engine.read", "engine.inspect", "engine.control", "settings.own"}}},
        QVariantMap{{"id", "xiaoji.page.usage"}, {"name", tr("使用统计")}, {"author", tr("小叽官方")},
            {"version", "1.0.0"}, {"description", tr("启用插件即累计有效使用时长，并自动继承旧版历史。")},
            {"backgroundMode", "enabled"},
            {"official", true}, {"hasPage", true}, {"hasBackground", true}, {"compatible", true}, {"reviewed", false},
            {"source", tr("官方")}, {"permissions", QStringList{"ui.page", "runtime.background", "engine.read", "storage.own", "messaging.own", "log.write"}}},
        QVariantMap{{"id", "xiaoji.driver.usb"}, {"name", tr("USB 驱动")}, {"author", tr("小叽官方")},
            {"version", "1.0.0"}, {"description", tr("按需下载，通过 CH552 USB 设备输出。")}, {"official", true},
            {"hasDriver", true}, {"compatible", true}, {"reviewed", false}, {"source", tr("官方")}},
        QVariantMap{{"id", "example.usb-tool"}, {"name", tr("设备工具（示例）")},
        {"author", tr("社区开发者")}, {"version", "1.0.0"}, {"description", tr("公开发布的未审核页面插件。")},
        {"official", false}, {"source", tr("社区")}, {"minHostVersion", "1.1.8"}, {"hasPage", true}, {"hasDriver", false}, {"reviewed", false}, {"compatible", true}}};
    for (auto& item : discover) {
        auto row = item.toMap();
        if (row.value("id").toString() == baixiaoshengContext_.pluginId()) row.insert("version", almanacVersion);
        bool installed = false;
        for (const auto& plugin : previewPlugins_)
            if (plugin.toMap().value("id") == row.value("id") && plugin.toMap().value("installed", true).toBool()) installed = true;
        row.insert("installed", installed);
        row.insert("updateAvailable", false);
        row.insert("latestVersion", row.value("version"));
        row.insert("downloaded", previewPackages_.value(row.value("id").toString()) == row.value("version").toString());
        for (const auto& plugin : previewPlugins_) {
            const auto current = plugin.toMap();
            if (current.value("id") != row.value("id") || !installed) continue;
            row.insert("installedVersion", current.value("version"));
            row.insert("pending", current.value("pending"));
            row.insert("updateAvailable", !current.value("pending").toBool()
                && Plugins::compareVersions(row.value("version").toString(), current.value("version").toString()) > 0);
            break;
        }
        const auto pluginId = row.value("id").toString();
        row.insert("icon", previewPluginIcon(pluginId, row.value("hasDriver").toBool(), false));
        row.insert("minHostVersion", row.value("official").toBool() ? QStringLiteral("1.1.9") : QStringLiteral("1.1.8"));
        row.insert("publisherVerified", true);
        row.insert("bundled", false);
        row.insert("source", tr("插件中心"));
        row.insert("publisher", row.value("official").toBool() ? QStringLiteral("gitee:fourteen-fourteen") : QStringLiteral("github:example"));
        row.insert("repository", row.value("official").toBool() ? QStringLiteral("https://gitee.com/fourteen-fourteen/xiao-ji-auto-key-plugins") : QStringLiteral("https://github.com/example/xiaoji-usb-tool"));
        item = row;
    }
    if (FactionTheme::instance().setPacks(themes, previewThemeId_)) emit themeChanged();
    pluginCenter_.setRegistryConfigured(true);
    pluginCenter_.setSnapshot(installedPlugins, demoData_ ? discover : QVariantList{}, pages, builtinPlugins, panels);
    driverPage_.setProviders(providers, ids[static_cast<int>(driverMode_)] + QStringLiteral("/default"));
    refreshDriver();
    pluginContext_.activate();
    refreshPluginRuntimeState();
    if (currentPage_.startsWith(QStringLiteral("plugin:")) && pluginCenter_.page(currentPage_).isEmpty()) navigate(QStringLiteral("plugins"));
}

// 插件操作只修改预览数据，导入和更换来源均等待用户确认。
void PreviewController::handlePluginAction(const QString& action, const QString& id, const QVariant& value) {
    if (action == QStringLiteral("cancel-download")) {
        if (auto* timer = previewDownloads_.take(id)) { timer->stop(); timer->deleteLater(); }
        pluginCenter_.setDownload(id, -1);
        return;
    }
    if (action == "install" || action == "update" || action == "repair-plugin" || action == "download-only") {
        const auto version = value.toString();
        if (version.isEmpty() || previewDownloads_.contains(id)) return;
        if (previewPackages_.value(id) != version) {
            auto* timer = new QTimer(this);
            previewDownloads_.insert(id, timer);
            pluginCenter_.setDownload(id, 0);
            connect(timer, &QTimer::timeout, this, [this, timer, id, version, action, progress = 0]() mutable {
                progress += 4;
                if (progress < 100) { pluginCenter_.setDownload(id, progress); return; }
                timer->stop(); timer->deleteLater();
                previewDownloads_.remove(id);
                previewPackages_.insert(id, version);
                pluginCenter_.setDownload(id, -1);
                refreshPreviewPlugins();
                if (action != "download-only") handlePluginAction(action, id, version);
            });
            timer->start(120);
            return;
        }
        if (action == "download-only") return;
        previewPackages_.remove(id);
    }
    if (action == QStringLiteral("dialog")) return;
    if (action == QStringLiteral("repository")) {
        pluginCenter_.setStatus(tr("预览只展示发布仓库，不打开外部网页。")); return;
    }
    if (action == QStringLiteral("repair-plugin")) {
        dialog_.present("DialogMessage.qml", tr("重新安装插件"),
            {{"message", tr("重新下载原版插件并保留现有设置。预览只修改内存，不读取插件包或联网。")}},
            [this, id](const QVariantMap&) {
                for (auto& item : previewPlugins_) {
                    auto row = item.toMap();
                    if (row.value("id").toString() != id) continue;
                    row.insert("error", QString()); row.insert("invalid", false); row.insert("blocked", false);
                    row.insert("integrityError", false); row.insert("canRepair", false); row.insert("enabled", true);
                    row.insert("publisherVerified", true); row.insert("publisher", QStringLiteral("github:example"));
                    row.insert("repository", QStringLiteral("https://github.com/example/xiaoji-status-page"));
                    item = row;
                }
                refreshPreviewPlugins();
                pluginCenter_.setStatus(tr("示例插件已恢复认证状态，设置保留；仅修改内存。"));
            }, 430, true);
        return;
    }
    if (action == QStringLiteral("refresh")) {
        if (pluginCenter_.state().value("catalogRefreshing").toBool()) return;
        pluginCenter_.setCatalogRefreshState(true);
        QTimer::singleShot(350, this, [this] {
            refreshPreviewPlugins();
            pluginCenter_.setCatalogRefreshState(false);
        });
        return;
    }
    if (id == QStringLiteral("xiaoji.page.usage") && usageRuntime_ && action == QStringLiteral("background")) {
        return;
    }
    if (id == baixiaoshengContext_.pluginId() && action == QStringLiteral("background")) {
        for (auto& item : previewPlugins_) {
            auto row = item.toMap();
            if (row.value("id").toString() == id && row.value("enabled").toBool()) {
                row.insert("backgroundEnabled", value.toBool());
                item = row;
                break;
            }
        }
        refreshPreviewPlugins();
        return;
    }
    if (id == QStringLiteral("xiaoji.page.overlay") && overlayRuntime_) {
        if (action == QStringLiteral("window") || action == QStringLiteral("window-close") || action == QStringLiteral("window-interactive")) {
            overlayRuntime_->windowAction(action == QStringLiteral("window") ? QStringLiteral("show") : action == QStringLiteral("window-close") ? QStringLiteral("close") : QStringLiteral("configure"), value.toString(),
                action == QStringLiteral("window-interactive") ? QVariantMap{{"clickThrough", false}} : QVariantMap{});
            return;
        }
    }
    if (id == QStringLiteral("xiaoji.pet.xiaoji") && petRuntime_) {
        if (action == QStringLiteral("background")) {
            if (value.toBool()) petRuntime_->startBackground(); else petRuntime_->stopBackground();
            for (auto& item : previewPlugins_) { auto row = item.toMap(); if (row.value("id").toString() == id) { row.insert("backgroundEnabled", value.toBool()); item = row; } }
            refreshPreviewPlugins(); return;
        }
        if (action == QStringLiteral("window") || action == QStringLiteral("window-close") || action == QStringLiteral("window-interactive")) {
            petRuntime_->windowAction(action == QStringLiteral("window") ? QStringLiteral("show") : action == QStringLiteral("window-close") ? QStringLiteral("close") : QStringLiteral("configure"), value.toString(),
                action == QStringLiteral("window-interactive") ? QVariantMap{{"clickThrough", false}} : QVariantMap{});
            return;
        }
        if (action == QStringLiteral("command")) { petContext_.request(value.toString(), {}); return; }
    }
    if (action == QStringLiteral("enable") || action == QStringLiteral("update")) {
        for (auto& item : previewPlugins_) {
            auto row = item.toMap();
            if (row.value("id").toString() != id) continue;
            if (action == QStringLiteral("enable")) {
                if ((!value.toBool() && !row.value("canDisable").toBool()) || (value.toBool() && (row.value("blocked").toBool() || !row.value("canEnable").toBool()))) {
                    pluginCenter_.setStatus(row.value("blocked").toBool() ? row.value("error").toString() : row.value("disableReason").toString());
                    refreshPreviewPlugins(); return;
                }
                row.insert("enabled", value.toBool());
            } else if (id == baixiaoshengContext_.pluginId()) {
                // 纯 QML 候选版即时生效，不要求预览模拟重启。
                row.insert("version", row.value("latestVersion"));
            } else { row.insert("pending", true); row.insert("pendingVersion", row.value("latestVersion")); row.insert("updateAvailable", false); }
            item = row;
        }
    } else if (action == QStringLiteral("open")) {
        navigate(QStringLiteral("plugin:") + id + (id == QStringLiteral("xiaoji.pet.xiaoji") ? QStringLiteral("/settings") : QStringLiteral("/main")));
        return;
    } else if (action == QStringLiteral("remove")) {
        for (const auto& item : previewPlugins_) {
            const auto row = item.toMap();
            if (row.value("id").toString() != id) continue;
            if (!row.value("canRemove").toBool()) { pluginCenter_.setStatus(row.value("disableReason").toString()); return; }
            const bool hasUninstall = row.value("hasSystemDriverUninstall").toBool();
            dialog_.present("DialogMessage.qml", tr("卸载插件"),
                {{"message", tr("移除 %1，保留插件设置。此处只修改预览数据。").arg(row.value("name").toString())},
                    {"optionText", hasUninstall ? tr("同时卸载此插件使用的系统驱动") : QString()}, {"optionChecked", hasUninstall}},
                [this, id](const QVariantMap& fields) {
                    for (qsizetype i = previewPlugins_.size(); i > 0; --i) {
                        auto row = previewPlugins_[i - 1].toMap();
                        if (row.value("id").toString() != id) continue;
                        if (row.value("builtin").toBool() && row.value("hasDriver").toBool() && !hasPreviewBuiltin(previewPlugins_, id)) {
                            pluginCenter_.setStatus(tr("至少保留一个可用的内置驱动。")); return;
                        }
                        if (fields.value("optionChecked").toBool()) {
                            if (id == QStringLiteral("xiaoji.driver.dd")) ddInstalled_ = false;
                            else if (id == QStringLiteral("xiaoji.driver.xiaoji")) xiaojiInstalled_ = false;
                        }
                        if (row.value("builtin").toBool()) {
                            row.insert("installed", false); row.insert("enabled", false); row.insert("pending", false);
                            previewPlugins_[i - 1] = row;
                        } else previewPlugins_.removeAt(i - 1);
                    }
                    syncPreviewPet(); syncPreviewUsage(); syncPreviewOverlay(); refreshPreviewPlugins();
                    pluginCenter_.setStatus(tr("示例插件已卸载，仅修改内存数据。"));
                }, 430, true);
            return;
        }
    } else if (action == QStringLiteral("uninstall-system")) {
        dialog_.present("DialogMessage.qml", tr("卸载系统驱动"),
            {{"message", tr("卸载此插件使用的系统驱动，保留插件本身。此处仅展示预览状态。")}},
            [this, id](const QVariantMap&) {
                if (id == QStringLiteral("xiaoji.driver.xiaoji")) xiaojiInstalled_ = false;
                else if (id == QStringLiteral("xiaoji.driver.dd")) ddInstalled_ = false;
                refreshPreviewPlugins();
            }, 420, true);
        return;
    } else if (action == QStringLiteral("restart")) {
        for (auto& item : previewPlugins_) { auto row = item.toMap(); if (row.value("pending").toBool()) { row.insert("pending", false); row.insert("newInstall", false); row.insert("version", row.value("pendingVersion")); } item = row; }
        pluginCenter_.setStatus(tr("示例更新已应用，没有启动或重启真实程序。"));
    } else if (action == QStringLiteral("import")) {
        // 点击导入时模拟多选，拖入时只取文件数量；预览始终使用内存中的示例插件。
        const int count = value.isValid() ? value.toInt() : 2;
        if (count <= 0) return;
        QVariantList packages;
        QStringList details;
        for (const auto& item : previewPlugins_) {
            auto row = item.toMap();
            if (!row.value("publisherVerified").toBool() || row.value("official").toBool()
                || !row.value("installed", true).toBool()) continue;
            details.append(tr("%1 v%2\n原发布者：%3\n新发布者：发布者未验证\n原来源：%4\n新来源：本地示例插件.zip\n相同插件 ID 不代表相同发布者，原有设置将保留。")
                .arg(row.value("name").toString(), row.value("version").toString(), row.value("publisher").toString(), row.value("repository").toString()));
            row.insert("publisherVerified", false);
            row.insert("publisher", QString());
            row.insert("repository", QString());
            row.insert("reviewed", false);
            row.insert("source", tr("本地导入"));
            row.insert("installationSource", tr("本地示例插件.zip"));
            packages.append(row);
            break;
        }
        const bool sourceChanged = !packages.isEmpty();
        for (int i = sourceChanged ? 1 : 0; i < count; ++i) {
            const auto name = i == 0 ? tr("运行状态面板") : tr("本地示例工具 %1").arg(i);
            packages.append(QVariantMap{{"id", i == 0 ? QStringLiteral("example.status-page") : QStringLiteral("example.local-%1").arg(i)},
                {"name", name}, {"author", tr("SDK 示例")}, {"version", "1.0.0"}, {"description", tr("本地导入示例")},
                {"source", tr("本地导入")}, {"installationSource", name + QStringLiteral(".zip")},
                {"enabled", true}, {"hasPage", i == 0}, {"reviewed", false}});
            details.append(tr("%1 v1.0.0\n发布者未验证 · 未审核\n作者自述：SDK 示例\n安装来源：%1.zip").arg(name));
        }
        const auto title = sourceChanged ? tr("更换插件发布来源") : count > 1 ? tr("批量安装插件") : tr("安装插件");
        const auto accept = sourceChanged ? tr("更换来源并安装") : count > 1 ? tr("安装 %1 个插件").arg(count) : tr("安装");
        dialog_.present("DialogMessage.qml", title,
            {{"message", tr("将安装 %1 个插件。预览只修改示例数据，不读取文件。\n\n%2").arg(count).arg(details.join(QStringLiteral("\n\n")))},
             {"actions", QVariantList{QVariantMap{{"id", "accept"}, {"text", accept}, {"danger", true}, {"primary", true}, {"enabled", true}},
                 QVariantMap{{"id", "cancel"}, {"text", tr("取消")}, {"enabled", true}}}}},
            [this, packages](const QVariantMap&) {
                // 确认后才更新示例列表，重复导入同一个示例不新增条目。
                for (const auto& package : packages) {
                    const auto id = package.toMap().value("id");
                    auto existing = std::find_if(previewPlugins_.begin(), previewPlugins_.end(),
                        [&id](const QVariant& item) { return item.toMap().value("id") == id; });
                    if (existing == previewPlugins_.end()) previewPlugins_.append(package);
                    else if (id.toString() != QStringLiteral("example.status-page")) *existing = package;
                }
                refreshPreviewPlugins();
                const auto result = tr("已导入 %1 个示例插件。").arg(packages.size());
                pluginCenter_.setStatus(result);
                emit pluginCenter_.localImportFinished(result);
            }, 430, true);
        return;
    } else if (action == QStringLiteral("install")) {
        const auto pluginId = id;
        bool present = false;
        for (const auto& item : previewPlugins_) if (item.toMap().value("id").toString() == pluginId && item.toMap().value("installed", true).toBool()) present = true;
        if (!present) {
            for (qsizetype index = previewPlugins_.size(); index > 0; --index)
                if (previewPlugins_[index - 1].toMap().value("id").toString() == pluginId) previewPlugins_.removeAt(index - 1);
            for (const auto& item : pluginCenter_.state().value("discover").toList()) {
                auto row = item.toMap();
                if (row.value("id").toString() != pluginId) continue;
                row.insert("installed", true);
                row.insert("enabled", true);
                row.insert("pending", row.value("hasDriver").toBool());
                row.insert("newInstall", row.value("hasDriver").toBool());
                row.insert("pendingVersion", row.value("version"));
                row.insert("installationSource", tr("插件中心下载（示例）"));
                previewPlugins_.append(row); break;
            }
        }
        pluginCenter_.setStatus(tr("仅安装内存中的示例插件，不读取文件或联网。"));
    } else pluginCenter_.setStatus(tr("此处仅展示插件中心的示例状态，不执行联网或驱动操作。"));
    syncPreviewPet();
    syncPreviewUsage();
    syncPreviewOverlay();
    refreshPreviewPlugins();
}
