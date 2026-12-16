#include "PluginPageStack.h"
#include "PluginQml.h"
#include "ui/models/PluginCenterModel.h"
#include <QDebug>
#include <QQmlIncubator>
#include <QTimer>
#include <utility>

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
        if (api) api->setIncubationForeground(selected);
        if (selected) setSize(stack_->size());
        setVisible(selected);
        setEnabled(selected && stage == Displayable);
    }
    void request(bool open) {
        if (open) {
            requested_ = true;
            if (api) api->setIncubationForeground(true);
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
                if (component_) createPage();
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
        if (component_) {
            component_->disconnect(this);
            delete component_;
            component_ = nullptr;
        }
    }
    void compile() {
        changeStage(Compiling);
        if (!api || !api->active()) { fail(tr("插件页面已不可用。")); return; }
        auto* engine = api->ensureQmlEngine();
        api->setIncubationForeground(id == stack_->currentPage());
        component_ = new QQmlComponent(engine, this);
        connect(component_, &QQmlComponent::statusChanged, this, [this](QQmlComponent::Status status) {
            if (status == QQmlComponent::Error) fail(component_->errorString());
            else if (status == QQmlComponent::Ready) {
                if (requested_) createPage();
                else changeStage(Prepared);
            }
        });
        component_->loadUrl(source, QQmlComponent::Asynchronous);
    }
    void createPage() {
        if (!api || !api->qmlEngine() || !component_) {
            fail(tr("插件页面已不可用。"));
            return;
        }
        changeStage(Creating);
        setInitialProperties({{QStringLiteral("pluginApi"), QVariant::fromValue<QObject*>(api.data())}});
        component_->create(*this, api->qmlEngine()->rootContext());
    }
    PluginPageStack* stack_;
    QQmlComponent* component_ = nullptr;
    QPointer<QObject> root_;
    bool requested_ = false;
};

PluginPageStack::PluginPageStack(QQuickItem* parent) : QQuickItem(parent) {}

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

void PluginPageStack::pageChanged(const QString& id) {
    if (currentPage_ == id) emit statusChanged();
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
