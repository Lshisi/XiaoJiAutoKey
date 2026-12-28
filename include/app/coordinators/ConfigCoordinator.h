#pragma once

#include "AppTypes.h"
#include "ConfigStore.h"

#include <QObject>
#include <QTimer>

#include <condition_variable>
#include <cstdint>
#include <filesystem>
#include <functional>
#include <mutex>
#include <string>
#include <thread>

class QWidget;

class ConfigCoordinator : public QObject {
    Q_OBJECT

public:
    struct Context {
        QWidget* parent = nullptr;
        AppConfig* config = nullptr;
        std::function<void()> refreshHookState;
        std::function<void()> saved;
        std::function<void()> beforeSave;
    };

    explicit ConfigCoordinator(std::filesystem::path configPath, QObject* parent = nullptr);
    ~ConfigCoordinator() override;

    void bind(Context context);
    void load();
    // 常规界面交互采用短防抖并在主线程完成快照序列化，交由后台写线程执行 FlushFileBuffers。
    void requestSave(int debounceMs = 180);
    // 退出、关机、更新与重启路径同步刷盘，优先排空待写快照并保证落盘完成后再返回。
    bool save(bool showError = true, std::uint32_t lockTimeoutMs = 30000);
    bool flushPending(bool showError = true, std::uint32_t lockTimeoutMs = 30000);

    [[nodiscard]] const std::filesystem::path& configPath() const noexcept;

private:
    void dispatchAsyncSnapshot();
    void ensureWriterThread();
    void waitForAsyncWriter(std::wstring* asyncError = nullptr);

    ConfigStore store_;
    Context context_;
    QTimer debounceTimer_;
    std::mutex asyncMutex_;
    std::condition_variable asyncCv_;
    std::condition_variable asyncDoneCv_;
    std::thread writerThread_;
    std::string queuedContent_;
    std::wstring lastAsyncError_;
    bool hasQueuedContent_ = false;
    bool writerBusy_ = false;
    bool stopWriter_ = false;
};
