#pragma once

#include <QQuickWindow>
#include <QVariantMap>
#include <functional>

class QQmlComponent;
class QQmlContext;
class QQmlEngine;
class QQuickItem;

class QmlDialog : public QQuickWindow {
    Q_OBJECT
    Q_PROPERTY(QVariantMap dialogState READ dialogState NOTIFY dialogStateChanged)
    Q_PROPERTY(QVariantMap theme READ theme NOTIFY themeChanged)

public:
    enum DialogCode {
        Rejected = 0,
        Accepted = 1,
    };

    explicit QmlDialog(QObject* parent = nullptr);
    ~QmlDialog() override;

    static QQmlEngine* sharedEngine();
    static void notifySharedThemeChanged();
    static void setHostWindowProvider(std::function<QQuickWindow*()> provider);
    static QQuickWindow* hostWindow();

    QWindow* ownerAnchorWindow() const;
    QWindow* windowHandle() { return this; }

    void setWindowTitle(const QString& title) { setTitle(title); }
    QString windowTitle() const { return title(); }
    void setWindowFlag(Qt::WindowType flag, bool on = true) { setFlag(flag, on); }
    void setWindowModality(Qt::WindowModality modality) { setModality(modality); }
    void setModal(bool modal) { setModality(modal ? Qt::ApplicationModal : Qt::NonModal); }
    bool isModal() const { return modality() != Qt::NonModal; }
    void setDeleteOnClose(bool enable) { deleteOnClose_ = enable; }
    void activateWindow() { requestActivate(); }
    void move(const QPoint& pos) { setPosition(pos); }

    int result() const noexcept { return result_; }
    void setResult(int r) noexcept { result_ = r; }
    void open();
    int exec();

    QVariantMap dialogState() const { return state_; }
    QVariantMap theme() const;
    void refreshVisuals();
    Q_INVOKABLE void dispatch(const QString& action, const QVariant& value = {});
    Q_INVOKABLE void edit(const QString& field, const QVariant& value);
    Q_INVOKABLE void startWindowMove();
    Q_INVOKABLE void startWindowResize(int edges);
    Q_INVOKABLE void setContentIncubating(bool active);

public slots:
    virtual void accept();
    virtual void reject();
    virtual void done(int r);

signals:
    void dialogStateChanged();
    void themeChanged();
    void finished(int result);
    void accepted();
    void rejected();

protected:
    static QVariantMap button(const QString& id, const QString& text, bool primary = true, bool danger = false);
    void present(const QString& page, QVariantMap state, const QSize& size, bool fitContent = false, bool fitWidth = false);
    void setValue(const QString& key, const QVariant& value);
    QVariant value(const QString& key) const { return state_.value(key); }
    virtual void handleAction(const QString& action, const QVariant& value);
    virtual void editField(const QString& field, const QVariant& value);
    void showEvent(QShowEvent* event) override;
    void resizeEvent(QResizeEvent* event) override;
    void keyPressEvent(QKeyEvent* event) override;
    bool event(QEvent* event) override;

private slots:
    void fitToContent();

private:
    void syncRootItemSize();

    QQmlContext* dialogContext_ = nullptr;
    QQmlComponent* dialogComponent_ = nullptr;
    QQuickItem* rootItem_ = nullptr;
    QVariantMap state_;
    int result_ = Rejected;
    bool fitContent_ = false;
    bool fitWidth_ = false;
    bool deleteOnClose_ = false;
    bool centeredOnce_ = false;
};
