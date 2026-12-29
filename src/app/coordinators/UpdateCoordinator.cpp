#include "coordinators/UpdateCoordinator.h"
#include "core/ReleaseVersion.h"

#include "dialogs/AppMessageDialog.h"
#include "dialogs/UpdateDialog.h"
#include "ui/models/AboutPageModel.h"
#include "ui/models/KeyPageModel.h"

#include <QDesktopServices>
#include <QUrl>

UpdateCoordinator::UpdateCoordinator(QObject* parent) : QObject(parent) {
    backgroundTimer_.setInterval(6 * 60 * 60 * 1000);
    connect(&backgroundTimer_, &QTimer::timeout, this, [this] { requestCheck(false); });
}

void UpdateCoordinator::bind(Context context) {
    context_ = std::move(context);
    if (!context_.aboutPage || !context_.keyPage || !context_.updateService) {
        return;
    }

    connect(context_.aboutPage, &AboutPageModel::checkUpdateRequested, this, [this]() {
        requestCheck(true);
    });

    // 「下载并安装」/「立即重启更新」：打开更新弹窗，细节都在弹窗里完成。
    connect(context_.aboutPage, &AboutPageModel::updateActionRequested, this, [this]() {
        openUpdateDialog();
    });

    connect(context_.updateService, &UpdateService::checkFinished, this, &UpdateCoordinator::handleCheckFinished);

    connect(context_.updateService, &UpdateService::downloadProgress, this,
        [this](qint64 received, qint64 total) {
            if (updateDialog_) {
                updateDialog_->setDownloadProgress(received, total);
            }
        });

    connect(context_.updateService, &UpdateService::stageFinished, this,
        [this](bool ok, const QString& message, const QString& stagingDir) {
            if (ok) {
                stagedDir_ = stagingDir;
                context_.aboutPage->setUpdateStaged();
                if (updateDialog_) {
                    updateDialog_->setStagedReady();
                }
            } else {
                stagedDir_.clear();
                if (updateDialog_) {
                    updateDialog_->setDownloadError(message);
                } else {
                    AppMessageDialog::warning(context_.parent,
                        QString::fromWCharArray(L"\u66f4\u65b0\u5931\u8d25"), message);
                }
            }
        });

    connect(context_.keyPage, &KeyPageModel::updateBadgeClicked, this, [this]() {
        if (context_.navigateToAbout) {
            context_.navigateToAbout();
        }
    });
}

void UpdateCoordinator::startBackgroundChecks() {
    backgroundTimer_.start();
    refreshBackgroundChecks();
}

void UpdateCoordinator::refreshBackgroundChecks() {
    if (context_.config && context_.config->automaticUpdateChecks)
        QTimer::singleShot(2000, this, [this] { requestCheck(false); });
}

void UpdateCoordinator::releaseChannelChanged() {
    if (!context_.config || !context_.aboutPage || !stagedDir_.isEmpty()) return;
    if (!context_.config->pluginReleaseCandidates && !latestKnownVersion_.isEmpty()
        && !ReleaseVersion::stable(latestKnownVersion_)) {
        latestKnownVersion_.clear();
        pendingRelease_ = {};
        context_.config->latestKnownVersion.clear();
        if (context_.saveConfig) context_.saveConfig();
        if (context_.keyPage) context_.keyPage->setUpdateBadge(QString());
        if (!manualCheck_) context_.aboutPage->setUpdateIdle();
    }
    if (!checking_) refreshBackgroundChecks();
}

void UpdateCoordinator::requestCheck(bool manual) {
    if (!context_.updateService || !context_.aboutPage || !context_.config
        || (!manual && !context_.config->automaticUpdateChecks) || !stagedDir_.isEmpty()) return;
    if (checking_) {
        if (manual) { manualCheck_ = true; context_.aboutPage->setChecking(); }
        return;
    }
    if (context_.updateService->isBusy()) return;
    checking_ = true;
    manualCheck_ = manual;
    if (manual) context_.aboutPage->setChecking();
    checkingRc_ = context_.config->pluginReleaseCandidates;
    context_.updateService->checkForUpdate(checkingRc_);
}

void UpdateCoordinator::restoreBadgeFromConfig() {
    latestKnownVersion_.clear();
    pendingRelease_ = {};
    if (!context_.config || !context_.keyPage) {
        return;
    }
    const QString stored = QString::fromStdString(context_.config->latestKnownVersion);
    if (!stored.isEmpty() &&
        UpdateService::isVersionNewer(stored, QString::fromLatin1(APP_VERSION), context_.config->pluginReleaseCandidates)) {
        latestKnownVersion_ = stored;
        context_.keyPage->setUpdateBadge(stored);
    } else {
        context_.keyPage->setUpdateBadge(QString());
    }
}

void UpdateCoordinator::handleCheckFinished(bool ok, const QString& message, const AppUpdateRelease& release) {
    const bool manual = manualCheck_;
    checking_ = false;
    manualCheck_ = false;
    if (context_.config && checkingRc_ != context_.config->pluginReleaseCandidates) {
        // Ignore the previous channel's response, including any error or empty result.
        QTimer::singleShot(0, this, [this, manual] { requestCheck(manual); });
        return;
    }
    if (!ok) {
        if (!latestKnownVersion_.isEmpty()) context_.aboutPage->setUpdateAvailable(latestKnownVersion_, !pendingRelease_.assetUrls.isEmpty());
        else context_.aboutPage->setUpdateIdle();
        if (manual) AppMessageDialog::warning(context_.parent, tr("检查更新失败"), message);
        return;
    }
    if (release.version.isEmpty()) {
        latestKnownVersion_.clear();
        pendingRelease_ = {};
        if (context_.config && !context_.config->latestKnownVersion.empty()) {
            context_.config->latestKnownVersion.clear();
            if (context_.saveConfig) {
                context_.saveConfig();
            }
        }
        if (context_.keyPage) {
            context_.keyPage->setUpdateBadge(QString());
        }
        if (manual) context_.aboutPage->setNoUpdate();
        else context_.aboutPage->setUpdateIdle();
        return;
    }

    latestKnownVersion_ = release.version;
    pendingRelease_ = release;
    if (context_.config) {
        context_.config->latestKnownVersion = latestKnownVersion_.toStdString();
        if (context_.saveConfig) {
            context_.saveConfig();
        }
    }
    if (context_.keyPage) {
        context_.keyPage->setUpdateBadge(latestKnownVersion_);
    }
    context_.aboutPage->setUpdateAvailable(latestKnownVersion_, !pendingRelease_.assetUrls.isEmpty());
    // Discovery only updates the badge, about page, and island notice. Opening
    // the update dialog, downloading and restarting require user actions.
    if (context_.notifyUpdateAvailable && latestKnownVersion_ != lastNotifiedVersion_) {
        lastNotifiedVersion_ = latestKnownVersion_;
        context_.notifyUpdateAvailable(latestKnownVersion_);
    }
}

void UpdateCoordinator::openUpdateDialog() {
    if (latestKnownVersion_.isEmpty()) {
        return;
    }
    if (updateDialog_) {
        updateDialog_->raise();
        updateDialog_->activateWindow();
        return;
    }

    const auto release = pendingRelease_;
    auto* dialog = new UpdateDialog(latestKnownVersion_, release.notes,
        !release.assetUrls.isEmpty(), context_.parent);
    updateDialog_ = dialog;
    if (!stagedDir_.isEmpty()) {
        dialog->setStagedReady();
    }

    connect(dialog, &UpdateDialog::confirmRequested, this, [this, dialog, release]() {
        if (release.assetUrls.isEmpty()) {
            // 从本地配置恢复版本提示时，还没有经过本次联网验证的附件。
            QDesktopServices::openUrl(QUrl(UpdateService::releasePageUrl()));
            dialog->reject();
            return;
        }
        context_.aboutPage->setUpdateBusy();
        dialog->beginDownload();
        context_.updateService->downloadAndStageUpdate(release, context_.config->pluginReleaseCandidates);
    });

    connect(dialog, &UpdateDialog::restartRequested, this, [this]() {
        if (stagedDir_.isEmpty()) {
            return;
        }
        if (context_.applyStagedUpdate) {
            context_.applyStagedUpdate(stagedDir_);
        }
    });

    connect(dialog, &QmlDialog::finished, this, [this]() {
        // 弹窗关闭后，关于页按钮反映当前进度：已就绪 → 立即重启更新，
        // 否则回到「下载并安装」，点一下就能重新打开弹窗。
        if (stagedDir_.isEmpty()) {
            if (!latestKnownVersion_.isEmpty()) {
                context_.aboutPage->setUpdateAvailable(latestKnownVersion_,
                    !pendingRelease_.assetUrls.isEmpty());
            } else {
                context_.aboutPage->setUpdateIdle();
            }
        } else {
            context_.aboutPage->setUpdateStaged();
        }
    });

    dialog->exec();
    dialog->deleteLater();
    if (updateDialog_ == dialog) {
        updateDialog_ = nullptr;
    }
}
