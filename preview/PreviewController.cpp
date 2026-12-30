#include "PreviewController.h"

#include "FactionTheme.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/styles/QmlTheme.h"
#include <QDate>
#include <QGuiApplication>
#include <QTimer>
#include <QWindow>
#include <memory>

PreviewController::PreviewController(QObject* parent)
    : QObject(parent), keys_(false, dialog_, overviewDialog_), macros_(true, dialog_, overviewDialog_) {
    FactionTheme::instance().setCurrent(QStringLiteral("qixiu"));
    setDarkMode(true);
    petInputTimer_.setInterval(100);
    connect(&petInputTimer_, &QTimer::timeout, this, &PreviewController::refreshPreviewPetInput);
    const auto syncPetInput = [this] {
        const bool anyRunning = keys_.model()->state().value("running").toBool()
            || macros_.model()->state().value("running").toBool();
        if (petContext_.wantsInputActivity() || (overlayContext_.active() && anyRunning)) petInputTimer_.start();
        else petInputTimer_.stop();
    };
    connect(&petContext_, &PluginPageContext::runtimeChanged, this, syncPetInput);
    connect(&petContext_, &PluginPageContext::activeChanged, this, syncPetInput);
    connect(&petContext_, &PluginPageContext::inputActivitySourcesChanged, this, syncPetInput);
    connect(&overlayContext_, &PluginPageContext::activeChanged, this, syncPetInput);
    const auto workspaceChanged = [this, syncPetInput]() {
        emit activityIconChanged();
        refreshPluginRuntimeState();
        syncPetInput();
    };
    connect(keys_.model(), &PageModel::stateChanged, this, workspaceChanged);
    connect(macros_.model(), &PageModel::stateChanged, this, workspaceChanged);
    connect(&overlayContext_, &PluginPageContext::navigationRequested, this, [this](const QString& page) {
        navigate(page);
        if (window_) { window_->showNormal(); window_->raise(); window_->requestActivate(); }
    });
    overlayContext_.setNotificationCenter(&notificationCenter_);
    connect(&overlayContext_, &PluginPageContext::settingsChanged, this, [this] {
        notificationCenter_.applyOverlaySettings(overlayContext_.settings());
    });
    connect(&notificationCenter_, &OverlayNotificationCenter::activationRequested, this, [this](const QString& page) {
        navigate(page);
        if (window_) { window_->showNormal(); window_->raise(); window_->requestActivate(); }
    });
    connect(&baixiaoshengContext_, &PluginPageContext::notificationRequested, this,
        [this](const QString& title, const QString& message, const QString& pageId, const QVariantMap& options) {
            if (overlayContext_.active()) {
                notificationCenter_.post(baixiaoshengContext_.pluginId(), tr("剑三百晓生"), title, message, pageId, options);
            }
        });
    connect(&overlayContext_, &PluginPageContext::engineRequested, this, [this](bool macro, bool running) {
        if (macro) macros_.model()->update("running", running);
        else keys_.model()->update("running", running);
    });
    connect(this, &PreviewController::themeChanged, &overlayContext_, &PluginPageContext::refreshTheme);
    connect(&keys_, &PreviewWorkspaceController::soundSettingsRequested, this, [this] { showSoundSettings(false); });
    connect(&macros_, &PreviewWorkspaceController::soundSettingsRequested, this, [this] { showSoundSettings(true); });
    connect(&keys_, &PreviewWorkspaceController::aboutRequested, this, [this]() { navigate("about"); });
    connect(&macros_, &PreviewWorkspaceController::aboutRequested, this, [this]() { navigate("about"); });
    connect(&onboarding_, &PreviewOnboardingModel::navigateRequested, this, &PreviewController::navigate);
    connect(&settingsPage_, &SettingsPageModel::startupActionChanged, &settingsPage_, &SettingsPageModel::setStartupAction);
    connect(&settingsPage_, &SettingsPageModel::closeActionChanged, &settingsPage_, &SettingsPageModel::setCloseAction);
    connect(&settingsPage_, &SettingsPageModel::themeModeChanged, this, [this](ThemeMode mode) {
        Fluent::Theme::setThemeMode(mode);
        settingsPage_.setThemeMode(mode);
        QGuiApplication::setPalette(Fluent::Theme::applicationPalette());
        emit themeChanged();
        emit pickerChanged();
    });
    connect(&settingsPage_, &SettingsPageModel::canvasWatermarkOpacityChanged, this, [this](int percent, bool) {
        const int clamped = qBound(0, percent, AppConfig::kMaxCanvasWatermarkOpacity);
        const bool changed = Fluent::Theme::setCanvasWatermarkOpacity(clamped);
        settingsPage_.setCanvasWatermarkOpacity(clamped);
        if (changed) emit themeChanged();
    });
    connect(&settingsPage_, &SettingsPageModel::gameGateEnabledChanged, this, [this](bool enabled) {
        settingsPage_.setGameGateEnabled(enabled);
        refreshPluginRuntimeState();
    });
    connect(&settingsPage_, &SettingsPageModel::autoStartToggled, this, [this](bool enabled) {
        settingsPage_.setAutoStartState({enabled});
    });
    connect(&settingsPage_, &SettingsPageModel::automaticUpdateChecksToggled, &settingsPage_, &SettingsPageModel::setAutomaticUpdateChecks);
    // 切换渠道时刷新示例推荐，下次检查使用当前渠道。
    connect(&settingsPage_, &SettingsPageModel::pluginReleaseCandidatesToggled, this, [this](bool enabled) {
        settingsPage_.setPluginReleaseCandidates(enabled);
        aboutPage_.setUpdateIdle();
        keys_.model()->update("updateVersion", QString());
        refreshPreviewPlugins();
    });
    // The preview never touches Windows toasts; it only shows the states the real page can reach.
    connect(&settingsPage_, &SettingsPageModel::notificationTestRequested, this, [this] {
        settingsPage_.setNotificationNotice(tr("预览不发送通知。正式程序会在这里弹出一条 Windows 通知。"));
    });
    connect(&settingsPage_, &SettingsPageModel::notificationRegistrationRemoveRequested, this, [this] {
        settingsPage_.setNotificationState(true, QString(), false);
        settingsPage_.setNotificationNotice(tr("预览只修改内存，不改动开始菜单或系统登记。"));
    });
    connect(&settingsPage_, &SettingsPageModel::crispyThemeUnlockRequested, this, [this] {
        settingsPage_.setCrispyThemeState(true, FactionTheme::instance().crispyThemeEnabled());
    });
    connect(&settingsPage_, &SettingsPageModel::crispyThemeSelected, this, [this] {
        applyTheme(QStringLiteral("cangjian"), true);
    });
    connect(&pluginCenter_, &PluginCenterModel::actionRequested, this, &PreviewController::handlePluginAction);
    connect(&pluginCenter_, &PageModel::stateChanged, this, [this] {
        sidebar_.setPluginPages(pluginCenter_.state().value("pages").toList());
    });
    pluginCenter_.setTrayContextProvider([this](const QString& id) {
        return id == petContext_.pluginId() && petContext_.active() ? &petContext_ : nullptr;
    });
    pluginCenter_.setPageContextProvider([this](const QString& id) -> QObject* {
        const auto descriptor = pluginCenter_.page(id);
        if (descriptor.isEmpty()) return nullptr;
        if (descriptor.value("pluginId").toString() == QStringLiteral("xiaoji.page.usage")) return &usageContext_;
        if (descriptor.value("pluginId").toString() == baixiaoshengContext_.pluginId()) return &baixiaoshengContext_;
        return descriptor.value("pluginId").toString() == QStringLiteral("xiaoji.pet.xiaoji") ? &petContext_ : &pluginContext_;
    });
    pluginCenter_.setPanelContextProvider([this](const QString& id) -> QObject* {
        const auto descriptor = pluginCenter_.panel(id);
        return descriptor.value("pluginId").toString() == overlayContext_.pluginId() && overlayContext_.active() ? &overlayContext_ : nullptr;
    });
    connect(&petContext_, &PluginPageContext::navigationRequested, this, &PreviewController::navigate);
    connect(this, &PreviewController::themeChanged, &petContext_, &PluginPageContext::refreshTheme);
    connect(this, &PreviewController::themeChanged, &usageContext_, &PluginPageContext::refreshTheme);
    connect(&pluginContext_, &PluginPageContext::navigationRequested, this, &PreviewController::navigate);
    connect(&pluginContext_, &PluginPageContext::messageRequested, this, [this](const QString& title, const QString& message) {
        if (!dialog_.visible()) dialog_.message(title, message);
    });
    connect(&pluginContext_, &PluginPageContext::confirmationRequested, this, [this](const QString& id, const QString& title, const QString& message) {
        if (dialog_.visible()) { emit pluginContext_.confirmationFinished(id, false); return; }
        const auto answered = std::make_shared<bool>(false);
        auto* observer = new QObject(this);
        connect(&dialog_, &PreviewDialogModel::visibleChanged, observer, [this, observer, answered, id] {
            if (!dialog_.visible()) QTimer::singleShot(0, observer, [this, observer, answered, id] {
                if (!*answered) emit pluginContext_.confirmationFinished(id, false);
                observer->deleteLater();
            });
        });
        dialog_.message(title, message, [this, answered, id] { *answered = true; emit pluginContext_.confirmationFinished(id, true); });
    });
    connect(this, &PreviewController::themeChanged, &pluginContext_, &PluginPageContext::refreshTheme);
    connect(this, &PreviewController::themeChanged, &baixiaoshengContext_, &PluginPageContext::refreshTheme);
    connect(&baixiaoshengContext_, &PluginPageContext::backgroundRequested, this, [this](bool running) {
        handlePluginAction(QStringLiteral("background"), baixiaoshengContext_.pluginId(), running);
    });
    // 预览只切换示例偏好，不访问系统触摸板或打开 Windows 设置。
    connect(&driverPage_, &DriverPageModel::touchpadCompatibilityToggled, this, [this](bool enabled) {
        driverPage_.setTouchpadOptions(true, true, enabled);
        refreshDriver();
    });
    connect(&driverPage_, &DriverPageModel::touchpadSettingsRequested, this, [this] {
        dialog_.message(tr("触摸板设置"), tr("正式程序会打开 Windows 触摸板设置。预览不会更改系统灵敏度。"));
    });
    connect(&driverPage_, &DriverPageModel::providerSelected, this, [this](const QString& id) {
        if (id.startsWith(QStringLiteral("xiaoji.driver.dd/"))) emit driverPage_.driverModeChanged(DriverMode::Legacy);
        else if (id.startsWith(QStringLiteral("xiaoji.driver.usb/"))) emit driverPage_.driverModeChanged(DriverMode::Usb);
        else emit driverPage_.driverModeChanged(DriverMode::Xiaoji);
        refreshPreviewPlugins();
    });
    connect(&driverPage_, &DriverPageModel::pluginManagementRequested, this, [this](const QString& operation) {
        if (operation != QStringLiteral("uninstall")) return;
        const QStringList ids{QStringLiteral("xiaoji.driver.xiaoji"), QStringLiteral("xiaoji.driver.dd"), QStringLiteral("xiaoji.driver.usb")};
        handlePluginAction(QStringLiteral("uninstall-system"), ids[static_cast<int>(driverMode_)], {});
    });
    connect(&settingsPage_, &SettingsPageModel::factionChanged, this, &PreviewController::selectFaction);
    connect(&settingsPage_, &SettingsPageModel::autoSwitchFactionThemeToggled, this, [this](bool enabled) {
        autoSwitchFactionTheme_ = enabled;
        settingsPage_.setAutoSwitchFactionTheme(enabled);
        if (enabled && demoData_) {
            const QString roleFaction = settingsPage_.state().value("gameRoleFactionId").toString();
            if (!roleFaction.isEmpty()) selectFaction(roleFaction);
        }
    });
    connect(&settingsPage_, &SettingsPageModel::softwareRenderModeToggled, this, [this](bool enabled) {
        settingsPage_.setSoftwareRenderMode(enabled);
    });
    connect(&settingsPage_, &SettingsPageModel::restartRequested, this, [this]() {
        dialog_.message(tr("界面预览"), tr("预览只在内存中保留开关状态；正式程序点击后会重启并切换渲染模式。"));
    });
    connect(&settingsPage_, &SettingsPageModel::gameGateProcessesEditRequested, this, &PreviewController::showProcesses);
    connect(&settingsPage_, &SettingsPageModel::gameRoleRefreshRequested, this, [this]() {
        if (demoData_) ++demoRoleIndex_;
        refreshDemoGameRole();
    });
    connect(&driverPage_, &DriverPageModel::driverModeChanged, this, [this](DriverMode mode) {
        if (mode == driverMode_) {
            if (mode == DriverMode::Xiaoji && !xiaojiInstalled_ && !xiaojiTrustEstablished_) {
                dialog_.present("DialogMessage.qml", tr("信任小叽本机签名证书"),
                    {{"message", tr("正式程序首次安装时，会单独确认本机签名证书信任，然后自动签名并安装内置驱动。\n\n"
                        "此处只预览确认后的界面状态，不操作证书、驱动或文件。")}},
                    [this](const QVariantMap&) {
                        xiaojiTrustEstablished_ = true;
                        xiaojiInstalled_ = true;
                        refreshDriver();
                    }, 460, true);
                return;
            }
            if (mode == DriverMode::Legacy) ddInstalled_ = true;
            if (mode == DriverMode::Xiaoji) xiaojiInstalled_ = true;
        }
        driverMode_ = mode;
        refreshDriver();
    });
    connect(&driverPage_, &DriverPageModel::uninstallDriverRequested, this, [this](DriverRemovalTarget mode) {
        dialog_.present("DialogMessage.qml", tr("卸载驱动"), {{"message", tr("确认展示卸载后的界面状态？此操作只修改预览数据。")}},
            [this, mode](const QVariantMap&) {
                if (mode == DriverRemovalTarget::Legacy) ddInstalled_ = false;
                if (mode == DriverRemovalTarget::Xiaoji) xiaojiInstalled_ = false;
                if (mode == DriverRemovalTarget::RetiredHid) hidInstalled_ = false;
                refreshDriver();
            }, 400, true);
    });
    connect(&driverPage_, &DriverPageModel::selfCheckRequested, this, &PreviewController::showDriverReport);
    connect(&driverPage_, &DriverPageModel::diagnosticsInfoRequested,
        this, &PreviewController::showDiagnosticReport);
    connect(&driverPage_, &DriverPageModel::refreshRequested, this, &PreviewController::refreshDriver);
    connect(&aboutPage_, &AboutPageModel::checkUpdateRequested, this, [this]() {
        aboutPage_.setChecking();
        QTimer::singleShot(400, this, [this]() {
            if (!demoData_) { aboutPage_.setNoUpdate(); return; }
            auto parts = version().split('.');
            parts.last() = QString::number(parts.last().toInt() + 1);
            auto nextVersion = parts.join('.');
            if (settingsPage_.state().value("pluginReleaseCandidates").toBool()) nextVersion += QStringLiteral("-rc.1");
            aboutPage_.setUpdateAvailable(nextVersion, true);
            keys_.model()->update("updateVersion", nextVersion);
        });
    });
    connect(&aboutPage_, &AboutPageModel::updateActionRequested, this, &PreviewController::showUpdateProgress);
    connect(&aboutPage_, &AboutPageModel::usageGuideRequested, this, [this]() {
        dialog_.message(tr("使用说明"), tr("按键连发：配置按键与启停键，在右侧启动或停止。\n循环连发：配置按键序列、触发方式和循环次数。\n使用统计：查看近期每日时长，下方可按年份查看全年每月时长。\n\n当前为界面预览，配置操作仅修改内存中的示例数据。"));
    });
    connect(&aboutPage_, &AboutPageModel::onboardingRequested, this, [this]() {
        dialog_.resetEditorGuides();
        onboarding_.show();
    });
    connect(&shareBanner_, &ShareImportBannerModel::importRequested, this, [this](const QString&) { showExample(2); });
    setDemoData(true);
}

void PreviewController::attachWindow(QWindow* window) { window_ = window; }
QVariantMap PreviewController::theme() const { return Fluent::qmlTheme(); }
QString PreviewController::version() const { return QStringLiteral(APP_VERSION); }
QString PreviewController::title() const { return tr("小叽按键 · 界面预览"); }

// 正式界面与预览共用动态主题列表。
QVariantList PreviewController::factions() const {
    return FactionTheme::instance().choices();
}

QString PreviewController::activityIcon() const {
    return keys_.model()->state().value("running").toBool() || macros_.model()->state().value("running").toBool()
        ? QStringLiteral("qrc:/assets/icon-active.png") : QStringLiteral("qrc:/assets/icon.png");
}

void PreviewController::setDarkMode(bool dark) {
    selectThemeMode(static_cast<int>(dark ? ThemeMode::Dark : ThemeMode::Light));
}

void PreviewController::selectThemeMode(int mode) {
    if (mode < 0 || mode > 2) return;
    const auto target = static_cast<ThemeMode>(mode);
    Fluent::Theme::setThemeMode(target);
    settingsPage_.setThemeMode(target);
    QGuiApplication::setPalette(Fluent::Theme::applicationPalette());
    emit themeChanged();
    emit pickerChanged();
}

void PreviewController::setSidebarCollapsed(bool collapsed) {
    if (sidebarCollapsed_ == collapsed) return;
    sidebarCollapsed_ = collapsed;
    emit sidebarCollapsedChanged(sidebarCollapsed_);
}

void PreviewController::toggleSidebarCollapsed() {
    setSidebarCollapsed(!sidebarCollapsed_);
}

void PreviewController::setDemoData(bool enabled) {
    if (demoData_ == enabled) return;
    demoData_ = enabled;
    previewThemeId_.clear();
    initializePreviewPlugins(enabled);
    keys_.reset(enabled);
    macros_.reset(enabled);
    QVariantMap days;
    if (enabled) {
        const QDate today = QDate::currentDate();
        for (int offset = 0; offset < 400; ++offset) {
            if (offset % 7 == 2 || offset % 7 == 5) continue;
            const auto milliseconds = static_cast<std::int64_t>((offset * 17 + 12) % 240 + 1) * 60000;
            days.insert(today.addDays(-offset).toString(Qt::ISODate), QVariant::fromValue<qint64>(milliseconds));
        }
        days[today.toString(Qt::ISODate)] = 92 * 60000;
    }
    usageContext_.setMemoryData(QStringLiteral("usage"), {{"schemaVersion", 1}, {"legacyImportVersion", 1},
        {"legacyDailyUsageMs", days}, {"dailyUsageMs", QVariantMap{}}});
    xiaojiInstalled_ = enabled;
    xiaojiTrustEstablished_ = enabled;
    ddInstalled_ = enabled;
    hidInstalled_ = enabled;
    refreshDriver();
    AppConfig settings;
    processes_ = enabled ? QStringList{QStringLiteral("mumu*")} : QStringList{};
    for (const auto& process : processes_) settings.gameGateProcesses.push_back(process.toStdString());
    settings.faction = FactionTheme::instance().current().id.toStdString();
    settings.autoSwitchFactionTheme = autoSwitchFactionTheme_;
    settings.themeMode = Fluent::Theme::themeMode();
    settings.canvasWatermarkOpacity = Fluent::Theme::canvasWatermarkOpacity();
    // 切换示例数据时保持插件渠道与刚生成的示例列表一致。
    settings.pluginReleaseCandidates = settingsPage_.state().value("pluginReleaseCandidates").toBool();
    settings.crispyThemeUnlocked = settingsPage_.state().value("crispyThemeUnlocked").toBool();
    settings.crispyThemeEnabled = FactionTheme::instance().crispyThemeEnabled();
    settingsPage_.setConfig(settings);
    settingsPage_.setAutoStartState({enabled});
    demoRoleIndex_ = 0;
    refreshDemoGameRole();
    aboutPage_.setUpdateIdle();
    onboarding_.skip();
    shareBanner_.hideBanner();
    emit demoDataChanged();
}

void PreviewController::navigate(const QString& page) {
    if (currentPage_ == page) return;
    currentPage_ = page;
    emit currentPageChanged();
    SharedQmlEngine::scheduleMemoryReclaim(450);
}

void PreviewController::requestTrimCache() {
    SharedQmlEngine::scheduleMemoryReclaim();
}

void PreviewController::setPageIncubating(bool active) {
    SharedQmlEngine::setForegroundIncubation(this, active);
}

void PreviewController::selectPage(const QString& page) {
    if (onboarding_.state().value("active").toBool()) return;
    if (QStringList{"keys", "macro", "driver", "settings", "about", "plugins"}.contains(page) || !pluginCenter_.page(page).isEmpty()) navigate(page);
}

void PreviewController::selectFaction(const QString& faction) {
    applyTheme(faction, false);
}

// 与正式界面一样，配色和门派互斥选择，但配色不替换门派身份。
void PreviewController::applyTheme(const QString& faction, bool crispyTheme) {
    auto& theme = FactionTheme::instance();
    const auto packId = theme.packForChoice(faction);
    if (packId.isEmpty() && !theme.find(faction)) return;
    previewThemeId_ = packId;
    theme.setCurrent(packId.isEmpty() ? faction : theme.current().id);
    theme.selectPack(previewThemeId_);
    theme.setCrispyThemeEnabled(crispyTheme);
    settingsPage_.setFaction(theme.current().id);
    settingsPage_.setCrispyThemeState(settingsPage_.state().value("crispyThemeUnlocked").toBool(), crispyTheme);
    emit themeChanged();
}

void PreviewController::startWindowMove() { if (window_) window_->startSystemMove(); }
void PreviewController::minimizeWindow() { if (window_) window_->showMinimized(); }
void PreviewController::closeWindow() { if (window_) window_->close(); }

void PreviewController::refreshDemoGameRole() {
    if (!demoData_) {
        settingsPage_.setGameRoleState(false, false, QString(), QString(), QString(), QString());
        return;
    }
    struct DemoRole {
        const char* factionId;
        QString factionName;
        QString roleName;
    };
    const DemoRole roles[] = {
        {"cangjian", tr("藏剑"), tr("角色一")},
        {"qixiu", tr("七秀"), tr("角色二")},
        {"wanhua", tr("万花"), tr("角色三")},
        {"wuxiang", tr("无相楼"), tr("角色四")},
    };
    const auto& current = roles[demoRoleIndex_ % static_cast<int>(std::size(roles))];
    settingsPage_.setGameRoleState(
        true, true, current.roleName, tr("区服（示例）"), QLatin1String(current.factionId), current.factionName);
    if (autoSwitchFactionTheme_) {
        selectFaction(QLatin1String(current.factionId));
    }
}

// 仅为小叽和 DD 展示笔记本示例，切到 USB 时保留内存中的兼容偏好。
void PreviewController::refreshDriver() {
    const QString name = QStringList{tr("小叽"), "DD", "USB"}[static_cast<int>(driverMode_)];
    const bool ready = driverMode_ == DriverMode::Xiaoji ? xiaojiInstalled_
        : driverMode_ == DriverMode::Legacy ? ddInstalled_ : demoData_;
    driverPage_.setDriverMode(driverMode_);
    const auto providerId = QStringList{QStringLiteral("xiaoji.driver.xiaoji"), QStringLiteral("xiaoji.driver.dd"), QStringLiteral("xiaoji.driver.usb")}[static_cast<int>(driverMode_)];
    bool available = false;
    for (const auto& item : previewPlugins_) {
        const auto row = item.toMap();
        if (row.value("id").toString() == providerId && row.value("enabled").toBool()
            && !row.value("blocked").toBool() && !row.value("newInstall").toBool()) available = true;
    }
    driverPage_.setDriverActions(available && driverMode_ == DriverMode::Xiaoji && xiaojiInstalled_,
        available && driverMode_ == DriverMode::Legacy && ddInstalled_, hidInstalled_);
    driverPage_.setPluginManagement(false, available && ready && driverMode_ != DriverMode::Usb);
    driverPage_.setDiagnosticsActions(available, available);
    const bool showTouchpad = available && driverMode_ != DriverMode::Usb;
    const bool compatibility = driverPage_.state().value("touchpadCompatibility").toBool();
    driverPage_.setTouchpadOptions(showTouchpad, showTouchpad, compatibility);
    driverPage_.setInstallAction(available && !ready && driverMode_ != DriverMode::Usb, tr("安装 %1").arg(name));
    driverPage_.setStatusSummary(ready ? tr("%1 · 已就绪（示例）").arg(name) : tr("%1 · 未就绪（示例）").arg(name));
    QStringList lines{tr("配置驱动: %1").arg(name)};
    if (available && driverMode_ == DriverMode::Xiaoji) lines << QString() << tr("小叽驱动（默认）")
        << tr("键盘/鼠标: %1").arg(xiaojiInstalled_ ? tr("已就绪") : tr("未安装"))
        << tr("本机签名安装: 可用（示例）")
        << tr("输出范围: NKRO 键盘、媒体/浏览器键、鼠标五键、相对移动及滚轮");
    else if (available && driverMode_ == DriverMode::Legacy) lines << QString() << QStringLiteral("DD")
        << tr("服务/设备: %1").arg(ddInstalled_ ? tr("已就绪") : tr("未安装"));
    else if (available && driverMode_ == DriverMode::Usb) lines << QString() << QStringLiteral("USB")
        << tr("通信: %1").arg(demoData_ ? tr("已连接") : tr("未连接"));
    if (showTouchpad && ready)
        lines << (compatibility ? tr("笔记本键鼠兼容模式已开启（示例）")
                                : tr("触摸板灵敏度未设为最高。若键盘连发时鼠标点击失效，可开启笔记本键鼠兼容模式。"));
    if (hidInstalled_) lines << QString() << tr("旧 HID: 检测到安装残留，仅提供卸载入口");
    driverPage_.setDetailText(lines.join(QLatin1Char('\n')));
}
