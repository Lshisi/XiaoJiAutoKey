#pragma once

#include <QPoint>
#include <QQuickWindow>
#include <QVariantMap>
#include <optional>

class QQmlComponent;
class QQmlContext;
class QQuickItem;

class ScreenPointPicker : public QQuickWindow {
    Q_OBJECT
    Q_PROPERTY(QVariantMap hintState READ hintState NOTIFY hintChanged)
public:
    explicit ScreenPointPicker(QWindow* parent = nullptr);
    ~ScreenPointPicker() override;

    QPoint pickedPos() const noexcept { return pickedPos_; }
    QVariantMap hintState() const { return hintState_; }
    bool exec();
    static std::optional<QPoint> pick(QObject* host);

signals:
    void hintChanged();
    void finished(bool accepted);

protected:
    void showEvent(QShowEvent* event) override;
    void resizeEvent(QResizeEvent* event) override;
    void mouseMoveEvent(QMouseEvent* event) override;
    void mousePressEvent(QMouseEvent* event) override;
    void keyPressEvent(QKeyEvent* event) override;
    bool event(QEvent* event) override;

private:
    void finish(bool accepted);
    void refreshHint();

    QQmlContext* pickerContext_ = nullptr;
    QQmlComponent* pickerComponent_ = nullptr;
    QQuickItem* rootItem_ = nullptr;
    QVariantMap hintState_;
    QPoint pickedPos_;
    bool accepted_ = false;
};
