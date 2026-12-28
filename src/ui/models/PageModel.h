#pragma once

#include <QObject>
#include <QVariantMap>

class PageModel : public QObject {
    Q_OBJECT
    Q_PROPERTY(QVariantMap state READ state NOTIFY stateChanged)
    Q_PROPERTY(bool running READ running NOTIFY runningChanged)
    Q_PROPERTY(QVariantMap overviewRuntime READ overviewRuntime NOTIFY overviewRuntimeChanged)

public:
    explicit PageModel(QObject* parent = nullptr) : QObject(parent) {}
    QVariantMap state() const { return state_; }
    bool running() const { return state_.value(QStringLiteral("running")).toBool(); }
    QVariantMap overviewRuntime() const { return state_.value(QStringLiteral("overviewRuntime")).toMap(); }

signals:
    void stateChanged();
    void runningChanged();
    void overviewRuntimeChanged();

protected:
    void setValue(const QString& name, const QVariant& value) {
        const bool runningDiff = (name == QStringLiteral("running"))
            && (!state_.contains(name) || state_.value(name).toBool() != value.toBool());
        const bool overviewDiff = (name == QStringLiteral("overviewRuntime"))
            && (!state_.contains(name) || state_.value(name) != value);
        state_.insert(name, value);
        if (runningDiff) emit runningChanged();
        if (overviewDiff) emit overviewRuntimeChanged();
        emit stateChanged();
    }
    void setValueIfChanged(const QString& name, const QVariant& value) {
        if (state_.contains(name) && state_.value(name) == value) return;
        setValue(name, value);
    }
    void setOverviewRuntimeValue(const QVariantMap& value) {
        const QString key = QStringLiteral("overviewRuntime");
        if (state_.contains(key) && state_.value(key).toMap() == value) return;
        state_.insert(key, value);
        emit overviewRuntimeChanged();
    }
    QVariantMap state_;
};
