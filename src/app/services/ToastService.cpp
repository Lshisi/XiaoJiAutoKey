#include "services/ToastService.h"
#include "services/AppPaths.h"

#include <QCoreApplication>
#include <QFile>
#include <QFileInfo>
#include <QMetaObject>
#include <QUuid>

#include <Windows.h>
#include <knownfolders.h>
#include <notificationactivationcallback.h>
#include <propkey.h>
#include <propvarutil.h>
#include <roapi.h>
#include <shlobj.h>
#include <windows.data.xml.dom.h>
#include <windows.ui.notifications.h>
#include <wrl/client.h>
#include <wrl/implements.h>
#include <wrl/wrappers/corewrappers.h>

#include <cwctype>
#include <mutex>
#include <string>

namespace {
namespace xml = ABI::Windows::Data::Xml::Dom;
namespace toast = ABI::Windows::UI::Notifications;
using Microsoft::WRL::ClassicCom;
using Microsoft::WRL::ComPtr;
using Microsoft::WRL::FtmBase;
using Microsoft::WRL::Make;
using Microsoft::WRL::RuntimeClass;
using Microsoft::WRL::RuntimeClassFlags;
using Microsoft::WRL::Wrappers::HStringReference;

constexpr wchar_t kAppDisplayName[] = L"\u5c0f\u53fd\u6309\u952e";
constexpr wchar_t kClsidText[] = L"{7B3E5C1A-4D6F-4E2B-9A8C-1F0E3D5B7C92}";
constexpr wchar_t kClsidKey[] = L"Software\\Classes\\CLSID\\{7B3E5C1A-4D6F-4E2B-9A8C-1F0E3D5B7C92}";
constexpr wchar_t kClsidServerKey[] = L"Software\\Classes\\CLSID\\{7B3E5C1A-4D6F-4E2B-9A8C-1F0E3D5B7C92}\\LocalServer32";
constexpr wchar_t kAppIdKey[] = L"Software\\Classes\\AppUserModelId\\XiaoJiAutoKey.Desktop";
constexpr wchar_t kPushPolicyKey[] = L"Software\\Policies\\Microsoft\\Windows\\CurrentVersion\\PushNotifications";
constexpr wchar_t kPushUserKey[] = L"Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications";
constexpr wchar_t kAppNotificationKey[] = L"Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings\\XiaoJiAutoKey.Desktop";

bool readRegistryDword(HKEY root, const wchar_t* key, const wchar_t* name, DWORD* out) {
    DWORD size = sizeof(DWORD);
    DWORD type = 0;
    return RegGetValueW(root, key, name, RRF_RT_REG_DWORD, &type, out, &size) == ERROR_SUCCESS;
}

void ensureProcessAppId() {
    static const HRESULT applied = SetCurrentProcessExplicitAppUserModelID(ToastService::kAppUserModelId);
    (void)applied;
}

// Windows calls Activate on its own thread while the Qt thread swaps the sink, hence the lock.
std::mutex g_sinkMutex;
std::function<void(const QString&)> g_sink;

void setActivationSink(std::function<void(const QString&)> sink) {
    const std::lock_guard lock(g_sinkMutex);
    g_sink = std::move(sink);
}

void dispatchActivation(const QString& argument) {
    std::function<void(const QString&)> sink;
    {
        const std::lock_guard lock(g_sinkMutex);
        sink = g_sink;
    }
    if (sink) QMetaObject::invokeMethod(qApp, [sink, argument] { sink(argument); }, Qt::QueuedConnection);
}

// Qt's GUI thread already runs a single-threaded COM apartment; WinRT only needs
// RoInitialize once per thread (S_FALSE and RPC_E_CHANGED_MODE are both usable).
void ensureRuntime() {
    static thread_local const HRESULT initialized = RoInitialize(RO_INIT_SINGLETHREADED);
    (void)initialized;
}

QString formatHex(HRESULT hr) {
    return QString::number(static_cast<quint32>(hr), 16);
}

std::wstring executableCommand() {
    return L"\"" + AppPaths::executablePath().wstring() + L"\" " + ToastService::kActivateArgument;
}

std::wstring shortcutPath() {
    PWSTR programs = nullptr;
    if (FAILED(SHGetKnownFolderPath(FOLDERID_Programs, KF_FLAG_CREATE, nullptr, &programs)) || !programs) return {};
    std::wstring result(programs);
    CoTaskMemFree(programs);
    return result + L"\\" + kAppDisplayName + L".lnk";
}

bool currentShortcutTarget(const std::wstring& path, std::wstring* target) {
    if (path.empty()) return false;
    ensureRuntime();
    ComPtr<IShellLinkW> link;
    if (FAILED(CoCreateInstance(CLSID_ShellLink, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&link)))) return false;
    ComPtr<IPersistFile> file;
    if (FAILED(link.As(&file))) return false;
    if (FAILED(file->Load(path.c_str(), STGM_READ))) return false;
    WCHAR buffer[MAX_PATH] = {};
    WIN32_FIND_DATAW data = {};
    if (FAILED(link->GetPath(buffer, MAX_PATH, &data, SLGP_RAWPATH))) return false;
    *target = buffer;
    return true;
}

std::wstring xmlEscape(const std::wstring& text) {
    std::wstring out;
    out.reserve(text.size());
    for (const wchar_t c : text) {
        switch (c) {
        case L'&': out += L"&amp;"; break;
        case L'<': out += L"&lt;"; break;
        case L'>': out += L"&gt;"; break;
        case L'"': out += L"&quot;"; break;
        case L'\'': out += L"&apos;"; break;
        default: out += c;
        }
    }
    return out;
}

std::wstring clipped(std::wstring text, size_t maximum) {
    if (text.size() > maximum) text.resize(maximum);
    while (!text.empty() && std::iswspace(text.back())) text.pop_back();
    return text;
}

// The shortcut is what makes Windows accept toasts from an unpackaged app; its
// AppUserModelID ties the toasts to this process, and the activator CLSID tells
// Windows which COM object to call when the user clicks one.
HRESULT writeShortcut(const std::wstring& path, const std::wstring& exe) {
    ComPtr<IShellLinkW> link;
    HRESULT hr = CoCreateInstance(CLSID_ShellLink, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&link));
    if (FAILED(hr)) return hr;
    link->SetPath(exe.c_str());
    const std::wstring directory = QFileInfo(QString::fromStdWString(exe)).absolutePath().toStdWString();
    link->SetWorkingDirectory(directory.c_str());
    link->SetIconLocation(exe.c_str(), 0);
    link->SetDescription(kAppDisplayName);

    ComPtr<IPropertyStore> store;
    hr = link.As(&store);
    if (FAILED(hr)) return hr;
    PROPVARIANT id;
    hr = InitPropVariantFromString(ToastService::kAppUserModelId, &id);
    if (FAILED(hr)) return hr;
    hr = store->SetValue(PKEY_AppUserModel_ID, id);
    PropVariantClear(&id);
    if (FAILED(hr)) return hr;

    PROPVARIANT clsid;
    PropVariantInit(&clsid);
    CLSID activatorClsid = ToastService::kActivatorClsid;
    clsid.vt = VT_CLSID;
    clsid.puuid = &activatorClsid;
    hr = store->SetValue(PKEY_AppUserModel_ToastActivatorCLSID, clsid);
    if (FAILED(hr)) return hr;
    hr = store->Commit();
    if (FAILED(hr)) return hr;

    ComPtr<IPersistFile> file;
    hr = link.As(&file);
    if (FAILED(hr)) return hr;
    return file->Save(path.c_str(), TRUE);
}

HRESULT setRegistryString(HKEY root, const wchar_t* key, const wchar_t* name, const std::wstring& value) {
    HKEY handle = nullptr;
    LSTATUS status = RegCreateKeyExW(root, key, 0, nullptr, 0, KEY_SET_VALUE, nullptr, &handle, nullptr);
    if (status != ERROR_SUCCESS) return HRESULT_FROM_WIN32(status);
    status = RegSetKeyValueW(handle, nullptr, name, REG_SZ, value.c_str(), static_cast<DWORD>((value.size() + 1) * sizeof(wchar_t)));
    RegCloseKey(handle);
    return HRESULT_FROM_WIN32(status);
}

void removeKey(HKEY root, const wchar_t* key) {
    // The tree removal clears subkeys; a missing key is not an error for either call.
    RegDeleteTreeW(root, key);
    RegDeleteKeyW(root, key);
}

HRESULT createToastNotifier(ComPtr<toast::IToastNotifier>* out) {
    ensureRuntime();
    ComPtr<toast::IToastNotificationManagerStatics> statics;
    HRESULT hr = RoGetActivationFactory(
        HStringReference(RuntimeClass_Windows_UI_Notifications_ToastNotificationManager).Get(),
        IID_PPV_ARGS(&statics));
    if (FAILED(hr)) return hr;
    return statics->CreateToastNotifierWithId(HStringReference(ToastService::kAppUserModelId).Get(), out->GetAddressOf());
}

// In-process COM server for toast clicks. Windows calls Activate on one of its
// own threads; FtmBase makes the object agile, and the result is queued to the
// Qt GUI thread instead of touching Qt objects here.
class ToastActivator final : public RuntimeClass<RuntimeClassFlags<ClassicCom>, INotificationActivationCallback, FtmBase> {
public:
    HRESULT STDMETHODCALLTYPE Activate(LPCWSTR, LPCWSTR invokedArgs, const NOTIFICATION_USER_INPUT_DATA*, ULONG) override {
        dispatchActivation(invokedArgs ? QString::fromWCharArray(invokedArgs) : QString());
        return S_OK;
    }
};

class ToastActivatorFactory final : public RuntimeClass<RuntimeClassFlags<ClassicCom>, IClassFactory, FtmBase> {
public:
    HRESULT STDMETHODCALLTYPE CreateInstance(IUnknown* outer, REFIID iid, void** result) override {
        if (!result) return E_POINTER;
        *result = nullptr;
        if (outer) return CLASS_E_NOAGGREGATION;
        auto activator = Make<ToastActivator>();
        if (!activator) return E_OUTOFMEMORY;
        return activator->QueryInterface(iid, result);
    }
    HRESULT STDMETHODCALLTYPE LockServer(BOOL) override { return S_OK; }
};

DWORD g_classCookie = 0;

void revokeClassObject() {
    if (g_classCookie) { CoRevokeClassObject(g_classCookie); g_classCookie = 0; }
}
}

void ToastService::registerActivator(std::function<void(const QString&)> activated) {
    setActivationSink(std::move(activated));
    ensureProcessAppId();
    ensureRuntime();
    if (g_classCookie) return;
    auto factory = Make<ToastActivatorFactory>();
    if (!factory) return;
    if (FAILED(CoRegisterClassObject(kActivatorClsid, static_cast<IClassFactory*>(factory.Get()), CLSCTX_LOCAL_SERVER, REGCLS_MULTIPLEUSE, &g_classCookie))) {
        g_classCookie = 0;
    }
}

void ToastService::unregisterActivator() {
    setActivationSink(nullptr);
    revokeClassObject();
}

bool ToastService::launchedForActivation(const QStringList& arguments) {
    return !activationFromArguments(arguments).isNull();
}

QString ToastService::activationFromArguments(const QStringList& arguments) {
    const QString marker = QString::fromStdWString(kActivateArgument);
    const int index = arguments.indexOf(marker);
    if (index < 0) return QString();
    // The launch argument follows the marker; an empty one still counts as an activation.
    return index + 1 < arguments.size() ? arguments[index + 1] : QString(QLatin1String(""));
}

QString ToastService::blockedReason() {
    DWORD value = 0;
    if ((readRegistryDword(HKEY_CURRENT_USER, kPushPolicyKey, L"NoToastApplicationNotification", &value) && value != 0)
        || (readRegistryDword(HKEY_LOCAL_MACHINE, kPushPolicyKey, L"NoToastApplicationNotification", &value) && value != 0)) {
        return QCoreApplication::translate("ToastService", "通知已被组策略禁用。");
    }
    if (readRegistryDword(HKEY_CURRENT_USER, kPushUserKey, L"ToastEnabled", &value) && value == 0) {
        return QCoreApplication::translate("ToastService", "Windows 通知总开关已关闭，请在“系统设置 → 通知”中开启。");
    }
    if (readRegistryDword(HKEY_CURRENT_USER, kAppNotificationKey, L"Enabled", &value) && value == 0) {
        return QCoreApplication::translate("ToastService", "系统已为小叽按键关闭了通知，请在 Windows“通知和操作设置”中开启。");
    }
    ComPtr<toast::IToastNotifier> notifier;
    HRESULT hr = createToastNotifier(&notifier);
    if (FAILED(hr)) {
        if (hr == HRESULT_FROM_WIN32(ERROR_NOT_FOUND)) return {};
        return QCoreApplication::translate("ToastService", "无法读取通知设置（0x%1）。").arg(formatHex(hr));
    }
    toast::NotificationSetting setting = toast::NotificationSetting_DisabledByManifest;
    hr = notifier->get_Setting(&setting);
    if (FAILED(hr)) {
        // Windows creates the per-app entry in the notification store on the first Show();
        // ERROR_NOT_FOUND before then only means no toast has been sent yet, not that toasts are blocked.
        if (hr == HRESULT_FROM_WIN32(ERROR_NOT_FOUND)) return {};
        return QCoreApplication::translate("ToastService", "无法读取通知设置（0x%1）。").arg(formatHex(hr));
    }
    switch (setting) {
    case toast::NotificationSetting_Enabled: return {};
    case toast::NotificationSetting_DisabledForApplication:
        return QCoreApplication::translate("ToastService", "系统已为小叽按键关闭了通知，请在 Windows“通知和操作设置”中开启。");
    case toast::NotificationSetting_DisabledForUser:
        return QCoreApplication::translate("ToastService", "Windows 通知总开关已关闭，请在“系统设置 → 通知”中开启。");
    case toast::NotificationSetting_DisabledByGroupPolicy:
        return QCoreApplication::translate("ToastService", "通知已被组策略禁用。");
    case toast::NotificationSetting_DisabledByManifest:
    default:
        return QCoreApplication::translate("ToastService", "当前系统不支持通知。");
    }
}

bool ToastService::isRegistered() {
    std::wstring target;
    if (!currentShortcutTarget(shortcutPath(), &target)) return false;
    if (_wcsicmp(target.c_str(), AppPaths::executablePath().c_str()) != 0) return false;
    HKEY handle = nullptr;
    return RegOpenKeyW(HKEY_CURRENT_USER, kAppIdKey, &handle) == ERROR_SUCCESS ? (RegCloseKey(handle), true) : false;
}

bool ToastService::ensureRegistration(QString* error) {
    const std::wstring exe = AppPaths::executablePath().wstring();
    const std::wstring path = shortcutPath();
    if (path.empty() || exe.empty()) {
        if (error) *error = QCoreApplication::translate("ToastService", "无法定位开始菜单目录。");
        return false;
    }
    ensureProcessAppId();
    ensureRuntime();
    std::wstring existing;
    const bool shortcutCurrent = currentShortcutTarget(path, &existing) && _wcsicmp(existing.c_str(), exe.c_str()) == 0;
    HRESULT hr = shortcutCurrent ? S_OK : writeShortcut(path, exe);
    if (SUCCEEDED(hr)) hr = setRegistryString(HKEY_CURRENT_USER, kClsidServerKey, nullptr, executableCommand());
    if (SUCCEEDED(hr)) hr = setRegistryString(HKEY_CURRENT_USER, kAppIdKey, L"DisplayName", kAppDisplayName);
    if (SUCCEEDED(hr)) hr = setRegistryString(HKEY_CURRENT_USER, kAppIdKey, L"IconBackgroundColor", L"FFC41230");
    if (SUCCEEDED(hr)) hr = setRegistryString(HKEY_CURRENT_USER, kAppIdKey, L"CustomActivator", kClsidText);
    if (FAILED(hr)) {
        if (error) *error = QCoreApplication::translate("ToastService", "无法登记通知（0x%1）。").arg(formatHex(hr));
        return false;
    }
    return true;
}

void ToastService::removeRegistration() {
    QFile::remove(QString::fromStdWString(shortcutPath()));
    ensureRuntime();
    removeKey(HKEY_CURRENT_USER, kClsidKey);
    removeKey(HKEY_CURRENT_USER, kAppIdKey);
}

bool ToastService::show(const QString& title, const QString& message, const QString& activation, QString* error) {
    // Registration comes first: Windows reports the setting for an AppUserModelID it already knows about.
    if (!ensureRegistration(error)) return false;
    const QString reason = blockedReason();
    if (!reason.isEmpty()) { if (error) *error = reason; return false; }
    const std::wstring titleText = clipped(title.toStdWString(), 80);
    const std::wstring bodyText = clipped(message.toStdWString(), 256);
    if (titleText.empty() || bodyText.empty()) return false;
    const std::wstring launch = xmlEscape(activation.toStdWString());
    const std::wstring markup = L"<toast activationType=\"foreground\" launch=\"" + launch + L"\">"
        L"<visual><binding template=\"ToastGeneric\">"
        L"<text id=\"1\">" + xmlEscape(titleText) + L"</text>"
        L"<text id=\"2\">" + xmlEscape(bodyText) + L"</text>"
        L"</binding></visual></toast>";

    ensureRuntime();
    ComPtr<IInspectable> inspectable;
    HRESULT hr = RoActivateInstance(HStringReference(RuntimeClass_Windows_Data_Xml_Dom_XmlDocument).Get(), &inspectable);
    ComPtr<xml::IXmlDocument> document;
    ComPtr<xml::IXmlDocumentIO> documentIo;
    if (SUCCEEDED(hr)) hr = inspectable.As(&document);
    if (SUCCEEDED(hr)) hr = inspectable.As(&documentIo);
    if (SUCCEEDED(hr)) hr = documentIo->LoadXml(HStringReference(markup.c_str(), static_cast<unsigned int>(markup.size())).Get());

    ComPtr<toast::IToastNotificationFactory> factory;
    if (SUCCEEDED(hr)) {
        hr = RoGetActivationFactory(
            HStringReference(RuntimeClass_Windows_UI_Notifications_ToastNotification).Get(),
            IID_PPV_ARGS(&factory));
    }
    ComPtr<toast::IToastNotification> notification;
    if (SUCCEEDED(hr)) hr = factory->CreateToastNotification(document.Get(), &notification);
    if (SUCCEEDED(hr)) {
        ComPtr<toast::IToastNotification2> notification2;
        if (SUCCEEDED(notification.As(&notification2))) {
            const std::wstring tag = QUuid::createUuid().toString(QUuid::WithoutBraces).toStdWString();
            notification2->put_Tag(HStringReference(tag.c_str(), static_cast<unsigned int>(tag.size())).Get());
            notification2->put_Group(HStringReference(L"plugins").Get());
        }
    }
    ComPtr<toast::IToastNotifier> notifier;
    if (SUCCEEDED(hr)) hr = createToastNotifier(&notifier);
    if (SUCCEEDED(hr)) hr = notifier->Show(notification.Get());
    if (FAILED(hr)) {
        if (error) *error = QCoreApplication::translate("ToastService", "系统拒绝了这条通知（0x%1）。").arg(formatHex(hr));
        return false;
    }
    return true;
}
