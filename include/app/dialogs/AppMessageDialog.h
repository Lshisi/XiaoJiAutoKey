#pragma once
#include "dialogs/QmlDialog.h"
class AppMessageDialog : public QmlDialog {
    Q_OBJECT
public:
    enum class Kind { Warning, Information };
    AppMessageDialog(Kind kind, const QString& title, const QString& message,
        const QString& primaryButtonText = QString::fromWCharArray(L"确定"),
        const QString& secondaryButtonText = QString(), QObject* parent = nullptr);
    static void warning(QObject* parent, const QString& title, const QString& message);
    static void information(QObject* parent, const QString& title, const QString& message);
    static bool informationWithActions(QObject* parent, const QString& title, const QString& message,
        const QString& primaryButtonText, const QString& secondaryButtonText);
protected:
    void handleAction(const QString& action, const QVariant& value) override;
};
