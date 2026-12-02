#pragma once

#include "AppTypes.h"

#include <QObject>
#include <QString>
#include <QThreadPool>
#include <functional>
#include <optional>

class QMainWindow;
class SettingsPageModel;

class SettingsCoordinator : public QObject {
    Q_OBJECT

public:
    struct Context {
        SettingsPageModel* page = nullptr;
        AppConfig* config = nullptr;
        QMainWindow* window = nullptr;
        std::function<void()> saveConfig;
        std::function<void()> refreshFactionVisuals;
        std::function<void()> editHotkey;
        std::function<void()> applyGameGate;
    };

    explicit SettingsCoordinator(QObject* parent = nullptr);

    void bind(Context context);
    void setFaction(const QString& factionId);
    void refreshAutoStart();

private:
    void applyTheme(const QString& factionId, bool crispyTheme);
    void updateAutoStart(std::optional<bool> requested);
    Context context_;
    bool autoStartBusy_ = false;
    QThreadPool autoStartWorker_;
};
