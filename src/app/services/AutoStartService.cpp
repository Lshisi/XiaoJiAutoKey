#include "services/AutoStartService.h"

#include "AutoStartLocation.h"
#include "services/AppPaths.h"

#include <Windows.h>
#include <sddl.h>
#include <shlobj.h>
#include <taskschd.h>
#include <wrl/client.h>

#include <QDir>
#include <QMap>
#include <QObject>
#include <QScopeGuard>
#include <QXmlStreamReader>
#include <iterator>
#include <memory>
#include <vector>

namespace {
using Microsoft::WRL::ComPtr;
using Bstr = std::unique_ptr<OLECHAR, decltype(&SysFreeString)>;
constexpr wchar_t kRunKey[] = L"Software\\Microsoft\\Windows\\CurrentVersion\\Run";
constexpr wchar_t kRunName[] = L"XiaoJiAutoKey";

Bstr bstr(const QString& text) {
    Bstr value(SysAllocStringLen(reinterpret_cast<const OLECHAR*>(text.utf16()), static_cast<UINT>(text.size())), &SysFreeString);
    if (!value) throw std::bad_alloc();
    return value;
}

VARIANT borrowedString(const Bstr& text) {
    VARIANT value{};
    value.vt = VT_BSTR;
    value.bstrVal = text.get();
    return value;
}

void check(HRESULT hr, const QString& operation) {
    if (hr == S_OK) return;
    wchar_t buffer[512]{};
    FormatMessageW(FORMAT_MESSAGE_FROM_SYSTEM | FORMAT_MESSAGE_IGNORE_INSERTS, nullptr, static_cast<DWORD>(hr), 0,
        buffer, static_cast<DWORD>(std::size(buffer)), nullptr);
    throw QObject::tr("%1（0x%2）%3").arg(operation, QString::number(static_cast<DWORD>(hr), 16),
        QString::fromWCharArray(buffer).trimmed());
}

bool missing(HRESULT hr) {
    return hr == HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND) || hr == HRESULT_FROM_WIN32(ERROR_PATH_NOT_FOUND);
}

QString sidText(PSID sid) {
    LPWSTR text = nullptr;
    if (!ConvertSidToStringSidW(sid, &text)) {
        const DWORD error = GetLastError();
        check(HRESULT_FROM_WIN32(error), QObject::tr("读取账号标识失败"));
    }
    const auto free = qScopeGuard([&] { LocalFree(text); });
    return QString::fromWCharArray(text);
}

QString userOfProcess(HANDLE process) {
    HANDLE token = nullptr;
    if (!OpenProcessToken(process, TOKEN_QUERY, &token)) {
        const DWORD error = GetLastError();
        check(HRESULT_FROM_WIN32(error), QObject::tr("读取账号令牌失败"));
    }
    const auto close = qScopeGuard([&] { CloseHandle(token); });
    alignas(TOKEN_USER) BYTE buffer[sizeof(TOKEN_USER) + SECURITY_MAX_SID_SIZE];
    DWORD size = 0;
    if (!GetTokenInformation(token, TokenUser, buffer, sizeof(buffer), &size)) {
        const DWORD error = GetLastError();
        check(HRESULT_FROM_WIN32(error), QObject::tr("读取账号标识失败"));
    }
    return sidText(reinterpret_cast<TOKEN_USER*>(buffer)->User.Sid);
}

QString desktopAdminSid() {
    const HWND shell = GetShellWindow();
    DWORD pid = 0;
    if (!shell || !GetWindowThreadProcessId(shell, &pid)) throw QObject::tr("无法识别当前桌面账号，请在 Windows 登录完成后重试。");
    const HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!process) {
        const DWORD error = GetLastError();
        check(HRESULT_FROM_WIN32(error), QObject::tr("读取当前桌面账号失败"));
    }
    const auto close = qScopeGuard([&] { CloseHandle(process); });
    const auto sid = userOfProcess(process);
    if (sid != userOfProcess(GetCurrentProcess()) || !IsUserAnAdmin())
        throw QObject::tr("当前输入驱动需要管理员权限。请登录管理员账号并用同一账号开启自启，其他管理员的凭据只对手动启动有效。");
    return sid;
}

QString taskXml(const QString& sid, const QString& exe, const QString& directory) {
    return QStringLiteral(R"(<Task version="1.3" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers><LogonTrigger><UserId>%1</UserId></LogonTrigger></Triggers>
  <Principals>
    <Principal id="User">
      <UserId>%1</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
  </Settings>
  <Actions Context="User">
    <Exec><Command>%2</Command><Arguments>--autostart</Arguments><WorkingDirectory>%3</WorkingDirectory></Exec>
  </Actions>
</Task>)").arg(sid.toHtmlEscaped(), exe.toHtmlEscaped(), directory.toHtmlEscaped());
}

// Windows can return a resolved account name in place of the SID supplied at registration.
bool sameAccount(const QString& account, const QString& sid) {
    if (account == sid) return true;
    if (account.isEmpty()) return false;
    const auto name = account.toStdWString();
    DWORD sidSize = 0, domainSize = 0;
    SID_NAME_USE use{};
    LookupAccountNameW(nullptr, name.c_str(), nullptr, &sidSize, nullptr, &domainSize, &use);
    if (!sidSize) return false;
    std::vector<BYTE> resolved(sidSize);
    std::vector<wchar_t> domain(domainSize);
    return LookupAccountNameW(nullptr, name.c_str(), resolved.data(), &sidSize, domain.data(), &domainSize, &use)
        && sidText(resolved.data()) == sid;
}

QMap<QString, QString> readDirectChildFields(QXmlStreamReader& reader) {
    QMap<QString, QString> fields;
    while (reader.readNextStartElement()) {
        const QString name = reader.name().toString();
        const QString text = reader.readElementText(QXmlStreamReader::IncludeChildElements);
        if (!fields.contains(name)) fields.insert(name, text);
    }
    return fields;
}

bool matchesLaunch(IRegisteredTask* task, const QString& sid, const QString& exe, const QString& directory) {
    BSTR xml = nullptr;
    check(task->get_Xml(&xml), QObject::tr("读取登录任务定义失败"));
    const Bstr release(xml, &SysFreeString);
    QXmlStreamReader reader(QString::fromWCharArray(xml));
    reader.setNamespaceProcessing(false);
    if (!reader.readNextStartElement()) {
        throw QObject::tr("Windows 返回的登录任务定义无法读取。");
    }

    bool sawActions = false;
    int actionCount = 0;
    QString firstActionTag;
    QMap<QString, QString> actionFields;

    bool sawTriggers = false;
    int triggerCount = 0;
    QString firstTriggerTag;
    QMap<QString, QString> triggerFields;

    bool sawPrincipals = false;
    bool sawPrincipal = false;
    QMap<QString, QString> principalFields;

    while (reader.readNextStartElement()) {
        const QStringView section = reader.name();
        if (section == u"Actions" && !sawActions) {
            sawActions = true;
            while (reader.readNextStartElement()) {
                ++actionCount;
                if (actionCount == 1) {
                    firstActionTag = reader.name().toString();
                    actionFields = readDirectChildFields(reader);
                } else {
                    reader.skipCurrentElement();
                }
            }
        } else if (section == u"Triggers" && !sawTriggers) {
            sawTriggers = true;
            while (reader.readNextStartElement()) {
                ++triggerCount;
                if (triggerCount == 1) {
                    firstTriggerTag = reader.name().toString();
                    triggerFields = readDirectChildFields(reader);
                } else {
                    reader.skipCurrentElement();
                }
            }
        } else if (section == u"Principals" && !sawPrincipals) {
            sawPrincipals = true;
            while (reader.readNextStartElement()) {
                if (!sawPrincipal && reader.name() == u"Principal") {
                    sawPrincipal = true;
                    principalFields = readDirectChildFields(reader);
                } else {
                    reader.skipCurrentElement();
                }
            }
        } else {
            reader.skipCurrentElement();
        }
    }
    while (!reader.atEnd()) reader.readNext();
    if (reader.hasError()) {
        throw QObject::tr("Windows 返回的登录任务定义无法读取。");
    }

    return actionCount == 1 && firstActionTag == u"Exec"
        && actionFields.value(QStringLiteral("Command")).compare(exe, Qt::CaseInsensitive) == 0
        && actionFields.value(QStringLiteral("WorkingDirectory")).compare(directory, Qt::CaseInsensitive) == 0
        && actionFields.value(QStringLiteral("Arguments")) == u"--autostart"
        && triggerCount == 1 && firstTriggerTag == u"LogonTrigger"
        && triggerFields.value(QStringLiteral("Enabled")) != u"false"
        && sameAccount(triggerFields.value(QStringLiteral("UserId")), sid)
        && sawPrincipal
        && sameAccount(principalFields.value(QStringLiteral("UserId")), sid)
        && principalFields.value(QStringLiteral("LogonType")) == u"InteractiveToken"
        && principalFields.value(QStringLiteral("RunLevel")) == u"HighestAvailable";
}

ComPtr<IRegisteredTask> findTask(ITaskFolder* folder, BSTR name) {
    ComPtr<IRegisteredTask> task;
    const HRESULT hr = folder->GetTask(name, task.GetAddressOf());
    if (!missing(hr)) check(hr, QObject::tr("查询登录任务失败"));
    return task;
}

AutoStartState taskState(ITaskFolder* folder, BSTR name, const QString& sid, const QString& exe, const QString& directory) {
    const auto task = findTask(folder, name);
    AutoStartState state;
    state.enabled = false;
    if (!task) return state;
    VARIANT_BOOL enabled = VARIANT_FALSE;
    check(task->get_Enabled(&enabled), QObject::tr("读取登录任务状态失败"));
    if (enabled == VARIANT_FALSE) state.notice = QObject::tr("此登录任务已在 Windows 中禁用。");
    else if (!matchesLaunch(task.Get(), sid, exe, directory)) state.notice = QObject::tr("已有任务的登录条件或启动命令与当前设置不符，重新开启可更新任务。");
    else state.enabled = true;
    state.removable = !*state.enabled;
    return state;
}

bool legacyRunPresent() {
    DWORD bytes = 0;
    const auto result = RegGetValueW(HKEY_CURRENT_USER, kRunKey, kRunName, RRF_NOEXPAND | RRF_RT_ANY, nullptr, nullptr, &bytes);
    if (missing(HRESULT_FROM_WIN32(result))) return false;
    check(HRESULT_FROM_WIN32(result), QObject::tr("读取旧版启动项失败"));
    return true;
}

void changeTask(ITaskFolder* folder, BSTR name, bool enable, const QString& sid, const QString& exe, const QString& directory) {
    if (enable) {
        const auto unsafeLocation = autoStartLocationError(exe);
        if (!unsafeLocation.isEmpty()) throw unsafeLocation;
        const auto xml = bstr(taskXml(sid, exe, directory));
        const auto user = bstr(sid);
        const auto security = bstr(QStringLiteral("O:BAG:BAD:P(A;;GA;;;SY)(A;;GA;;;BA)"));
        ComPtr<IRegisteredTask> registered;
        check(folder->RegisterTask(name, xml.get(), TASK_CREATE_OR_UPDATE | TASK_DONT_ADD_PRINCIPAL_ACE,
            borrowedString(user), VARIANT{}, TASK_LOGON_INTERACTIVE_TOKEN, borrowedString(security), registered.GetAddressOf()),
            QObject::tr("登记 Windows 登录任务失败"));
        if (!taskState(folder, name, sid, exe, directory).enabled.value_or(false))
            throw QObject::tr("Windows 未确认当前程序的登录任务已启用，旧启动项已保留。");
    } else {
        const HRESULT hr = folder->DeleteTask(name, 0);
        if (!missing(hr)) check(hr, QObject::tr("删除 Windows 登录任务失败"));
        if (findTask(folder, name)) throw QObject::tr("Windows 仍保留此登录任务。");
    }
    const auto result = RegDeleteKeyValueW(HKEY_CURRENT_USER, kRunKey, kRunName);
    if (!missing(HRESULT_FROM_WIN32(result))) check(HRESULT_FROM_WIN32(result), QObject::tr("清理旧版启动项失败"));
}

void appendMessage(QString& text, const QString& message) {
    if (!text.isEmpty()) text += u'\n';
    text += message;
}
} // namespace

AutoStartState AutoStartService::update(std::optional<bool> requested) {
    AutoStartState state;
    QString operationError;
    try {
        const auto sid = desktopAdminSid();
        const auto path = AppPaths::executablePath();
        if (path.empty()) throw QObject::tr("无法读取当前程序的完整路径。");
        const auto exe = QDir::toNativeSeparators(QString::fromStdWString(path.wstring()));
        const auto directory = QDir::toNativeSeparators(QString::fromStdWString(path.parent_path().wstring()));
        const auto name = bstr(QStringLiteral("XiaoJiAutoKey-Logon-") + sid);
        const HRESULT initialized = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
        if (FAILED(initialized)) check(initialized, QObject::tr("初始化 Windows 计划任务接口失败"));
        const auto uninitialize = qScopeGuard([] { CoUninitialize(); });
        ComPtr<ITaskService> service;
        check(CoCreateInstance(CLSID_TaskScheduler, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(service.GetAddressOf())),
            QObject::tr("打开 Windows 任务计划程序失败"));
        check(service->Connect(VARIANT{}, VARIANT{}, VARIANT{}, VARIANT{}), QObject::tr("连接 Windows 任务计划程序失败"));
        ComPtr<ITaskFolder> folder;
        check(service->GetFolder(bstr(QStringLiteral("\\")).get(), folder.GetAddressOf()), QObject::tr("打开任务计划程序库失败"));
        if (requested.has_value()) {
            try {
                changeTask(folder.Get(), name.get(), *requested, sid, exe, directory);
            } catch (const QString& error) {
                operationError = error;
            }
        }
        state = taskState(folder.Get(), name.get(), sid, exe, directory);
        if (legacyRunPresent()) {
            appendMessage(state.notice, *state.enabled ? QObject::tr("旧版注册表启动项仍存在。")
                : QObject::tr("检测到旧版注册表启动项。请重新开启以迁移，也可以移除已有启动项。"));
            state.removable = true;
        }
    } catch (const QString& error) {
        appendMessage(operationError, error);
    } catch (const std::exception& error) {
        appendMessage(operationError, QObject::tr("处理登录任务失败（%1）").arg(QString::fromUtf8(error.what())));
    }
    state.error = operationError;
    return state;
}
