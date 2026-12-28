#pragma once

#include <Windows.h>
#include <functional>

// 常驻隐藏顶层 Win32 事件窗口：承载 Raw Input、USB 设备插拔、电源休眠/恢复、关机会话、系统主题及托盘回调，
// 与主界面 QQuickWindow 的按需创建和驻托盘销毁完全解耦。
class Win32SystemEventHost final {
public:
    using MessageHandler = std::function<bool(UINT message, WPARAM wParam, LPARAM lParam, LRESULT* result)>;

    Win32SystemEventHost() = default;
    ~Win32SystemEventHost();

    Win32SystemEventHost(const Win32SystemEventHost&) = delete;
    Win32SystemEventHost& operator=(const Win32SystemEventHost&) = delete;

    bool create(MessageHandler handler);
    void destroy();
    [[nodiscard]] HWND hwnd() const noexcept { return hwnd_; }

private:
    static LRESULT CALLBACK wndProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);

    HWND hwnd_ = nullptr;
    MessageHandler handler_;
};
