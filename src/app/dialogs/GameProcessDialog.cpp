#include "dialogs/GameProcessDialog.h"

#include "ForegroundWatcher.h"
#include "ui/models/GameProcessData.h"

#include <Windows.h>
#include <dwmapi.h>
#include <QShowEvent>
#include <QSet>
#include <algorithm>

namespace {

struct WindowCollection {
    QVariantList windows;
    QSet<QString> seen;
    quint64 revision;
};

BOOL CALLBACK CollectWindow(HWND window, LPARAM parameter) {
    if (!::IsWindowVisible(window)
        || (::GetWindowLongPtrW(window, GWL_EXSTYLE) & WS_EX_TOOLWINDOW) != 0) return TRUE;
    DWORD processId = 0;
    ::GetWindowThreadProcessId(window, &processId);
    // 必须在调用 GetWindowTextLengthW/GetWindowTextW 之前过滤本进程窗口，
    // 否则 Windows 会对本进程工作线程持有的窗口发起同步 SendMessage(WM_GETTEXTLENGTH) 引发跨线程互锁。
    if (processId == 0 || processId == ::GetCurrentProcessId()) return TRUE;
    DWORD cloaked = 0;
    if (SUCCEEDED(::DwmGetWindowAttribute(window, DWMWA_CLOAKED, &cloaked, sizeof(cloaked)))
        && cloaked != 0) return TRUE;
    if (::GetWindowTextLengthW(window) <= 0) return TRUE;

    wchar_t titleBuffer[1024]{};
    const int length = ::GetWindowTextW(window, titleBuffer, 1024);
    const QString title = QString::fromWCharArray(titleBuffer, length).trimmed();
    const QString name = QString::fromStdWString(QueryForegroundProcessName(window));
    if (title.isEmpty() || name.isEmpty()) return TRUE;
    wchar_t className[256]{};
    ::GetClassNameW(window, className, 256);
    if (::lstrcmpW(className, L"Progman") == 0 || ::lstrcmpW(className, L"WorkerW") == 0
        || ::lstrcmpW(className, L"Shell_TrayWnd") == 0) return TRUE;

    auto& collection = *reinterpret_cast<WindowCollection*>(parameter);
    const QString key = name + QChar(u'\n') + title;
    if (collection.seen.contains(key)) return TRUE;
    collection.seen.insert(key);
    collection.windows.append(QVariantMap{{"title", title}, {"processName", name},
        {"icon", QStringLiteral("image://app-icons/windows/%1/%2/%3")
            .arg(static_cast<qulonglong>(reinterpret_cast<quintptr>(window)))
            .arg(processId).arg(collection.revision)}});
    return TRUE;
}

QVariantList RunningWindows(quint64 revision) {
    WindowCollection collection{{}, {}, revision};
    ::EnumWindows(&CollectWindow, reinterpret_cast<LPARAM>(&collection));
    std::stable_sort(collection.windows.begin(), collection.windows.end(), [](const QVariant& left, const QVariant& right) {
        const auto first = left.toMap();
        const auto second = right.toMap();
        const bool firstGame = first.value("processName").toString().startsWith(QStringLiteral("jx3client"));
        const bool secondGame = second.value("processName").toString().startsWith(QStringLiteral("jx3client"));
        if (firstGame != secondGame) return firstGame;
        return QString::localeAwareCompare(first.value("title").toString(), second.value("title").toString()) < 0;
    });
    return collection.windows;
}

}  // namespace

GameProcessDialog::GameProcessDialog(const QStringList& initialProcesses, QObject* parent) : QmlDialog(parent) {
    setWindowTitle(tr("管理进程"));
    present("DialogProcesses.qml", {{"processData", GameProcessData::create(initialProcesses)},
        {"actions", QVariantList{button("accept", tr("保存")), button("cancel", tr("取消"), false)}}}, QSize(480, 440), true);
}

QStringList GameProcessDialog::processes() const {
    return value("processData").toMap().value("processes").toStringList();
}

// 刷新候选窗口和图标，保留对话框中的进程选择。
void GameProcessDialog::refreshWindows() {
    auto processData = value("processData").toMap();
    GameProcessData::refresh(processData, RunningWindows(++iconRevision_));
    setValue("processData", processData);
}

void GameProcessDialog::showEvent(QShowEvent* event) {
    refreshWindows();
    QmlDialog::showEvent(event);
}

// 输入时只更新进程名和提示，等待用户明确添加。
void GameProcessDialog::editField(const QString& field, const QVariant& argument) {
    if (field == "processName") {
        auto processData = value("processData").toMap();
        processData.insert("processName", argument.toString());
        processData.insert("status", QString());
        setValue("processData", processData);
    }
}

// 在对话框内处理刷新和列表增删，确认前不写入宿主配置。
void GameProcessDialog::handleAction(const QString& action, const QVariant& argument) {
    if (action == "refreshWindows") {
        refreshWindows();
    } else if (action == "add" || action == "selectProcess" || action == "remove") {
        auto processData = value("processData").toMap();
        if (action == "remove") GameProcessData::remove(processData, argument.toInt());
        else GameProcessData::add(processData, action == "add" ? processData.value("processName").toString() : argument.toString());
        setValue("processData", processData);
    } else if (action == "accept") {
        accept();
    } else {
        QmlDialog::handleAction(action, argument);
    }
}
