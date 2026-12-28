#include "coordinators/ConfigCoordinator.h"

#include "config/ConfigNormalizer.h"
#include "dialogs/AppMessageDialog.h"

#include <QMetaObject>
#include <QPointer>

ConfigCoordinator::ConfigCoordinator(std::filesystem::path configPath, QObject* parent)
    : QObject(parent),
      store_(std::move(configPath)) {
    debounceTimer_.setSingleShot(true);
    connect(&debounceTimer_, &QTimer::timeout, this, &ConfigCoordinator::dispatchAsyncSnapshot);
}

ConfigCoordinator::~ConfigCoordinator() {
    flushPending(false, 2000);
    {
        std::lock_guard<std::mutex> lock(asyncMutex_);
        stopWriter_ = true;
    }
    asyncCv_.notify_all();
    if (writerThread_.joinable()) writerThread_.join();
}

void ConfigCoordinator::bind(Context context) {
    context_ = std::move(context);
}

void ConfigCoordinator::load() {
    if (!context_.config) return;
    debounceTimer_.stop();
    waitForAsyncWriter();

    *context_.config = store_.Load();
    ConfigNormalizer::normalize(*context_.config);
    if (context_.refreshHookState) context_.refreshHookState();
}

void ConfigCoordinator::ensureWriterThread() {
    if (writerThread_.joinable()) return;
    QPointer<ConfigCoordinator> guard(this);
    writerThread_ = std::thread([this, guard] {
        std::unique_lock<std::mutex> lock(asyncMutex_);
        for (;;) {
            asyncCv_.wait(lock, [this] { return stopWriter_ || hasQueuedContent_; });
            if (!hasQueuedContent_) {
                if (stopWriter_) break;
                continue;
            }
            std::string snapshot = std::move(queuedContent_);
            hasQueuedContent_ = false;
            writerBusy_ = true;
            lock.unlock();

            std::wstring error;
            const bool ok = store_.SaveSerialized(snapshot, error);

            lock.lock();
            writerBusy_ = false;
            if (!ok) {
                lastAsyncError_ = error;
                if (!stopWriter_ && guard) {
                    const QString message = QString::fromStdWString(error);
                    QMetaObject::invokeMethod(guard, [guard, message] {
                        if (!guard || !guard->context_.parent) return;
                        AppMessageDialog::warning(
                            guard->context_.parent,
                            QString::fromWCharArray(L"\u4fdd\u5b58\u914d\u7f6e\u5931\u8d25"),
                            message);
                    }, Qt::QueuedConnection);
                }
            } else {
                lastAsyncError_.clear();
            }
            asyncDoneCv_.notify_all();
            if (stopWriter_ && !hasQueuedContent_) break;
        }
    });
}

void ConfigCoordinator::requestSave(int debounceMs) {
    if (!context_.config) return;
    if (debounceMs <= 0) {
        debounceTimer_.stop();
        dispatchAsyncSnapshot();
        return;
    }
    debounceTimer_.start(debounceMs);
}

void ConfigCoordinator::dispatchAsyncSnapshot() {
    if (!context_.config) return;
    if (context_.beforeSave) context_.beforeSave();
    std::string content = store_.Serialize(*context_.config);
    ensureWriterThread();
    {
        std::lock_guard<std::mutex> lock(asyncMutex_);
        queuedContent_ = std::move(content);
        hasQueuedContent_ = true;
    }
    asyncCv_.notify_one();
    if (context_.saved) context_.saved();
}

void ConfigCoordinator::waitForAsyncWriter(std::wstring* asyncError) {
    std::unique_lock<std::mutex> lock(asyncMutex_);
    asyncDoneCv_.wait(lock, [this] { return !hasQueuedContent_ && !writerBusy_; });
    if (asyncError) *asyncError = lastAsyncError_;
    lastAsyncError_.clear();
}

bool ConfigCoordinator::flushPending(bool showError, std::uint32_t lockTimeoutMs) {
    if (debounceTimer_.isActive()) {
        debounceTimer_.stop();
        return save(showError, lockTimeoutMs);
    }
    bool hadAsyncWork = false;
    {
        std::lock_guard<std::mutex> lock(asyncMutex_);
        hadAsyncWork = hasQueuedContent_ || writerBusy_;
    }
    if (!hadAsyncWork) return true;
    std::wstring asyncError;
    waitForAsyncWriter(&asyncError);
    if (!asyncError.empty()) {
        if (showError) {
            AppMessageDialog::warning(context_.parent, QString::fromWCharArray(L"\u4fdd\u5b58\u914d\u7f6e\u5931\u8d25"), QString::fromStdWString(asyncError));
        }
        return false;
    }
    return true;
}

bool ConfigCoordinator::save(bool showError, std::uint32_t lockTimeoutMs) {
    if (!context_.config) return false;
    debounceTimer_.stop();
    {
        // 同步保存直接以当前最新配置覆盖尚未写入的旧队列快照，只等待已在途的写盘结束。
        std::lock_guard<std::mutex> lock(asyncMutex_);
        queuedContent_.clear();
        hasQueuedContent_ = false;
    }
    waitForAsyncWriter();
    if (context_.beforeSave) context_.beforeSave();

    std::wstring error;
    if (!store_.Save(*context_.config, error, lockTimeoutMs)) {
        if (showError) {
            AppMessageDialog::warning(context_.parent, QString::fromWCharArray(L"\u4fdd\u5b58\u914d\u7f6e\u5931\u8d25"), QString::fromStdWString(error));
        }
        return false;
    } else if (context_.saved) {
        context_.saved();
    }
    return true;
}

const std::filesystem::path& ConfigCoordinator::configPath() const noexcept {
    return store_.GetPath();
}
