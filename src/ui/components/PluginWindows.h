#pragma once

#include "core/plugins/PluginManifest.h"
#include <QObject>
#include <QPointer>
#include <QRect>
#include <QTimer>
#include <map>

class PluginPageContext;
class QQuickWindow;
class QScreen;

namespace Plugins {
class PluginWindows final : public QObject {
    Q_OBJECT
public:
    PluginWindows(Manifest manifest, PluginPageContext* api, QVariantMap saved, QObject* parent);
    ~PluginWindows() override;
    bool dispatch(const QString& operation, const QString& id, const QVariantMap& options = {});
    void flushState();
    void hideAll();
    void closeAll();
    bool hasOpenWindows() const { return !windows_.empty(); }
    bool hasVisibleModalWindow() const;
    bool hasVisibleFocusableWindow() const;
    QVariantList presentation() const;
    QVariantList screens() const;
    QString error() const { return error_; }

signals:
    void changed();
    void stateSaved(const QVariantMap& state);
    void windowClosed();

protected:
    bool eventFilter(QObject* watched, QEvent* event) override;

private:
    void close(const QString& id);
    void remember(const QString& id);
    void constrain(QQuickWindow* window, QRect geometry = {}, QScreen* screen = nullptr);
    void refreshScreens();
    void watchScreen(QScreen* screen);
    void updateAnchors();
    void hideMenusFor(const QString& ownerId);
    Manifest manifest_;
    PluginPageContext* api_;
    QVariantMap saved_;
    std::map<QString, QQuickWindow*> windows_;
    QTimer saveTimer_;
    QString error_;
    bool stateDirty_ = false;
    bool closing_ = false;
    bool constraining_ = false;
    bool movingAnchors_ = false;
};
}
