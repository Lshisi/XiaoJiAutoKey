#include "input/InputActivityMonitor.h"
#include "services/PluginService.h"
#include <QCursor>
#include <Windows.h>
#include <objbase.h>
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

void InputActivityMonitor::requestStop() {
    if (stopping_.load()) return;
    timer_.stop();
    heldKeys_.clear();
    {
        std::lock_guard lock(mutex_);
        activity_.SetEnabled(false);
        stopping_.store(true);
    }
    changed_.notify_all();
}

void InputActivityMonitor::stop() {
    requestStop();
    if (privacyThread_.joinable()) privacyThread_.join();
}

void InputActivityMonitor::refreshInterest() {
    if (stopping_.load()) return;
    const bool interested = plugins_.hasInputObservers();
    const bool physicalInterested = interested && plugins_.hasPhysicalInputObservers();
    publishNext_ = true; // A newly visible observer needs the current state even while another is subscribed.
    if (plugins_.systemSuspended()) activity_.ResetPhysical();
    bool stateChanged = false;
    {
        std::lock_guard lock(mutex_);
        const bool prevInterested = observing_.exchange(interested);
        const bool prevPhysical = observingPhysical_.exchange(physicalInterested);
        if (prevInterested == interested && prevPhysical == physicalInterested) return;
        stateChanged = (prevInterested != interested);
        cursorKnown_ = false;
        cursorPublishClock_.invalidate();
        if (stateChanged || (!prevPhysical && physicalInterested)) {
            privacyAvailable_.store(false);
            heldKeys_.clear();
            activity_.SetPrivacy(true);
        }
        activity_.SetEnabled(interested);
    }
    if (stateChanged) changed_.notify_all();
    if (interested) timer_.start();
    else timer_.stop();
}

void InputActivityMonitor::publishFrame() {
    const auto revision = activity_.KeyRevision();
    const bool available = privacyAvailable_.load();
    const bool samplePhysicalCursor = observingPhysical_.load();
    const bool keysChanged = revision != lastKeyRevision_ || available != lastAvailable_;
    QVariantList keys = heldKeys_;
    bool physicalHits = false, outputHits = false;
    if (keysChanged) {
        keys.clear();
        heldKeys_.clear();
        for (const auto& key : activity_.TakeFrame()) {
            QVariantMap entry{{"code", key.code}, {"mouse", key.mouse},
                {"physicalDown", key.physicalDown}, {"outputDown", key.outputDown},
                {"physicalHits", key.physicalHits}, {"outputHits", key.outputHits}};
            keys.push_back(entry);
            physicalHits |= key.physicalHits != 0;
            outputHits |= key.outputHits != 0;
            if (key.physicalDown || key.outputDown) {
                if (key.physicalHits) entry.insert("physicalHits", 0u);
                if (key.outputHits) entry.insert("outputHits", 0u);
                heldKeys_.push_back(entry);
            }
        }
        // Use the revision read before the scan so concurrent changes reach the next frame.
        lastKeyRevision_ = revision;
        lastAvailable_ = available;
    }
    QPoint cursor = lastCursor_;
    bool cursorMoved = false;
    bool pureCursorReady = false;
    if (samplePhysicalCursor) {
        cursor = QCursor::pos();
        const bool wasCursorKnown = cursorKnown_;
        cursorMoved = wasCursorKnown && (cursor - lastCursor_).manhattanLength() > 3;
        lastCursor_ = cursor;
        cursorKnown_ = true;
        pureCursorReady = !wasCursorKnown || !cursorPublishClock_.isValid()
            || ((cursor - lastPublishedCursor_).manhattanLength() >= 4 && cursorPublishClock_.elapsed() >= 32);
    }
    const bool privacy = !available || activity_.Privacy();
    if (privacy) { keys.clear(); heldKeys_.clear(); }
    const int physicalWheel = activity_.TakePhysicalWheel();
    const int outputWheel = activity_.TakeOutputWheel();
    const bool rawPhysicalActivity = activity_.TakePhysicalActivity();
    const bool physicalActivity = samplePhysicalCursor && (rawPhysicalActivity || cursorMoved || physicalHits);
    const bool outputActivity = activity_.TakeOutputActivity() || outputHits;
    const bool pointerMoved = activity_.TakePointerMoved();
    const bool pulse = physicalActivity || outputActivity || (samplePhysicalCursor && physicalWheel != 0) || outputWheel != 0;
    if (!publishNext_ && !keysChanged && !pulse && !pointerMoved && !pureCursorReady) return;
    publishNext_ = pulse || pointerMoved; // Clear transient flags and hits on the following frame.
    if (samplePhysicalCursor) {
        lastPublishedCursor_ = cursor;
        cursorPublishClock_.restart();
    }
    plugins_.setInputActivity({{"keys", keys}, {"privacy", privacy},
        {"available", available}, {"cursorX", cursor.x()}, {"cursorY", cursor.y()},
        {"physicalWheel", samplePhysicalCursor ? physicalWheel : 0}, {"outputWheel", outputWheel},
        {"physicalActivity", physicalActivity}, {"outputActivity", outputActivity},
        {"sequence", pulse ? ++sequence_ : qulonglong(0)},
        {"pointerMoved", pointerMoved},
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
        ComPtr<IUIAutomationCacheRequest> passwordRequest;
        const bool ready = SUCCEEDED(initialized) && SUCCEEDED(CoCreateInstance(__uuidof(CUIAutomation8), nullptr,
            CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&automation)));
        if (ready) {
            automation->put_ConnectionTimeout(120);
            automation->put_TransactionTimeout(100);
            if (SUCCEEDED(automation->CreateCacheRequest(&passwordRequest))
                && FAILED(passwordRequest->AddProperty(UIA_IsPasswordPropertyId))) passwordRequest.Reset();
        }
        unsigned clearTicks = 0;
        while (observing_.load() && !stopping_.load()) {
            ComPtr<IUIAutomationElement> focused;
            BOOL password = FALSE;
            // Request the property with this focus sample, so the usual path needs one UIA call.
            if (passwordRequest && FAILED(automation->GetFocusedElementBuildCache(passwordRequest.Get(), &focused)))
                passwordRequest.Reset();
            if (stopping_.load()) break;
            if (ready && !passwordRequest) automation->GetFocusedElement(&focused);
            if (stopping_.load()) break;
            const bool available = focused && ((passwordRequest && SUCCEEDED(focused->get_CachedIsPassword(&password)))
                || SUCCEEDED(focused->get_CurrentIsPassword(&password)));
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
        passwordRequest.Reset();
        automation.Reset();
        if (SUCCEEDED(initialized)) CoUninitialize();
        lock.lock();
    }
}
