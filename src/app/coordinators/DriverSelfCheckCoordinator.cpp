#include "coordinators/DriverSelfCheckCoordinator.h"

#include "dialogs/AppMessageDialog.h"
#include "services/TouchpadCompatibility.h"

#include <QJsonArray>
#include <QThread>
#include <QTimer>

#include <Windows.h>
#include <shellapi.h>

#include <exception>
#include <memory>
#include <utility>

namespace {

using Action = DriverSelfCheckDialog::Action;
using Conclusion = DriverSelfCheckDialog::Conclusion;

QVector<QPair<Action, QString>> closeActions() {
    return {{Action::OpenDiagnostics, QString::fromWCharArray(L"\u8bca\u65ad\u4fe1\u606f")},
        {Action::None, QString::fromWCharArray(L"\u5173\u95ed")}};
}

QString guardItemsHtml(const CodeIntegrityInspector::GuardStatus& guards) {
    QStringList items;
    if (guards.memoryIntegrityRunning) {
        items << QString::fromWCharArray(L"\u5185\u5b58\u5b8c\u6574\u6027\uff08\u5185\u6838\u9694\u79bb\uff09\uff1a\u8fd0\u884c\u4e2d");
    } else if (guards.memoryIntegrityConfigured) {
        items << QString::fromWCharArray(L"\u5185\u5b58\u5b8c\u6574\u6027\uff08\u5185\u6838\u9694\u79bb\uff09\uff1a\u5df2\u5f00\u542f\uff08\u7b49\u5f85\u91cd\u542f\u751f\u6548\uff09");
    }
    if (guards.vulnerableBlocklistEnabled) {
        items << QString::fromWCharArray(L"\u6613\u53d7\u653b\u51fb\u7684\u9a71\u52a8\u7a0b\u5e8f\u963b\u6b62\u5217\u8868\uff1a\u5f00\u542f");
    }
    if (guards.smartAppControlState == 1) {
        items << QString::fromWCharArray(L"\u667a\u80fd\u5e94\u7528\u63a7\u5236\uff1a\u5f00\u542f");
    } else if (guards.smartAppControlState == 2) {
        items << QString::fromWCharArray(L"\u667a\u80fd\u5e94\u7528\u63a7\u5236\uff1a\u8bc4\u4f30\u6a21\u5f0f");
    }
    if (items.isEmpty()) return {};
    return QStringLiteral("<ul><li>") + items.join(QStringLiteral("</li><li>"))
        + QStringLiteral("</li></ul>");
}

}  // namespace

DriverSelfCheckCoordinator::DriverSelfCheckCoordinator(QObject* parent) : QObject(parent) {}

void DriverSelfCheckCoordinator::bind(Context context) {
    context_ = std::move(context);
}

void DriverSelfCheckCoordinator::updateDialogOpenState() {
    const bool open = dialog_ || diagnosticDialog_ || diagnosticOpenPending_;
    if (context_.setDialogOpen) context_.setDialogOpen(open);
    if (!open) emit dialogsClosed();
}

void DriverSelfCheckCoordinator::open() {
    if (!context_.parentWidget || !context_.config) return;
    if (dialog_) {
        dialog_->showNormal();
        dialog_->raise();
        dialog_->activateWindow();
        return;
    }
    if (context_.setDialogOpen) context_.setDialogOpen(true);

    auto* dialog = new DriverSelfCheckDialog(context_.parentWidget);
    dialog_ = dialog;
    connect(dialog, &QmlDialog::finished, this, [this, dialog]() {
        if (dialog_ == dialog) dialog_.clear();
        updateDialogOpenState();
        dialog->deleteLater();
    });
    connect(dialog, &DriverSelfCheckDialog::actionRequested, this, [this, dialog](int action) {
        if (dialog_ == dialog) handleAction(dialog, static_cast<Action>(action));
    }, Qt::QueuedConnection);

    runDiagnosis(dialog);
    dialog->open();
}

void DriverSelfCheckCoordinator::openDiagnostic() {
    if (!context_.parentWidget || !context_.config) return;
    if (diagnosticDialog_) {
        diagnosticDialog_->showNormal();
        diagnosticDialog_->raise();
        diagnosticDialog_->activateWindow();
        return;
    }
    if (context_.setDialogOpen) context_.setDialogOpen(true);

    auto* dialog = new DriverDiagnosticDialog(context_.parentWidget);
    diagnosticDialog_ = dialog;
    connect(dialog, &QmlDialog::finished, this, [this, dialog]() {
        if (diagnosticDialog_ == dialog) diagnosticDialog_.clear();
        updateDialogOpenState();
        dialog->deleteLater();
    });

    runDiagnosticReport(dialog);
    dialog->open();
}

// 留下本次自检使用的驱动和兼容偏好，后台检查不读取正在编辑的配置。
std::shared_ptr<DriverSelfCheckCoordinator::Snapshot> DriverSelfCheckCoordinator::collectSnapshot() const {
    // 主线程复制当前插件声明与实时状态，工作线程不再访问插件和窗口。
    auto snapshot = std::make_shared<Snapshot>();
    snapshot->providerId = QString::fromStdString(context_.config->activeDriverId);
    snapshot->touchpadCompatibility = context_.config->touchpadCompatibility;
    snapshot->providerName = context_.driverName ? context_.driverName() : QString();
    snapshot->pluginDetails = context_.driverDetails ? context_.driverDetails() : QString();
    if (context_.diagnosis) snapshot->diagnosis = context_.diagnosis();
    snapshot->uninstalledByUser = context_.uninstalledByUser && context_.uninstalledByUser();
    snapshot->driverReady = context_.driverReady ? context_.driverReady() : false;
    snapshot->status.lastError = context_.driverLastError ? context_.driverLastError() : std::wstring{};
    if (context_.runtimeService) snapshot->runtimeService = context_.runtimeService();
    snapshot->runtimeState = context_.inspectRuntimeState ? context_.inspectRuntimeState()
                                                          : DriverRuntimeDiagnosticState{};
    return snapshot;
}

// 后台只读系统状态并匹配清单，报告保留安全信息。触摸板建议不参与驱动就绪判断。
void DriverSelfCheckCoordinator::inspectSnapshot(std::shared_ptr<Snapshot> snapshot, bool fullReport,
    std::function<void(const Snapshot&)> completed) {
    auto* thread = QThread::create([snapshot, fullReport]() {
        try {
            if (snapshot->runtimeService)
                snapshot->status = snapshot->runtimeService->Inspect(snapshot->driverReady, snapshot->status.lastError);
            // 仅将插件明确选择的状态写进报告。系统安全日志仍由宿主按需读取。
            const auto result = EvaluateDriverDiagnosis(snapshot->diagnosis, snapshot->status,
                snapshot->driverReady, snapshot->uninstalledByUser);
            snapshot->conclusion = result.rule;
            snapshot->reportLines = result.lines;
            if (TouchpadCompatibility::supportsDriver(snapshot->providerId.toStdString())) {
                using State = TouchpadCompatibility::State;
                const auto state = TouchpadCompatibility::inspect();
                if (state == State::Adjustable && snapshot->touchpadCompatibility)
                    snapshot->touchpadHint = tr("笔记本键鼠兼容模式已开启，当前灵敏度未设为最高。若连发时点击仍失效，请在触摸板设置中手动调至最高。");
                else if (state == State::Adjustable)
                    snapshot->touchpadHint = tr("触摸板灵敏度未设为最高。若键盘连发时鼠标点击失效，可在驱动管理中开启“笔记本键鼠兼容模式”。");
                else if (state == State::Unavailable)
                    snapshot->touchpadHint = tr("无法自动读取触摸板设置。若键盘连发时鼠标点击失效，可从驱动管理打开触摸板设置，将灵敏度调至最高。");
                else if (state == State::Maximum)
                    snapshot->touchpadHint = tr("触摸板当前为最高灵敏度。");
                if (!snapshot->touchpadHint.isEmpty()) snapshot->reportLines << snapshot->touchpadHint;
            }
            snapshot->problems = result.problems;
            for (const auto file : snapshot->conclusion.value("securityFiles").toArray())
                snapshot->securityFiles << file.toString();
            if (fullReport || !snapshot->securityFiles.isEmpty()) {
                snapshot->guards = CodeIntegrityInspector::Inspect(true);
                snapshot->guardsInspected = true;
            }
        } catch (const std::exception&) {
            snapshot->error = tr("无法完成系统状态读取，请稍后重新检查。");
        }
    });
    // The worker owns only copied data and can finish safely after the window closes.
    connect(thread, &QThread::finished, thread, &QObject::deleteLater);
    connect(thread, &QThread::finished, this, [snapshot, completed = std::move(completed)]() {
        completed(*snapshot);
    }, Qt::QueuedConnection);
    thread->start();
}

void DriverSelfCheckCoordinator::runDiagnosis(DriverSelfCheckDialog* dialog) {
    dialog->beginCheck();
    const QPointer<DriverSelfCheckDialog> dialogPtr(dialog);
    inspectSnapshot(collectSnapshot(), false, [this, dialogPtr](const Snapshot& snapshot) {
        if (!dialogPtr || dialog_ != dialogPtr) return;
        if (!snapshot.error.isEmpty()) {
            Conclusion conclusion;
            conclusion.severity = DriverSelfCheckDialog::Severity::Warning;
            conclusion.heading = tr("驱动自检未完成");
            conclusion.bodyHtml = snapshot.error.toHtmlEscaped();
            conclusion.actions = closeActions();
            dialogPtr->setConclusion(conclusion);
            return;
        }
        dialogPtr->setConclusion(buildConclusion(snapshot));
    });
}

// 报告沿用发起时的插件快照，窗口关闭后忽略迟到的结果。
void DriverSelfCheckCoordinator::runDiagnosticReport(DriverDiagnosticDialog* dialog) {
    dialog->beginReport();
    const QPointer<DriverDiagnosticDialog> dialogPtr(dialog);
    inspectSnapshot(collectSnapshot(), true, [this, dialogPtr](const Snapshot& snapshot) {
        if (!dialogPtr || diagnosticDialog_ != dialogPtr) return;
        if (!snapshot.error.isEmpty()) {
            dialogPtr->setReport(snapshot.error);
            return;
        }
        DriverDiagnosticInput input;
        input.reportLines = snapshot.reportLines;
        if (!snapshot.conclusion.isEmpty()) {
            input.reportLines << snapshot.conclusion.value("title").toString()
                << snapshot.conclusion.value("message").toString();
        }
        input.providerId = snapshot.providerId;
        input.providerName = snapshot.providerName;
        input.pluginDetails = snapshot.pluginDetails;
        input.driverReady = snapshot.driverReady;
        input.uninstalledByUser = snapshot.uninstalledByUser;
        input.guardsInspected = snapshot.guardsInspected;
        input.runtime = snapshot.status;
        input.guards = snapshot.guards;
        input.state = snapshot.runtimeState;
        dialogPtr->setReport(FormatDriverDiagnosticReport(BuildDriverDiagnosticReport(input)));
    });
}

// 插件只提供文本和状态匹配，所有富文本转义、系统入口和故障兜底均由宿主掌握。
// 补充键鼠同时使用时的排查建议，保留驱动本身的结论和安全提示。
Conclusion DriverSelfCheckCoordinator::buildConclusion(const Snapshot& snapshot) const {
    using Severity = DriverSelfCheckDialog::Severity;
    Conclusion conclusion;
    conclusion.actions = closeActions();
    const auto& rule = snapshot.conclusion;
    const auto& status = snapshot.status;
    QStringList body;
    if (rule.isEmpty()) {
        conclusion.severity = snapshot.driverReady ? Severity::Ok : Severity::Warning;
        conclusion.heading = snapshot.driverReady ? tr("插件驱动已就绪") : tr("插件驱动尚未就绪");
        body << tr("当前提供方：%1").arg((snapshot.providerName.isEmpty() ? snapshot.providerId : snapshot.providerName).toHtmlEscaped())
            << (snapshot.driverReady ? tr("插件已连接，可以使用框架的输入引擎。")
                : tr("请在插件中心查看启用和更新状态，并按插件说明连接设备或安装系统驱动。"));
        if (!snapshot.pluginDetails.isEmpty()) body << snapshot.pluginDetails.toHtmlEscaped();
    } else {
        const auto level = rule.value("severity").toString();
        conclusion.severity = level == "danger" ? Severity::Danger : level == "ok" ? Severity::Ok : Severity::Warning;
        conclusion.heading = rule.value("title").toString();
        body << rule.value("message").toString().toHtmlEscaped().replace('\n', "<br>");
        if (conclusion.severity != Severity::Ok && !snapshot.problems.isEmpty())
            body << snapshot.problems.join("\n").toHtmlEscaped().replace('\n', "<br>");
    }
    if (!snapshot.driverReady && !status.lastError.empty())
        body << QString::fromStdWString(status.lastError).toHtmlEscaped();
    if (snapshot.driverReady && !snapshot.touchpadHint.isEmpty())
        body << snapshot.touchpadHint.toHtmlEscaped();
    QStringList records;
    for (const auto& block : snapshot.guards.recentBlocks) {
        const auto fileName = QString::fromStdWString(block.fileName);
        if (!snapshot.securityFiles.contains(fileName, Qt::CaseInsensitive)) continue;
        records << QStringLiteral("- %1 · %2 (%3)").arg(QString::fromStdWString(block.timeText).toHtmlEscaped(),
            fileName.toHtmlEscaped()).arg(block.eventId);
    }
    if (!records.isEmpty()) {
        body << tr("近 7 天相关的 Windows 拦截记录：<br>%1").arg(records.join("<br>"))
            << tr("这些是历史记录，不能据此确认本次故障由安全策略引起。请在 Windows 安全中心核对驱动与时间。");
        const auto items = guardItemsHtml(snapshot.guards);
        if (!items.isEmpty()) body << tr("当前系统安全配置（仅供核对）：") + items;
        conclusion.actions.prepend({Action::OpenSecurityCenter, tr("打开 Windows 安全中心")});
    }
    conclusion.bodyHtml = body.join("<br><br>");
    return conclusion;
}

void DriverSelfCheckCoordinator::handleAction(DriverSelfCheckDialog* dialog, Action action) {
    if (action == Action::OpenDiagnostics) {
        diagnosticOpenPending_ = true;
        dialog->close();
        // Finish closing the self-check before presenting the next window.
        QTimer::singleShot(0, this, [this]() {
            diagnosticOpenPending_ = false;
            openDiagnostic();
        });
        return;
    }
    if (action == Action::None) {
        dialog->close();
        return;
    }
    if (!openSecurityCenter()) {
        AppMessageDialog::warning(dialog,
            QString::fromWCharArray(L"\u65e0\u6cd5\u6253\u5f00\u8bbe\u7f6e"),
            QString::fromWCharArray(
                L"\u8bf7\u624b\u52a8\u6253\u5f00\uff1a\u5f00\u59cb\u83dc\u5355\u641c\u7d22\u300cWindows \u5b89\u5168\u4e2d\u5fc3\u300d"
                L"\u2192 \u8bbe\u5907\u5b89\u5168\u6027 \u2192 \u5185\u6838\u9694\u79bb\u8be6\u7ec6\u4fe1\u606f\u3002"));
    }
}

bool DriverSelfCheckCoordinator::openSecurityCenter() {
    // 新系统支持直达内核隔离页；旧系统逐级回退到安全中心首页 / 系统设置。
    for (const wchar_t* uri : {L"windowsdefender://coreisolation", L"windowsdefender://",
             L"ms-settings:windowsdefender"}) {
        const HINSTANCE result =
            ShellExecuteW(nullptr, L"open", uri, nullptr, nullptr, SW_SHOWNORMAL);
        if (reinterpret_cast<INT_PTR>(result) > 32) {
            return true;
        }
    }
    return false;
}
