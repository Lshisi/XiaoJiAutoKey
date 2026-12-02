#include "input/InputActivityMonitor.h"
#include "services/PluginService.h"
#include <QCursor>
#include <QVariantList>
#include <Windows.h>
#include <UIAutomationClient.h>
#include <wrl/client.h>
#include <chrono>
#include <cwchar>

InputActivityMonitor::InputActivityMonitor(InputActivity& activity, Plugins::PluginService& plugins, QObject* parent)
    : QObject(parent), activity_(activity), plugins_(plugins) {
    timer_.setInterval(16);
    timer_.setTimerType(Qt::PreciseTimer);
    connect(&timer_, &QTimer::timeout, this, &InputActivityMonitor::publishFrame);
    connect(&plugins_, &Plugins::PluginService::inputObserversChanged, this, &InputActivityMonitor::refreshInterest);
    privacyThread_ = std::thread([this] { watchPrivacy(); });
    refreshInterest();
}

InputActivityMonitor::~InputActivityMonitor() { stop(); }

void InputActivityMonitor::stop() {
    timer_.stop();
    {
        std::lock_guard lock(mutex_);
        activity_.SetEnabled(false);
        stopping_.store(true);
    }
    changed_.notify_all();
    if (privacyThread_.joinable()) privacyThread_.join();
}

void InputActivityMonitor::refreshInterest() {
    if (stopping_.load()) return;
    const bool interested = plugins_.hasInputObservers();
    if (plugins_.systemSuspended()) activity_.ResetPhysical();
    {
        std::lock_guard lock(mutex_);
        if (observing_.exchange(interested) == interested) return;
        privacyAvailable_.store(false);
        cursorKnown_ = false;
        activity_.SetPrivacy(true);
        activity_.SetEnabled(interested);
    }
    changed_.notify_all();
    if (interested) timer_.start();
    else timer_.stop();
}

void InputActivityMonitor::publishFrame() {
    QVariantList keys;
    for (const auto& key : activity_.TakeFrame())
        keys.push_back(QVariantMap{{"code", key.code}, {"mouse", key.mouse},
            {"physicalDown", key.physicalDown}, {"outputDown", key.outputDown},
            {"physicalHits", key.physicalHits}, {"outputHits", key.outputHits}});
    const auto cursor = QCursor::pos();
    const bool cursorMoved = cursorKnown_ && (cursor - lastCursor_).manhattanLength() > 3;
    lastCursor_ = cursor;
    cursorKnown_ = true;
    const bool available = privacyAvailable_.load();
    const bool privacy = activity_.Privacy();
    if (privacy) keys.clear();
    const int physicalWheel = activity_.TakePhysicalWheel();
    const int outputWheel = activity_.TakeOutputWheel();
    const bool physicalActivity = activity_.TakePhysicalActivity() || cursorMoved;
    const bool outputActivity = activity_.TakeOutputActivity();
    const bool pulse = physicalActivity || outputActivity || physicalWheel || outputWheel;
    plugins_.setInputActivity({{"keys", keys}, {"privacy", privacy},
        {"available", available}, {"cursorX", cursor.x()}, {"cursorY", cursor.y()},
        {"physicalWheel", physicalWheel}, {"outputWheel", outputWheel},
        {"physicalActivity", physicalActivity}, {"outputActivity", outputActivity},
        {"sequence", pulse ? ++sequence_ : qulonglong(0)},
        {"pointerMoved", activity_.TakePointerMoved()},
        {"error", available ? QString() : tr("系统输入隐私状态未就绪，暂不展示键位。")}});
}

void InputActivityMonitor::watchPrivacy() {
    using Microsoft::WRL::ComPtr;
    std::unique_lock lock(mutex_);
    while (!stopping_.load()) {
        changed_.wait(lock, [this] { return stopping_.load() || observing_.load(); });
        if (stopping_.load()) break;
        lock.unlock();
        const auto initialized = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
        ComPtr<IUIAutomation2> automation;
        const bool ready = SUCCEEDED(initialized) && SUCCEEDED(CoCreateInstance(__uuidof(CUIAutomation8), nullptr,
            CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&automation)));
        if (ready) { automation->put_ConnectionTimeout(500); automation->put_TransactionTimeout(300); }
        unsigned clearTicks = 0;
        while (observing_.load() && !stopping_.load()) {
            ComPtr<IUIAutomationElement> focused;
            BOOL password = FALSE;
            const bool available = ready && SUCCEEDED(automation->GetFocusedElement(&focused))
                && focused && SUCCEEDED(focused->get_CurrentIsPassword(&password));
            GUITHREADINFO info{sizeof(GUITHREADINFO)};
            if (GetGUIThreadInfo(0, &info) && info.hwndFocus) {
                wchar_t name[32]{};
                GetClassNameW(info.hwndFocus, name, 32);
                if (_wcsicmp(name, L"Edit") == 0 && (GetWindowLongPtrW(info.hwndFocus, GWL_STYLE) & ES_PASSWORD))
                    password = TRUE;
            }
            privacyAvailable_.store(available);
            if (!available || password) {
                clearTicks = 0;
                activity_.SetPrivacy(true);
            } else if (++clearTicks >= 2) activity_.SetPrivacy(false);
            lock.lock();
            changed_.wait_for(lock, std::chrono::milliseconds(140), [this] { return stopping_.load() || !observing_.load(); });
            lock.unlock();
        }
        automation.Reset();
        if (SUCCEEDED(initialized)) CoUninitialize();
        lock.lock();
    }
}
