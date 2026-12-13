#pragma once

#include <QStringList>
#include <QJsonObject>

#include "AppTypes.h"
#include "services/CodeIntegrityInspector.h"
#include "services/DdRuntimeService.h"

#include <QString>

struct DriverRuntimeDiagnosticState {
    bool keyProfileEnabled = false;
    bool macroEnabled = false;
    bool keyEngineRunning = false;
    bool macroEngineRunning = false;
    bool gameGateEnabled = false;
    bool gameGatePaused = false;
};

struct DriverDiagnosis {
    QJsonObject rule;
    QStringList lines;
    QStringList problems; // 自检只展示与当前故障相关的项目。
};

// 管理页、自检和报告共用一次状态映射，匹配过程不加载插件或执行设备操作。
[[nodiscard]] DriverDiagnosis EvaluateDriverDiagnosis(const QJsonObject& diagnosis,
    const DdRuntimeService::RuntimeStatus& status, bool ready, bool removed);

struct DriverDiagnosticInput {
    QStringList reportLines;
    QString providerId;
    QString providerName;
    QString pluginDetails;
    bool driverReady = false;
    bool uninstalledByUser = false;
    bool guardsInspected = false;
    DdRuntimeService::RuntimeStatus runtime;
    CodeIntegrityInspector::GuardStatus guards;
    DriverRuntimeDiagnosticState state;
};

struct DriverDiagnosticReport {
    DriverDiagnosticInput input;
    QString generatedAt;
    QString applicationVersion;
    QString operatingSystem;
    QString processArchitecture;
    QString nativeArchitecture;
};

[[nodiscard]] DriverDiagnosticReport BuildDriverDiagnosticReport(const DriverDiagnosticInput& input);
[[nodiscard]] QString FormatDriverDiagnosticReport(const DriverDiagnosticReport& report);
