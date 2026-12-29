#include "PreviewController.h"

#include <QTimer>

void PreviewController::syncPreviewOverlay() {
    bool available = false;
    for (const auto& item : previewPlugins_) {
        const auto row = item.toMap();
        if (row.value("id").toString() == QStringLiteral("xiaoji.page.overlay"))
            available = row.value("installed", true).toBool() && row.value("enabled").toBool() && !row.value("blocked").toBool();
    }
    if (!available) {
        notificationCenter_.clearStudioOverride();
        notificationCenter_.clearAll();
        notificationCenter_.setDefaultTransientDurationMs(OverlayNotificationCenter::kDefaultTransientDurationMs);
        pluginCenter_.withdrawPluginUi(overlayContext_.pluginId());
        if (overlayRuntime_) {
            disconnect(overlayRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
            overlayRuntime_->shutdown(QStringLiteral("disabled")); overlayRuntime_.reset();
        }
        overlayContext_.deactivate();
        overlayContext_.releaseQmlEngine();
        return;
    }
    if (overlayRuntime_) return;
    overlayContext_.activate();
    if (overlayContext_.settings().isEmpty()) overlayContext_.setSettings({{"showRepeat", false}, {"showMacro", false},
        {"repeatHotkey", true}, {"repeatIndependent", true}, {"repeatHold", true}, {"repeatToggle", true},
        {"repeatLongPress", true}, {"repeatSequence", true}, {"repeatSequenceHotkey", true}, {"repeatPauseKeys", true},
        {"macroHotkey", true}, {"macroTriggerMode", true}, {"macroLoopCount", true}, {"macroCurrentStep", true}, {"macroPauseKeys", true}});
    Plugins::Manifest manifest;
    QString error;
    if (!Plugins::readManifest(QStringLiteral(":/plugin-examples/overlay/plugin.json"), &manifest, &error)) {
        overlayContext_.setRuntime({{"status", "error"}, {"backgroundRunning", false}, {"error", error}});
        return;
    }
    overlayRuntime_ = std::make_unique<Plugins::PluginRuntime>(manifest, &overlayContext_, previewOverlayWindowState_, this);
    connect(overlayRuntime_.get(), &Plugins::PluginRuntime::changed, this, &PreviewController::refreshPreviewPlugins);
    connect(overlayRuntime_.get(), &Plugins::PluginRuntime::windowStateSaved, this, [this](const QVariantMap& state) { previewOverlayWindowState_ = state; });
    QTimer::singleShot(0, overlayRuntime_.get(), [this] { if (overlayRuntime_) overlayRuntime_->startBackground(QStringLiteral("enabled")); });
}
