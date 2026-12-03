#include "PluginPageStack.h"
#include "PluginQml.h"
#include "ui/models/PluginCenterModel.h"
#include <QCoreApplication>
#include <QDebug>
#include <QQmlIncubator>
#include <QQuickWindow>
#include <QTimer>
#include <memory>
#include <utility>

namespace {
const auto warmupEvent = static_cast<QEvent::Type>(QEvent::registerEventType());

// Each isolated engine needs its own controller, including for nested async Loaders.
class PageIncubationController : public QQmlIncubationController {
public:
    PageIncubationController() {
        timer_.setInterval(8);
        QObject::connect(&timer_, &QTimer::timeout, &timer_, [this] { incubateFor(foreground_ ? 12 : 2); });
    }
    void setForeground(bool foreground) {
        if (foreground_ == foreground) return;
        foreground_ = foreground;
        timer_.setInterval(foreground_ ? 1 : 8);
    }
protected:
    void incubatingObjectCountChanged(int count) override {
        if (count == 0) timer_.stop();
        else if (!timer_.isActive()) timer_.start();
    }
private:
    QTimer timer_;
    bool foreground_ = false;
};
}

class PluginPageStack::Page final : public QQuickItem, private QQmlIncubator {
public:
    enum Stage { Fresh, Checking, Compiling, Prepared, Creating, Displayable, Failed };

    Page(PluginPageStack* stack, const QVariantMap& descriptor, PluginPageContext* context)
        : QQuickItem(stack), QQmlIncubator(Asynchronous), id(descriptor.value("id").toString()),
          source(descriptor.value("source").toUrl()), version(descriptor.value("version").toString()),
          api(context), stack_(stack) {
        setFlag(ItemIsFocusScope);
        setOpacity(0);
    }
    ~Page() override { releaseContent(); }

    void setSelected(bool selected) {
        controller_.setForeground(selected);
        if (selected) setSize(stack_->size());
        setVisible(selected);
        setEnabled(selected && stage == Displayable);
    }
    void request(bool open) {
        if (open) {
            requested_ = true;
            controller_.setForeground(true);
        }
        if (stage != Fresh && !(open && stage == Prepared)) return;
        changeStage(Checking);
        // Allow navigation and registration changes to settle before starting work.
        QTimer::singleShot(0, this, [this] {
            if (!api || !api->active()) { fail(tr("插件页面已不可用。")); return; }
            if (source.isEmpty() || (!source.isLocalFile() && source.scheme() != QStringLiteral("qrc"))) {
                fail(tr("插件页面必须来自已安装的本地文件。"));
                return;
            }
            stack_->model_->verifyPage(id, this, [this](const QString& result) {
                if (!result.isEmpty()) { fail(result); return; }
                if (component_) createPage(); // Rechecked the warmed package at its first opening.
                else compile();
            });
        });
    }

    const QString id;
    const QUrl source;
    const QString version;
    const QPointer<PluginPageContext> api;
    Stage stage = Fresh;
    QString error;
protected:
    void geometryChange(const QRectF& now, const QRectF& before) override {
        QQuickItem::geometryChange(now, before);
        if (auto* item = qobject_cast<QQuickItem*>(root_.data())) item->setSize(now.size());
    }
    void setInitialState(QObject* object) override {
        root_ = object;
        object->setParent(this);
        if (auto* item = qobject_cast<QQuickItem*>(object)) {
            item->setParentItem(this);
            item->setSize(size());
        }
    }
    void statusChanged(QQmlIncubator::Status status) override {
        if (status == QQmlIncubator::Ready && qobject_cast<QQuickItem*>(object())) {
            setOpacity(1);
            setEnabled(id == stack_->currentPage());
            changeStage(Displayable);
        } else if (status == QQmlIncubator::Error || status == QQmlIncubator::Ready) {
            QStringList messages;
            for (const auto& entry : errors()) messages.append(entry.toString());
            fail(messages.isEmpty() ? tr("插件页面根对象必须是可显示的 Item。") : messages.join(QLatin1Char('\n')));
        }
    }
private:
    void changeStage(Stage next) {
        stage = next;
        stack_->pageChanged(id);
    }
    void fail(const QString& message) {
        error = message;
        qWarning().noquote() << "plugin page:" << id << message;
        // Compilation/incubation may still be unwinding its status callback.
        QTimer::singleShot(0, this, &Page::releaseContent);
        changeStage(Failed);
    }
    void releaseContent() {
        clear();
        delete root_.data();
        component_ = nullptr;
        engine_.reset();
    }
    void compile() {
        changeStage(Compiling);
        engine_ = std::make_unique<QQmlEngine>();
        Plugins::configureQmlEngine(engine_.get(), api);
        engine_->setIncubationController(&controller_);
        component_ = new QQmlComponent(engine_.get(), engine_.get());
        connect(component_, &QQmlComponent::statusChanged, this, [this, opening = requested_](QQmlComponent::Status status) {
            if (status == QQmlComponent::Error) fail(component_->errorString());
            else if (status == QQmlComponent::Ready) {
                if (opening) createPage();
                else {
                    changeStage(Prepared);
                    if (requested_) request(true);
                }
            }
        });
        component_->loadUrl(source, QQmlComponent::Asynchronous);
    }
    void createPage() {
        changeStage(Creating);
        setInitialProperties({{QStringLiteral("pluginApi"), QVariant::fromValue<QObject*>(api.data())}});
        component_->create(*this, engine_->rootContext());
    }
    PluginPageStack* stack_;
    PageIncubationController controller_;
    std::unique_ptr<QQmlEngine> engine_;
    QQmlComponent* component_ = nullptr;
    QPointer<QObject> root_;
    bool requested_ = false;
};

PluginPageStack::PluginPageStack(QQuickItem* parent) : QQuickItem(parent) {
    const auto awaitFirstFrame = [this](QQuickWindow* window) {
        disconnect(firstFrame_);
        if (!window || rendered_) return;
        // QQuickWidget renders offscreen. afterRendering works there as well as in the preview window.
        firstFrame_ = connect(window, &QQuickWindow::afterRendering, this, [this] {
            rendered_ = true;
            scheduleWarmup();
        }, Qt::ConnectionType(Qt::QueuedConnection | Qt::SingleShotConnection));
    };
    connect(this, &QQuickItem::windowChanged, this, awaitFirstFrame);
    awaitFirstFrame(window());
}

PluginPageStack::~PluginPageStack() {
    if (model_) disconnect(model_, nullptr, this, nullptr);
    model_.clear();
    qDeleteAll(std::exchange(pages_, {}));
}

QObject* PluginPageStack::model() const { return model_; }

void PluginPageStack::setModel(QObject* object) {
    auto* model = qobject_cast<PluginCenterModel*>(object);
    if (model_ == model) return;
    if (model_) disconnect(model_, nullptr, this, nullptr);
    model_ = model;
    if (model_) {
        connect(model_, &PluginCenterModel::pageContributionsChanged, this, &PluginPageStack::syncPages);
        connect(model_, &QObject::destroyed, this, [this] { model_.clear(); syncPages(); });
    }
    syncPages();
    emit modelChanged();
}

void PluginPageStack::syncPages() {
    const auto ids = pages_.keys(); // Page destruction may run plugin callbacks.
    for (const auto& id : ids) {
        auto* page = pages_.value(id);
        if (!page) continue;
        const auto descriptor = model_ ? model_->page(id) : QVariantMap{};
        if (!descriptor.isEmpty() && descriptor.value("source").toUrl() == page->source
            && descriptor.value("version").toString() == page->version && page->api && page->api->active()
            && model_->contextForPage(id) == page->api.data()) continue;
        delete pages_.take(id);
    }
    showCurrent();
    scheduleWarmup();
}

void PluginPageStack::setCurrentPage(const QString& id) {
    if (currentPage_ == id) return;
    if (auto* previous = pages_.value(currentPage_)) previous->setSelected(false);
    currentPage_ = id;
    if (auto* page = pages_.value(id); page && page->stage == Page::Failed) delete pages_.take(id);
    showCurrent();
    emit currentPageChanged();
}

void PluginPageStack::showCurrent() {
    if (auto* page = pages_.value(currentPage_)) {
        page->setSelected(true);
        page->request(true);
    } else if (model_ && currentPage_.startsWith(QStringLiteral("plugin:"))) {
        const auto descriptor = model_->page(currentPage_);
        if (!descriptor.isEmpty()) prepare(descriptor, true);
    }
    emit statusChanged();
}

void PluginPageStack::prepare(const QVariantMap& descriptor, bool open) {
    const QString id = descriptor.value("id").toString();
    auto* api = qobject_cast<PluginPageContext*>(model_->contextForPage(id));
    auto* page = new Page(this, descriptor, api);
    pages_.insert(id, page);
    if (api) {
        const auto revoke = [this, id] {
            delete pages_.take(id);
            pageChanged(id);
        };
        connect(api, &QObject::destroyed, page, revoke);
        connect(api, &PluginPageContext::activeChanged, page, [api, revoke] { if (!api->active()) revoke(); });
    }
    page->setSelected(open);
    page->request(open);
}

void PluginPageStack::scheduleWarmup() {
    if (!rendered_ || !model_ || warmupPosted_) return;
    warmupPosted_ = true;
    QCoreApplication::postEvent(this, new QEvent(warmupEvent), Qt::LowEventPriority);
}

bool PluginPageStack::event(QEvent* event) {
    if (event->type() != warmupEvent) return QQuickItem::event(event);
    warmupPosted_ = false;
    warmNext();
    return true;
}

void PluginPageStack::warmNext() {
    if (!model_) return;
    for (const auto* page : std::as_const(pages_)) {
        if (page->stage == Page::Checking || page->stage == Page::Compiling || page->stage == Page::Creating) return;
    }
    for (const auto& value : model_->pageContributions()) {
        const auto descriptor = value.toMap();
        const auto id = descriptor.value("id").toString();
        if (!pages_.contains(id)) {
            prepare(descriptor, id == currentPage_);
            return;
        }
    }
}

void PluginPageStack::pageChanged(const QString& id) {
    if (currentPage_ == id) emit statusChanged();
    scheduleWarmup();
}

bool PluginPageStack::loading() const {
    const auto* page = pages_.value(currentPage_);
    return page && page->stage != Page::Displayable && page->stage != Page::Failed;
}

QString PluginPageStack::error() const {
    const auto* page = pages_.value(currentPage_);
    return page ? page->error : QString();
}

void PluginPageStack::geometryChange(const QRectF& now, const QRectF& before) {
    QQuickItem::geometryChange(now, before);
    if (auto* page = pages_.value(currentPage_)) page->setSize(now.size());
}
