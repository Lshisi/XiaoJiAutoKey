#pragma once

#include <QString>
#include <QStringList>
#include <functional>
#include <guiddef.h>

// Windows toast notifications for a portable (non-MSIX) desktop app.
// Windows only accepts toasts from such an app once it owns a Start Menu
// shortcut carrying an AppUserModelID, and only activates clicks through a
// COM INotificationActivationCallback registered under HKCU. Both are created
// on first use and can be removed again from the settings page.
class ToastService {
public:
    static constexpr wchar_t kAppUserModelId[] = L"XiaoJiAutoKey.Desktop";
    static constexpr wchar_t kActivateArgument[] = L"-ToastActivated";
    // {7B3E5C1A-4D6F-4E2B-9A8C-1F0E3D5B7C92}
    static constexpr GUID kActivatorClsid{0x7b3e5c1a, 0x4d6f, 0x4e2b, {0x9a, 0x8c, 0x1f, 0x0e, 0x3d, 0x5b, 0x7c, 0x92}};

    // Starts accepting toast activations in this process. `activated` runs on
    // the Qt GUI thread with the toast's launch argument; when this process was
    // started by a toast click (command line carries kActivateArgument) the
    // pending activation is delivered through the same callback.
    static void registerActivator(std::function<void(const QString&)> activated);
    static void unregisterActivator();

    // True when the command line says Windows launched this process to deliver a toast click.
    static bool launchedForActivation(const QStringList& arguments);
    // The argument Windows passes for a toast click; `-ToastActivated` with no payload means the app was not running and should just surface.
    static QString activationFromArguments(const QStringList& arguments);

    // System-level switches that would silence every toast, as user-readable text. Empty when toasts can be shown.
    static QString blockedReason();

    // Creates or repairs the shortcut and registry entries. Returns false (and leaves the
    // caller on the tray fallback) when they cannot be written.
    static bool ensureRegistration(QString* error = nullptr);
    static void removeRegistration();
    static bool isRegistered();

    // Shows a toast; `activation` is handed to the activator callback when the user clicks it.
    static bool show(const QString& title, const QString& message, const QString& activation, QString* error = nullptr);
};
