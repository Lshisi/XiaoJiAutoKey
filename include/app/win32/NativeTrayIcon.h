#pragma once

#include <QIcon>
#include <QObject>
#include <QPoint>
#include <QString>
#include <Windows.h>

class NativeTrayIcon final : public QObject {
    Q_OBJECT
public:
    static constexpr UINT kTrayCallbackMessage = WM_APP + 0x41;

    explicit NativeTrayIcon(QObject* parent = nullptr);
    ~NativeTrayIcon() override;

    void attachHostWindow(HWND hostHwnd);
    void setIcon(const QIcon& icon);
    void setToolTip(const QString& tip);
    void show();
    void hide();
    [[nodiscard]] bool isVisible() const noexcept { return added_; }
    void showMessage(const QString& title, const QString& message);
    bool handleNativeMessage(UINT message, WPARAM wParam, LPARAM lParam);

signals:
    void doubleClicked();
    void contextMenuRequested(const QPoint& globalPos);

private:
    bool addOrModify(bool modify);
    void rebuildNativeIcon();
    void destroyNativeIcon();

    HWND hostHwnd_ = nullptr;
    UINT taskbarCreatedMsg_ = 0;
    QIcon icon_;
    QString toolTip_;
    HICON hicon_ = nullptr;
    bool added_ = false;
    bool wantVisible_ = false;
};
