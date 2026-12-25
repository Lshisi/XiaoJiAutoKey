#include "diagnostics/DriverDiagnosticReport.h"

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <Windows.h>

#include <QDateTime>
#include <QJsonArray>
#include <QRegularExpression>
#include <QSysInfo>

#include <algorithm>

namespace {
QString boolText(bool value) {
    return value ? QString::fromWCharArray(L"是") : QString::fromWCharArray(L"否");
}

// 只把本次扫描得到的布尔状态交给声明式规则，未知字段不能匹配为 false。
QJsonObject diagnosticFacts(const DdRuntimeService::RuntimeStatus& status, bool ready, bool removed) {
    return {{"ready", ready}, {"removed", removed},
        {"driverRoot", status.driverRootExists}, {"runtime", status.legacyRuntimeExists},
        {"runtime32", status.legacy32Exists}, {"runtime64", status.legacy64Exists},
        {"installer", status.embeddedInfVariant0Exists || status.embeddedInfVariant1Exists},
        {"keyboardService", status.infKeyboardServiceInstalled}, {"mouseService", status.infMouseServiceInstalled},
        {"keyboardSys", status.infKeyboardSysInstalled}, {"mouseSys", status.infMouseSysInstalled},
        {"servicesReady", status.infKeyboardServiceInstalled && status.infMouseServiceInstalled
            && status.infKeyboardSysInstalled && status.infMouseSysInstalled},
        {"keyboardBound", status.infKeyboardDeviceStarted && status.infKeyboardDeviceBound},
        {"mouseBound", status.infMouseDeviceStarted && status.infMouseDeviceBound},
        {"keyboardReady", status.xiaojiKeyboardReady}, {"mouseReady", status.xiaojiMouseReady},
        {"manager", status.xiaojiManagerExists}, {"setup", status.xiaojiInstallerExists},
        {"profile", status.xiaojiProfileReady}, {"configuration", status.xiaojiConfigurationPresent},
        {"boundPackage", status.xiaojiBoundPackagePresent},
        {"remnants", status.xiaojiKeyboardPresent || status.xiaojiMousePresent
            || status.xiaojiConfigurationPresent || status.xiaojiBoundPackagePresent}};
}

// 只匹配第一条全部条件成立的规则，优先级由插件决定。
QJsonObject matchRule(const QJsonObject& diagnosis, const QJsonObject& facts) {
    for (const auto item : diagnosis.value("rules").toArray()) {
        const auto rule = item.toObject();
        const auto when = rule.value("when").toObject();
        bool matches = true;
        for (auto it = when.begin(); it != when.end(); ++it)
            if (facts.value(it.key()) != it.value()) { matches = false; break; }
        if (matches) return rule;
    }
    return {};
}

QString nativeArchitecture() {
    SYSTEM_INFO info{};
    ::GetNativeSystemInfo(&info);
    switch (info.wProcessorArchitecture) {
    case PROCESSOR_ARCHITECTURE_AMD64: return QStringLiteral("x64");
    case PROCESSOR_ARCHITECTURE_ARM64: return QStringLiteral("ARM64");
    case PROCESSOR_ARCHITECTURE_INTEL: return QStringLiteral("x86");
    default: return QString::fromWCharArray(L"未知");
    }
}

QString redactPaths(QString text) {
    if (text.isEmpty()) return text;
    static const QRegularExpression pathPattern(
        QStringLiteral(R"((?:[A-Za-z]:\\|\\\\)[^;\r\n]+)"));
    text.replace(pathPattern, QString::fromWCharArray(L"［路径已省略］"));
    text = text.left(1200);
    return text;
}

}

// 只输出本插件选中的检查项，缺失的规则由调用者使用通用状态兜底。
DriverDiagnosis EvaluateDriverDiagnosis(const QJsonObject& diagnosis,
    const DdRuntimeService::RuntimeStatus& status, bool ready, bool removed) {
    DriverDiagnosis result;
    const auto facts = diagnosticFacts(status, ready, removed);
    result.rule = matchRule(diagnosis, facts);
    const auto fields = diagnosis.value("fields").toObject();
    for (auto it = fields.begin(); it != fields.end(); ++it) {
        if (facts.contains(it.key()))
            result.lines << it.value().toString() + QStringLiteral("：") + boolText(facts.value(it.key()).toBool());
    }
    // 弹窗展示哪些失败项由命中规则决定，路径和原始错误只用于本机自检。
    for (const auto item : result.rule.value("details").toArray()) {
        const auto key = item.toString();
        if (key == "runtimePath" && !status.legacyRuntimePath.empty())
            result.problems << QString::fromStdWString(status.legacyRuntimePath);
        else if (key == "profileError" && !status.xiaojiError.empty())
            result.problems << QString::fromStdWString(status.xiaojiError);
        else if (fields.contains(key) && facts.contains(key) && !facts.value(key).toBool())
            result.problems << fields.value(key).toString() + QStringLiteral("：") + boolText(false);
    }
    return result;
}

DriverDiagnosticReport BuildDriverDiagnosticReport(const DriverDiagnosticInput& input) {
    DriverDiagnosticReport report;
    report.input = input;
    report.generatedAt = QDateTime::currentDateTime().toString(QStringLiteral("yyyy-MM-dd HH:mm:ss"));
    report.applicationVersion = QString::fromLatin1(APP_VERSION);
    report.operatingSystem = QSysInfo::prettyProductName();
    report.processArchitecture =
#if defined(_WIN64)
        QStringLiteral("x64");
#else
        QStringLiteral("x86");
#endif
    report.nativeArchitecture = nativeArchitecture();
    return report;
}

// 专属检查行由插件选择，统一脱敏后再与宿主采集的系统和历史信息合并。
QString FormatDriverDiagnosticReport(const DriverDiagnosticReport& report) {
    const auto& input = report.input;
    const auto& runtime = input.runtime;
    QStringList lines;
    lines << QString::fromWCharArray(L"［小叽按键诊断信息］")
        << QString::fromWCharArray(L"生成时间: ") + report.generatedAt
        << QString()
        << QString::fromWCharArray(L"［基础环境］")
        << QStringLiteral("软件版本: V") + report.applicationVersion
        << QString::fromWCharArray(L"操作系统: ") + report.operatingSystem
        << QString::fromWCharArray(L"系统架构: ") + report.nativeArchitecture
        << QString::fromWCharArray(L"进程架构: ") + report.processArchitecture
        << QString()
        << QString::fromWCharArray(L"［驱动状态］")
        << QString::fromWCharArray(L"当前模式: ") + (input.providerName.isEmpty() ? (input.providerId.isEmpty() ? QObject::tr("未选择") : input.providerId) : input.providerName)
        << QString::fromWCharArray(L"驱动就绪: ") + boolText(input.driverReady)
        << QString::fromWCharArray(L"主动卸载后停用自动安装: ") + boolText(input.uninstalledByUser);
    if (!input.providerId.isEmpty()) lines << QObject::tr("插件提供方: ") + input.providerId;

    QStringList runtimeLines;
    const bool retiredHidPresent = runtime.hidDevicesPresent || runtime.hidServiceInstalled
        || runtime.hidServicePendingDelete || runtime.hidSysInstalled || runtime.hidDriverStorePresent;
    if (retiredHidPresent) {
        runtimeLines << QObject::tr("旧 HID: 检测到安装残留，仅提供卸载入口");
        runtimeLines << QObject::tr("旧 HID 服务存在: ") + boolText(runtime.hidServiceInstalled)
            << QObject::tr("旧 HID 服务待删除: ") + boolText(runtime.hidServicePendingDelete)
            << QObject::tr("旧 HID 设备存在: ") + boolText(runtime.hidDevicesPresent)
            << QObject::tr("旧 HID SYS 存在: ") + boolText(runtime.hidSysInstalled)
            << QObject::tr("旧 HID 驱动包存在: ") + boolText(runtime.hidDriverStorePresent);
    }
    lines << QObject::tr("［系统运行库与设备］");
    for (const auto& line : input.reportLines) lines << redactPaths(line);
    lines << runtimeLines;
    if (!input.pluginDetails.isEmpty()) lines << redactPaths(input.pluginDetails);
    lines << QString() << QString::fromWCharArray(L"［最近错误］");
    if (runtime.lastError.empty()) {
        lines << QString::fromWCharArray(L"无");
    } else {
        lines << redactPaths(QString::fromStdWString(runtime.lastError));
    }

    lines << QString() << QString::fromWCharArray(L"［安全环境］");
    if (!input.guardsInspected) {
        lines << QString::fromWCharArray(L"未检测（当前场景无需读取安全事件日志）");
    } else {
        const auto& guards = input.guards;
        lines << QString::fromWCharArray(L"内存完整性运行中: ") + boolText(guards.memoryIntegrityRunning)
            << QString::fromWCharArray(L"内存完整性已配置: ") + boolText(guards.memoryIntegrityConfigured)
            << QString::fromWCharArray(L"易受攻击驱动阻止列表: ") + boolText(guards.vulnerableBlocklistEnabled);
        QString smartApp;
        if (guards.smartAppControlState == 1) smartApp = QString::fromWCharArray(L"开启");
        else if (guards.smartAppControlState == 2) smartApp = QString::fromWCharArray(L"评估模式");
        else smartApp = QString::fromWCharArray(L"关闭");
        lines << QString::fromWCharArray(L"智能应用控制: ") + smartApp;
        if (guards.recentBlocks.empty()) {
            lines << (guards.recentBlocksIncomplete
                ? QString::fromWCharArray(L"近 7 天相关拦截记录: 暂未读到（日志未完整扫描）")
                : QString::fromWCharArray(L"近 7 天相关拦截记录: 无"));
        } else {
            lines << QString::fromWCharArray(L"近 7 天相关拦截记录:");
            for (const auto& block : guards.recentBlocks) {
                lines << QStringLiteral("- %1 · %2 · EventID %3")
                    .arg(QString::fromStdWString(block.timeText),
                        QString::fromStdWString(block.fileName))
                    .arg(block.eventId);
            }
        }
        if (guards.recentBlocksIncomplete) {
            lines << QString::fromWCharArray(L"事件日志读取受限或已达扫描上限，仅展示已读取的记录；可在 Windows 事件查看器中核对。");
        }
    }

    const auto& state = input.state;
    lines << QString() << QString::fromWCharArray(L"［运行配置］")
        << QString::fromWCharArray(L"按键配置启用: ") + boolText(state.keyProfileEnabled)
        << QString::fromWCharArray(L"循环配置启用: ") + boolText(state.macroEnabled)
        << QString::fromWCharArray(L"按键引擎运行中: ") + boolText(state.keyEngineRunning)
        << QString::fromWCharArray(L"循环引擎运行中: ") + boolText(state.macroEngineRunning)
        << QString::fromWCharArray(L"仅游戏前台生效: ") + boolText(state.gameGateEnabled);
    if (state.gameGateEnabled) {
        lines << QString::fromWCharArray(L"当前因前台限制暂停: ") + boolText(state.gameGatePaused);
    }
    lines << QString()
        << QString::fromWCharArray(L"说明: 本报告不包含个人路径、剪贴板内容和完整配置；仅由用户主动点击复制。");
    return lines.join(QLatin1Char('\n'));
}
