#pragma once

#include "AppTypes.h"

#include <QObject>
#include <QString>
#include <QThreadPool>
#include <functional>
#include <optional>

class SettingsPageModel;

class SettingsCoordinator : public QObject {
    Q_OBJECT

public:
    struct Context {
        SettingsPageModel* page = nullptr;
        AppConfig* config = nullptr;
        QObject* window = nullptr;
        std::function<void()> saveConfig;
        std::function<void()> refreshFactionVisuals;
        std::function<void()> editHotkey;
        std::function<void()> applyGameGate;
        // Sends a sample notification; returns the user-readable failure reason, or empty on success.
        std::function<QString()> sendTestNotification;
        std::function<void()> restartApp;
        std::function<void(bool)> applyAutoSwitchFactionTheme;
    };

    explicit SettingsCoordinator(QObject* parent = nullptr);

    void bind(Context context);
    void setFaction(const QString& factionId);
    void refreshAutoStart();
    // Re-reads the Windows toast switches and the shortcut/activator registration.
    void refreshNotification();

private:
    void applyTheme(const QString& factionId, bool crispyTheme);
    void updateAutoStart(std::optional<bool> requested);
    Context context_;
    bool autoStartBusy_ = false;
    QThreadPool autoStartWorker_;
};
