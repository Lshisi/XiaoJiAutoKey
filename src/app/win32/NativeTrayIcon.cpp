#include "win32/NativeTrayIcon.h"

#include <QCursor>
#include <QImage>
#include <Shellapi.h>
#include <algorithm>
#include <cstring>

namespace {
constexpr UINT kTrayIconId = 1;

HICON createHIconFromQIcon(const QIcon& icon) {
    if (icon.isNull()) return nullptr;
    const int cx = std::max(16, GetSystemMetrics(SM_CXSMICON));
    const int cy = std::max(16, GetSystemMetrics(SM_CYSMICON));
    const QImage img = icon.pixmap(QSize(cx, cy)).toImage().convertToFormat(QImage::Format_ARGB32);
    if (img.isNull()) return nullptr;

    BITMAPV5HEADER bi{};
    bi.bV5Size = sizeof(bi);
    bi.bV5Width = img.width();
    bi.bV5Height = -img.height();
    bi.bV5Planes = 1;
    bi.bV5BitCount = 32;
    bi.bV5Compression = BI_BITFIELDS;
    bi.bV5RedMask = 0x00FF0000;
    bi.bV5GreenMask = 0x0000FF00;
    bi.bV5BlueMask = 0x000000FF;
    bi.bV5AlphaMask = 0xFF000000;

    HDC dc = GetDC(nullptr);
    void* bits = nullptr;
    HBITMAP colorBmp = CreateDIBSection(dc, reinterpret_cast<BITMAPINFO*>(&bi), DIB_RGB_COLORS, &bits, nullptr, 0);
    ReleaseDC(nullptr, dc);
    if (!colorBmp || !bits) {
        if (colorBmp) DeleteObject(colorBmp);
        return nullptr;
    }

    const size_t rowBytes = static_cast<size_t>(img.width()) * 4;
    for (int y = 0; y < img.height(); ++y) {
        std::memcpy(static_cast<unsigned char*>(bits) + static_cast<size_t>(y) * rowBytes, img.constScanLine(y), rowBytes);
    }

    HBITMAP maskBmp = CreateBitmap(img.width(), img.height(), 1, 1, nullptr);
    if (!maskBmp) {
        DeleteObject(colorBmp);
        return nullptr;
    }

    ICONINFO ii{};
    ii.fIcon = TRUE;
    ii.hbmMask = maskBmp;
    ii.hbmColor = colorBmp;
    HICON result = CreateIconIndirect(&ii);
    DeleteObject(maskBmp);
    DeleteObject(colorBmp);
    return result;
}
} // namespace

NativeTrayIcon::NativeTrayIcon(QObject* parent)
    : QObject(parent),
      taskbarCreatedMsg_(RegisterWindowMessageW(L"TaskbarCreated")),
      toolTip_(QStringLiteral("小叽按键")) {}

NativeTrayIcon::~NativeTrayIcon() {
    hide();
    destroyNativeIcon();
}

void NativeTrayIcon::attachHostWindow(HWND hostHwnd) {
    if (hostHwnd_ == hostHwnd) return;
    if (added_) hide();
    hostHwnd_ = hostHwnd;
    if (wantVisible_ && hostHwnd_) show();
}

void NativeTrayIcon::setIcon(const QIcon& icon) {
    icon_ = icon;
    rebuildNativeIcon();
    if (added_) addOrModify(true);
}

void NativeTrayIcon::setToolTip(const QString& tip) {
    if (toolTip_ == tip) return;
    toolTip_ = tip;
    if (added_) addOrModify(true);
}

void NativeTrayIcon::show() {
    wantVisible_ = true;
    if (!hostHwnd_) return;
    if (!hicon_) rebuildNativeIcon();
    if (!added_) {
        added_ = addOrModify(false);
    } else {
        addOrModify(true);
    }
}

void NativeTrayIcon::hide() {
    wantVisible_ = false;
    if (!added_ || !hostHwnd_) {
        added_ = false;
        return;
    }
    NOTIFYICONDATAW nid{};
    nid.cbSize = sizeof(nid);
    nid.hWnd = hostHwnd_;
    nid.uID = kTrayIconId;
    Shell_NotifyIconW(NIM_DELETE, &nid);
    added_ = false;
}

void NativeTrayIcon::showMessage(const QString& title, const QString& message) {
    if (!hostHwnd_) return;
    if (!added_) show();
    if (!added_) return;

    NOTIFYICONDATAW nid{};
    nid.cbSize = sizeof(nid);
    nid.hWnd = hostHwnd_;
    nid.uID = kTrayIconId;
    nid.uFlags = NIF_INFO;
    nid.dwInfoFlags = NIIF_INFO;
    const std::wstring wTitle = title.left(63).toStdWString();
    const std::wstring wMsg = message.left(255).toStdWString();
    wcsncpy_s(nid.szInfoTitle, wTitle.c_str(), _TRUNCATE);
    wcsncpy_s(nid.szInfo, wMsg.c_str(), _TRUNCATE);
    Shell_NotifyIconW(NIM_MODIFY, &nid);
}

bool NativeTrayIcon::handleNativeMessage(UINT message, WPARAM /*wParam*/, LPARAM lParam) {
    if (taskbarCreatedMsg_ != 0 && message == taskbarCreatedMsg_) {
        added_ = false;
        if (wantVisible_ && hostHwnd_) {
            rebuildNativeIcon();
            added_ = addOrModify(false);
        }
        return false;
    }
    if (message != kTrayCallbackMessage) return false;

    const UINT event = LOWORD(lParam);
    if (event == WM_LBUTTONDBLCLK) {
        emit doubleClicked();
        return true;
    }
    if (event == WM_RBUTTONUP || event == WM_CONTEXTMENU) {
        emit contextMenuRequested(QCursor::pos());
        return true;
    }
    return false;
}

bool NativeTrayIcon::addOrModify(bool modify) {
    if (!hostHwnd_ || !hicon_) return false;
    NOTIFYICONDATAW nid{};
    nid.cbSize = sizeof(nid);
    nid.hWnd = hostHwnd_;
    nid.uID = kTrayIconId;
    nid.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
    nid.uCallbackMessage = kTrayCallbackMessage;
    nid.hIcon = hicon_;
    const std::wstring tip = toolTip_.left(127).toStdWString();
    wcsncpy_s(nid.szTip, tip.c_str(), _TRUNCATE);
    return Shell_NotifyIconW(modify ? NIM_MODIFY : NIM_ADD, &nid) != FALSE;
}

void NativeTrayIcon::rebuildNativeIcon() {
    HICON next = createHIconFromQIcon(icon_);
    if (!next) return;
    destroyNativeIcon();
    hicon_ = next;
}

void NativeTrayIcon::destroyNativeIcon() {
    if (hicon_) {
        DestroyIcon(hicon_);
        hicon_ = nullptr;
    }
}
