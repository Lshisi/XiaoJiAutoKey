#include "PreviewController.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/styles/DesignTokens.h"

#include <QByteArrayView>
#include <QFont>
#include <QGuiApplication>
#include <QQmlComponent>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQuickStyle>
#include <QQuickWindow>
#include <QWindow>
#include <memory>

int main(int argc, char* argv[]) {
    bool softwareMode = false;
    for (int i = 1; i < argc; ++i) {
        if (QByteArrayView(argv[i]) == "--software") {
            softwareMode = true;
            break;
        }
    }
    SharedQmlEngine::configureGraphicsBackend(softwareMode);
    QGuiApplication::setHighDpiScaleFactorRoundingPolicy(Qt::HighDpiScaleFactorRoundingPolicy::PassThrough);
    QQuickStyle::setStyle(QStringLiteral("Basic"));
    QQuickWindow::setTextRenderType(
        SharedQmlEngine::isSoftwareBackend()
            ? QQuickWindow::NativeTextRendering
            : QQuickWindow::QtTextRendering);
    QGuiApplication app(argc, argv);
    QGuiApplication::setApplicationName(QStringLiteral("XiaoJiPreview"));
    QFont globalFont = Fluent::Typography::body();
    if (SharedQmlEngine::isSoftwareBackend()) {
        globalFont.setHintingPreference(QFont::PreferNoHinting);
    }
    app.setFont(globalFont);

    int exitCode = 1;
    {
        PreviewController controller;
        auto* engine = SharedQmlEngine::engine();
        SharedQmlEngine::notifyThemeChanged();
        QObject::connect(&controller, &PreviewController::themeChanged, [] {
            SharedQmlEngine::notifyThemeChanged();
        });

        QQmlContext hostContext(engine->rootContext());
        hostContext.setContextProperty(QStringLiteral("appView"), &controller);
        hostContext.setContextProperty(QStringLiteral("keyPageModel"), controller.keyPage());
        hostContext.setContextProperty(QStringLiteral("macroPageModel"), controller.macroPage());
        hostContext.setContextProperty(QStringLiteral("driverPageModel"), controller.driverPage());
        hostContext.setContextProperty(QStringLiteral("pluginCenterModel"), controller.pluginCenter());
        hostContext.setContextProperty(QStringLiteral("sidebarModel"), controller.sidebar());
        hostContext.setContextProperty(QStringLiteral("settingsPageModel"), controller.settingsPage());
        hostContext.setContextProperty(QStringLiteral("aboutPageModel"), controller.aboutPage());
        hostContext.setContextProperty(QStringLiteral("shareBannerModel"), controller.shareBanner());
        hostContext.setContextProperty(QStringLiteral("onboardingModel"), controller.onboarding());
        hostContext.setContextProperty(QStringLiteral("dialogModel"), controller.dialog());
        hostContext.setContextProperty(QStringLiteral("overviewDialogModel"), controller.overviewDialog());
        hostContext.setContextProperty(QStringLiteral("pickerModel"), &controller);

        QQmlComponent component(engine, QUrl(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/PreviewWindow.qml")));
        std::unique_ptr<QObject> root(component.create(&hostContext));
        auto* window = qobject_cast<QWindow*>(root.get());
        if (window) {
            if (auto* quickWindow = qobject_cast<QQuickWindow*>(window)) {
                SharedQmlEngine::applyGraphicsDevice(quickWindow);
            }
            controller.attachWindow(window);
            QObject::connect(window, &QWindow::visibleChanged, &app, [](bool visible) {
                if (!visible) QCoreApplication::exit(0);
            });
            window->show();
            exitCode = app.exec();
        }
    }
    SharedQmlEngine::shutdown();
    return exitCode;
}
