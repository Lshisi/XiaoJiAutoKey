#include "win32/Win32SystemEventHost.h"

#include <mutex>

namespace {
constexpr wchar_t kSystemEventHostClass[] = L"XiaoJiSystemEventHostWindow";

bool ensureHostClassRegistered(HINSTANCE instance, WNDPROC proc) {
    static std::once_flag once;
    static bool registered = false;
    std::call_once(once, [instance, proc] {
        WNDCLASSEXW wc{};
        wc.cbSize = sizeof(wc);
        wc.lpfnWndProc = proc;
        wc.hInstance = instance;
        wc.lpszClassName = kSystemEventHostClass;
        registered = RegisterClassExW(&wc) != 0 || GetLastError() == ERROR_CLASS_ALREADY_EXISTS;
    });
    return registered;
}
} // namespace

Win32SystemEventHost::~Win32SystemEventHost() {
    destroy();
}

bool Win32SystemEventHost::create(MessageHandler handler) {
    if (hwnd_) {
        handler_ = std::move(handler);
        return true;
    }
    handler_ = std::move(handler);
    const HINSTANCE instance = GetModuleHandleW(nullptr);
    if (!ensureHostClassRegistered(instance, &Win32SystemEventHost::wndProc)) {
        return false;
    }
    // 必须为顶层窗口（父句柄 nullptr）而非 HWND_MESSAGE，以接收系统顶层广播（电源、关机、设备、主题、TaskbarCreated）。
    hwnd_ = CreateWindowExW(
        WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
        kSystemEventHostClass,
        L"XiaoJiAutoKeyEventHost",
        WS_POPUP,
        0, 0, 0, 0,
        nullptr,
        nullptr,
        instance,
        this);
    return hwnd_ != nullptr;
}

void Win32SystemEventHost::destroy() {
    if (hwnd_) {
        const HWND target = hwnd_;
        hwnd_ = nullptr;
        SetWindowLongPtrW(target, GWLP_USERDATA, 0);
        DestroyWindow(target);
    }
    handler_ = nullptr;
}

LRESULT CALLBACK Win32SystemEventHost::wndProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam) {
    if (message == WM_NCCREATE) {
        const auto* cs = reinterpret_cast<const CREATESTRUCTW*>(lParam);
        auto* self = static_cast<Win32SystemEventHost*>(cs ? cs->lpCreateParams : nullptr);
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(self));
        return DefWindowProcW(hwnd, message, wParam, lParam);
    }
    auto* self = reinterpret_cast<Win32SystemEventHost*>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
    if (self && self->handler_) {
        LRESULT customResult = 0;
        if (self->handler_(message, wParam, lParam, &customResult)) {
            return customResult;
        }
    }
    return DefWindowProcW(hwnd, message, wParam, lParam);
}
