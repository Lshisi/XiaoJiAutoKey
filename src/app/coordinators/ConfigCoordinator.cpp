#include "coordinators/ConfigCoordinator.h"

#include "config/ConfigNormalizer.h"
#include "dialogs/AppMessageDialog.h"

namespace {
class ExitSaveDialog final : public QmlDialog {
public:
    enum { Discard = 2 };

    // 共用消息页，关闭窗口和 Esc 均取消退出，只有显式点击才放弃修改。
    ExitSaveDialog(QWidget* parent, const QString& error) : QmlDialog(parent) {
        setWindowTitle(tr("保存配置失败"));
        setWindowFlag(Qt::WindowStaysOnTopHint, true);
        setWindowModality(Qt::ApplicationModal);
        present("DialogMessage.qml", {{"message", error + tr("。放弃修改将丢失尚未保存的设置。")}, {"warning", true},
            {"actions", QVariantList{button("retry", tr("重试")), button("cancel", tr("取消退出"), false),
                button("discard", tr("放弃修改并退出"), false, true)}}}, QSize(480, 180), true);
    }

    // 重试交回协调器执行，避免在弹窗内递归发起保存。
    void handleAction(const QString& action, const QVariant& argument) override {
        if (action == "retry") accept();
        else if (action == "discard") done(Discard);
        else QmlDialog::handleAction(action, argument);
    }
};
}

ConfigCoordinator::ConfigCoordinator(std::filesystem::path configPath, QObject* parent)
    : QObject(parent),
      store_(std::move(configPath)) {}

void ConfigCoordinator::bind(Context context) {
    context_ = std::move(context);
}

void ConfigCoordinator::load() {
    if (!context_.config) return;

    *context_.config = store_.Load();
    ConfigNormalizer::normalize(*context_.config);
    if (context_.refreshHookState) context_.refreshHookState();
}

// 用户放弃修改后，退出清理阶段的插件窗口状态通知也不得再次写入配置。
bool ConfigCoordinator::save(bool showError, std::uint32_t lockTimeoutMs, QString* failure) {
    if (!context_.config || discardOnExit_) return false;
    if (context_.beforeSave) context_.beforeSave();

    std::wstring error;
    if (!store_.Save(*context_.config, error, lockTimeoutMs)) {
        if (failure) *failure = QString::fromStdWString(error);
        if (showError) {
            AppMessageDialog::warning(context_.parent, QString::fromWCharArray(L"\u4fdd\u5b58\u914d\u7f6e\u5931\u8d25"), QString::fromStdWString(error));
        }
        return false;
    } else if (context_.saved) {
        context_.saved();
    }
    return true;
}

// 正常退出可重试或取消，不让失败的保存直接关闭宿主。
bool ConfigCoordinator::saveForExit() {
    if (!context_.config) return false;
    QString failure;
    while (!save(false, 30000, &failure)) {
        ExitSaveDialog dialog(context_.parent, failure);
        const int choice = dialog.exec();
        if (choice == QDialog::Accepted) continue;
        discardOnExit_ = choice == ExitSaveDialog::Discard;
        return discardOnExit_;
    }
    return true;
}

const std::filesystem::path& ConfigCoordinator::configPath() const noexcept {
    return store_.GetPath();
}
