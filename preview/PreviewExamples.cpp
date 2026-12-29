#include "PreviewController.h"

#include "FactionTheme.h"
#include "ui/styles/DesignTokens.h"
#include "ui/models/SoundSettingsData.h"
#include "ui/models/GameProcessData.h"
#include <QTimer>
#include <QWindow>

// 共用正式的单项设置界面，只显示清单中的文件名，不播放音频。
void PreviewController::showSoundSettings(bool macro) {
    auto state = SoundSettingsData::build(soundSettings_, macro ? SoundGroup::Macro : SoundGroup::Repeat, previewSounds_);
    state.insert("repeatGroupEnabled", keys_.model()->state().value("beepEnabled"));
    state.insert("macroGroupEnabled", macros_.model()->state().value("beepEnabled"));
    state.insert("defaultSoundsAvailable", demoData_);
    auto events = state.value("events").toList();
    for (auto& event : events) {
        auto entry = event.toMap();
        entry.insert("available", demoData_ || !entry.value("customPath").toString().isEmpty());
        event = entry;
    }
    state.insert("events", events);
    state.insert("actions", QVariantList{
        QVariantMap{{"id", "accept"}, {"text", tr("保存")}, {"primary", true}, {"enabled", true}},
        QVariantMap{{"id", "cancel"}, {"text", tr("取消")}, {"primary", false}, {"enabled", true}}});
    dialog_.present("DialogSound.qml", macro ? tr("循环连发提示音设置") : tr("按键连发提示音设置"), state,
        [this](const QVariantMap& values) { soundSettings_ = SoundSettingsData::settings(values, soundSettings_); }, 580);
}

void PreviewController::showDriverReport() {
    dialog_.present("DialogReport.qml", tr("驱动自检"),
        {{"heading", tr("驱动自检结果（示例）")}, {"body", driverPage_.state().value("details")},
            {"bodyRich", false}, {"status", tr("此窗口仅展示自检结果，不访问系统驱动。")},
            {"severity", demoData_ ? 1 : 2}, {"progressVisible", false},
            {"progressIndeterminate", false}, {"progressValue", 0.0}, {"progressText", QString()},
            {"actions", QVariantList{
                QVariantMap{{"id", "accept"}, {"text", tr("诊断信息")}, {"primary", true},
                    {"danger", false}, {"enabled", true}},
                QVariantMap{{"id", "cancel"}, {"text", tr("关闭")}, {"primary", false},
                    {"danger", false}, {"enabled", true}}}}},
        [this](const QVariantMap&) {
            QTimer::singleShot(0, this, &PreviewController::showDiagnosticReport);
        }, 480);
}

void PreviewController::showDiagnosticReport() {
    const QString mode = QStringList{tr("小叽"), "DD", "USB"}[static_cast<int>(driverMode_)];
    const bool ready = driverMode_ == DriverMode::Xiaoji ? xiaojiInstalled_
        : driverMode_ == DriverMode::Legacy ? ddInstalled_ : demoData_;
    const QString report = tr("［小叽按键诊断信息（界面预览示例）］\n"
        "生成时间: 示例时间\n\n"
        "［基础环境］\n"
        "软件版本: V%1\n"
        "操作系统: Windows（示例）\n"
        "系统架构: x64\n"
        "进程架构: x64\n\n"
        "［驱动状态］\n"
        "当前模式: %2\n"
        "驱动就绪: %3\n"
        "主动卸载后停用自动安装: 否\n\n"
        "［运行库与设备］\n"
        "%8\n\n"
        "［最近错误］\n无\n\n"
        "［安全环境］\n"
        "内存完整性运行中: 示例状态\n"
        "易受攻击驱动阻止列表: 示例状态\n"
        "近 7 天相关拦截记录: 无\n\n"
        "［运行配置］\n"
        "按键配置启用: %4\n"
        "循环配置启用: %5\n"
        "按键引擎运行中: %6\n"
        "循环引擎运行中: %7\n"
        "仅游戏前台生效: 否\n\n"
        "说明: 正式程序不包含个人路径、剪贴板内容和完整配置；此处仅展示界面预览。")
        .arg(version(), mode, ready ? tr("是") : tr("否"),
            keys_.model()->state().value("profileEnabled").toBool() ? tr("是") : tr("否"),
            macros_.model()->state().value("profileEnabled").toBool() ? tr("是") : tr("否"),
            keys_.model()->state().value("running").toBool() ? tr("是") : tr("否"),
            macros_.model()->state().value("running").toBool() ? tr("是") : tr("否"),
            driverPage_.state().value("details").toString());

    const int request = ++diagnosticPreviewRequest_;
    dialog_.present("DialogShare.qml", tr("诊断信息"),
        {{"exporting", true}, {"format", 0}, {"formatVisible", false}, {"diagnostic", true}, {"resizable", true},
            {"code", tr("正在后台读取诊断信息…")}, {"namePreview", QString()},
            {"status", tr("界面预览示例，不访问系统驱动。")},
            {"actions", QVariantList{QVariantMap{{"id", "cancel"}, {"text", tr("关闭")},
                {"primary", false}, {"danger", false}, {"enabled", true}}}}}, {}, 500);
    QTimer::singleShot(300, this, [this, request, report]() {
        if (request != diagnosticPreviewRequest_ || !dialog_.visible()
            || !dialog_.dialogState().value("diagnostic").toBool()) return;
        dialog_.edit("code", report);
        dialog_.edit("actions", QVariantList{
            QVariantMap{{"id", "copy"}, {"text", tr("复制")}, {"primary", true},
                {"danger", false}, {"enabled", true}},
            QVariantMap{{"id", "cancel"}, {"text", tr("关闭")}, {"primary", false},
                {"danger", false}, {"enabled", true}}});
    });
}

void PreviewController::showProcesses() {
    const QVariantList windows = demoData_ ? QVariantList{
        QVariantMap{{"title", tr("剑网3 · 角色一 @ 区服（示例）")}, {"processName", "jx3clientx64.exe"}, {"icon", "qrc:/assets/icon-active.png"}},
        QVariantMap{{"title", tr("剑网3 · 角色二 @ 区服（示例）")}, {"processName", "jx3clientx64.exe"}, {"icon", "qrc:/assets/icon-active.png"}},
        QVariantMap{{"title", tr("MuMu 模拟器（示例）")}, {"processName", "mumuplayer.exe"}, {"icon", QString()}},
        QVariantMap{{"title", tr("另一个游戏窗口（示例）")}, {"processName", "game.exe"}, {"icon", "qrc:/assets/icon.png"}},
        QVariantMap{{"title", tr("很长的游戏窗口标题，用于查看名称省略与悬停详情（示例）")}, {"processName", "another-game.exe"}, {"icon", QString()}}}
        : QVariantList{};
    dialog_.present("DialogProcesses.qml", tr("管理进程"),
        {{"processData", GameProcessData::create(processes_, windows)},
            {"actions", QVariantList{
                QVariantMap{{"id", "accept"}, {"text", tr("保存")}, {"primary", true}, {"enabled", true}},
                QVariantMap{{"id", "cancel"}, {"text", tr("取消")}, {"primary", false}, {"enabled", true}}}}},
        [this](const QVariantMap& values) {
            processes_ = values.value("processData").toMap().value("processes").toStringList();
            settingsPage_.setGameGateProcessCount(static_cast<int>(processes_.size()));
        }, 480);
}

void PreviewController::showUpdateProgress() {
    dialog_.present("DialogReport.qml", tr("下载更新"),
        {{"heading", tr("正在下载更新（示例）")}, {"body", tr("更新包下载和安装过程的界面预览。")},
            {"bodyRich", false}, {"status", tr("演示进度，不发起网络请求或安装更新。")},
            {"severity", 0}, {"progressVisible", true}, {"progressIndeterminate", false},
            {"progressValue", 0.65}, {"progressText", tr("65% · 示例更新包")}});
}

void PreviewController::showExample(int example) {
    switch (example) {
    case 1:
        dialog_.present("DialogClose.qml", tr("关闭确认"), {{"remember", false}}, {}, 360);
        dialog_.edit("actions", QVariantList{
            QVariantMap{{"id", "exit"}, {"text", tr("退出程序")}, {"primary", true}, {"danger", false}, {"enabled", true}},
            QVariantMap{{"id", "tray"}, {"text", tr("最小化到托盘")}, {"primary", false}, {"danger", false}, {"enabled", true}}});
        break;
    case 2:
        dialog_.present("DialogShare.qml", tr("导入配置"), {{"exporting", false}, {"format", 1},
            {"namePreview", tr("方案：打本配置\n1：主输出\n侧键1：接管")},
            {"code", QString()}, {"status", tr("此处展示导入窗口，内容不会保存到用户配置。")}});
        break;
    case 3: showUpdateProgress(); break;
    case 4: shareBanner_.showForText(QStringLiteral("preview")); break;
    case 5: dialog_.resetEditorGuides(); onboarding_.show(); break;
    case 6: pickerVisible_ = true; emit pickerChanged(); break;
    case 7:
        selectFaction(QStringLiteral("cangjian"));
        settingsPage_.setCrispyThemeState(true, false);
        navigate(QStringLiteral("settings"));
        settingsPage_.showCrispyThemeReceipt();
        break;
    case 8:
        settingsPage_.setCrispyThemeState(true, false);
        settingsPage_.selectCrispyTheme();
        navigate(QStringLiteral("settings"));
        break;
    case 9:
        if (overlayContext_.active()) {
            auto settings = overlayContext_.settings();
            if (!settings.value(QStringLiteral("visible")).toBool()
                && !settings.value(QStringLiteral("showRepeat")).toBool()
                && !settings.value(QStringLiteral("showMacro")).toBool()) {
                settings.insert(QStringLiteral("visible"), true);
                overlayContext_.setSettings(settings);
            }
            overlayContext_.showWindow(QStringLiteral("studio"));
        }
        break;
    default: break;
    }
}

void PreviewController::setPickerPoint(qreal x, qreal y) { pickerPoint_ = QPointF(x, y); emit pickerChanged(); }
void PreviewController::endPicking() { pickerVisible_ = false; emit pickerChanged(); }

QVariantMap PreviewController::hintState() const {
    return {{"x", pickerPoint_.x()}, {"y", pickerPoint_.y()},
        {"right", window_ ? window_->width() : 780}, {"bottom", window_ ? window_->height() : 600},
        {"screenWidth", window_ ? window_->width() : 780},
        {"text", tr("坐标拾取界面预览\n点击或按 Esc 返回")}, {"surface", Fluent::Colors::workspacePanel()},
        {"textColor", Fluent::Colors::workspaceText()}, {"border", Fluent::Colors::workspaceLine()},
        {"fontFamily", QStringLiteral("Microsoft YaHei UI")}};
}
