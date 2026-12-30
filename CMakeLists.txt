cmake_minimum_required(VERSION 3.25)

project(XiaoJiAutoKey VERSION 1.2.1 LANGUAGES C CXX)

# 保留三段工程版本，只有显式构建候选版时才给程序版本加后缀。
set(XIAOJI_RC_NUMBER "0" CACHE STRING "Release candidate number, 0 for stable")
set(XIAOJI_APP_VERSION "${PROJECT_VERSION}")
if(NOT XIAOJI_RC_NUMBER STREQUAL "0")
    if(NOT XIAOJI_RC_NUMBER MATCHES "^[1-9][0-9]*$" OR XIAOJI_RC_NUMBER GREATER 999999)
        message(FATAL_ERROR "XIAOJI_RC_NUMBER must be 0 or an integer from 1 to 999999")
    endif()
    string(APPEND XIAOJI_APP_VERSION "-rc.${XIAOJI_RC_NUMBER}")
endif()

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(CMAKE_AUTOMOC ON)
set(CMAKE_AUTOUIC OFF)
set(CMAKE_AUTORCC ON)

include(cmake/LocalBuild.cmake)
find_package(Qt6 6.12 REQUIRED COMPONENTS Core Concurrent Gui GuiPrivate Network Svg Qml Quick QuickControls2)
qt_standard_project_setup(REQUIRES 6.12)
set(XIAOJI_SIGNED_DRIVER_DIR "" CACHE PATH "Optional trusted signed XiaojiDriver INF/DLL/CAT package")
# Migrate only the previous built-in defaults in existing build trees.
if(XIAOJI_PLUGIN_CATALOG_URL STREQUAL "https://github.com/Lshisi/XiaoJiAutoKey/releases/download/catalog/catalog.json")
    unset(XIAOJI_PLUGIN_CATALOG_URL CACHE)
endif()
if(XIAOJI_PLUGIN_CATALOG_FALLBACK_URL STREQUAL "https://gitee.com/fourteen-fourteen/xiao-ji-auto-key/releases/download/catalog/catalog.json")
    unset(XIAOJI_PLUGIN_CATALOG_FALLBACK_URL CACHE)
endif()
if(XIAOJI_PLUGIN_CATALOG_URL STREQUAL "https://raw.githubusercontent.com/Lshisi/XiaoJiAutoKey-Plugins/main/catalog.json")
    unset(XIAOJI_PLUGIN_CATALOG_URL CACHE)
endif()
if(XIAOJI_PLUGIN_CATALOG_FALLBACK_URL STREQUAL "https://gitee.com/fourteen-fourteen/xiao-ji-auto-key-plugins/releases/download/catalog/catalog.json")
    unset(XIAOJI_PLUGIN_CATALOG_FALLBACK_URL CACHE)
endif()
set(XIAOJI_PLUGIN_CATALOG_URL "https://gitee.com/fourteen-fourteen/xiao-ji-auto-key-plugins/releases/download/catalog/catalog.json" CACHE STRING "Default signed plugin catalog URL")
set(XIAOJI_PLUGIN_CATALOG_FALLBACK_URL "https://raw.githubusercontent.com/Lshisi/XiaoJiAutoKey-Plugins/main/catalog.json" CACHE STRING "Backup signed catalog with the same trusted key")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/registry/public-key.txt")
file(READ "${CMAKE_CURRENT_SOURCE_DIR}/registry/public-key.txt" XIAOJI_RELEASE_PUBLIC_KEY)
string(STRIP "${XIAOJI_RELEASE_PUBLIC_KEY}" XIAOJI_RELEASE_PUBLIC_KEY)
set(XIAOJI_PLUGIN_CATALOG_PUBLIC_KEY "${XIAOJI_RELEASE_PUBLIC_KEY}" CACHE STRING "Trusted catalog P-256 public key in Base64 (never a private key)")
# 在引入插件前决定宿主运行库，动态版单独编译设备实现，避免与静态插件混用。
get_target_property(xiaoji_qt_type Qt6::Core TYPE)
set(xiaoji_host_runtime "MultiThreaded$<$<CONFIG:Debug>:Debug>")
if(MSVC AND xiaoji_qt_type STREQUAL "SHARED_LIBRARY")
    string(APPEND xiaoji_host_runtime "DLL")
endif()
include(cmake/Plugins.cmake)

set(MOC_HEADERS
    include/app/services/PluginService.h
    include/app/services/PluginNativeBackend.h
    include/core/plugins/NativePluginModule.h
    src/ui/models/PluginCenterModel.h
    src/ui/models/SidebarModel.h
    src/ui/components/SharedQmlEngine.h
    src/ui/components/LiquidGlassItem.h
    src/ui/components/PluginPageContext.h
    src/ui/components/PluginPageHost.h
    src/ui/components/PluginPageStack.h
    src/ui/components/PluginRuntime.h
    src/ui/components/PluginWindows.h
    include/app/dialogs/KeyOverviewDialog.h
    include/app/dialogs/QmlDialog.h
    include/app/view/MainWindowView.h
    include/app/win32/NativeTrayIcon.h
    src/ui/models/PageModel.h
    include/app/MainWindow.h
    include/app/input/GlobalInputHook.h
    include/app/input/InputActivityMonitor.h
    include/app/input/RawInputManager.h
    include/app/coordinators/SettingsCoordinator.h
    include/app/coordinators/DriverCoordinator.h
    include/app/coordinators/ProfileCoordinator.h
    include/app/coordinators/MacroCoordinator.h
    include/app/coordinators/KeyBindingsCoordinator.h
    include/app/coordinators/EngineHookCoordinator.h
    include/app/coordinators/SoundCoordinator.h
    include/app/coordinators/CaptureCoordinator.h
    include/app/coordinators/PageRefreshCoordinator.h
    include/app/coordinators/CloseCoordinator.h
    include/app/coordinators/ConfigCoordinator.h
    include/app/coordinators/EngineStateCoordinator.h
    include/app/coordinators/DriverSelfCheckCoordinator.h
    include/app/dialogs/DriverDiagnosticDialog.h
    include/app/coordinators/OnboardingCoordinator.h
    include/app/dialogs/BindingEditDialog.h
    include/app/dialogs/BatchEditDialog.h
    include/app/dialogs/AppMessageDialog.h
    include/app/dialogs/DriverSelfCheckDialog.h
    include/app/dialogs/CloseConfirmDialog.h
    include/app/dialogs/KeyCaptureDialogBase.h
    include/app/dialogs/MacroStepDialog.h
    include/app/dialogs/MacroRecordingDialog.h
    include/app/dialogs/PauseKeyDialog.h
    include/app/dialogs/SequenceSwitchKeyDialog.h
    include/app/dialogs/ShareExportDialog.h
    include/app/dialogs/ShareImportDialog.h
    include/app/dialogs/SoundSettingsDialog.h
    include/app/dialogs/UpdateDialog.h
    src/ui/components/ScreenPointPicker.h
    src/ui/models/KeyPageModel.h
    src/ui/models/MacroPageModel.h
    src/ui/models/DriverPageModel.h
    src/ui/models/SettingsPageModel.h
    src/ui/models/AboutPageModel.h
    src/ui/models/ShareImportBannerModel.h
    src/ui/models/OverlayNotificationCenter.h
    include/app/coordinators/UpdateCoordinator.h
    include/app/services/GameRoleService.h
    include/app/services/UpdateService.h
)

set(AUTOKEY_USAGE_GUIDE "${CMAKE_SOURCE_DIR}/assets/使用说明.mhtml")

set(CORE_SOURCES
    src/core/plugins/PluginManifest.cpp
    src/core/plugins/PluginDataStore.cpp
    src/core/plugins/PluginIntegrity.cpp
    src/core/plugins/NativePluginDriver.cpp
    src/core/plugins/NativePluginModule.cpp
    src/core/plugins/PluginCatalog.cpp
    src/core/ReleaseSignature.cpp
    src/core/plugins/PluginArchive.cpp
    src/core/plugins/DeviceDiscovery.cpp
    src/core/AppTypes.cpp
    src/core/ClickPositioning.cpp
    src/core/ConfigStore.cpp
    src/core/DiagLog.cpp
    src/core/FactionTheme.cpp
    src/core/ForegroundWatcher.cpp
    src/core/Jx3RoleDetector.cpp
    src/core/InputDriverRouter.cpp
    src/core/PauseModifierGate.cpp
    src/core/JsonLite.cpp
    src/core/MacroEngine.cpp
    src/core/MacroTiming.cpp
    src/core/MacroActions.cpp
    src/core/MacroValidation.cpp
    src/core/MacroRecording.cpp
    src/core/RepeaterEngine.cpp
    src/core/RepeatModeRules.cpp
    src/core/ShareCodec.cpp
    src/core/SoundSettings.cpp
)

set(UI_COMPONENT_SOURCES
    src/ui/components/SharedQmlEngine.cpp
    src/ui/components/GpuLiquidGlassLayer.cpp
    src/ui/components/LiquidGlassItem.cpp
    src/ui/components/PluginNetworkFactory.cpp
    src/ui/components/PluginPageContext.cpp
    src/ui/components/PluginPageHost.cpp
    src/ui/components/PluginPageStack.cpp
    src/ui/components/PluginRuntime.cpp
    src/ui/components/PluginWindows.cpp
    src/ui/components/PluginWindowSurface.cpp
    src/ui/components/QmlIconProvider.cpp
    src/ui/components/ScreenPointPicker.cpp
)

set(UI_MODEL_SOURCES
    src/ui/models/PluginCenterModel.cpp
    src/ui/models/SidebarModel.cpp
    src/ui/models/GameProcessData.cpp
    src/ui/models/KeyOverviewData.cpp
    src/ui/models/KeyPageModel.cpp
    src/ui/models/MacroPageModel.cpp
    src/ui/models/DriverPageModel.cpp
    src/ui/models/SettingsPageModel.cpp
    src/ui/models/AboutPageModel.cpp
    src/ui/models/ShareImportBannerModel.cpp
    src/ui/models/SoundSettingsData.cpp
    src/ui/models/OverlayNotificationCenter.cpp
)

set(UI_COMPONENT_HEADERS
    src/ui/components/GpuLiquidGlassLayer.h
    src/ui/components/PluginBackdropProvider.h
    src/ui/components/PluginWindowSurface.h
    src/ui/components/QmlIconProvider.h
    src/ui/components/ScreenPointPicker.h
)

set(UI_MODEL_HEADERS
    src/ui/models/GameProcessData.h
    src/ui/models/KeyOverviewData.h
    src/ui/models/ShareImportBannerModel.h
    src/ui/models/KeyPageModel.h
    src/ui/models/MacroPageModel.h
    src/ui/models/DriverPageModel.h
    src/ui/models/SettingsPageModel.h
    src/ui/models/AboutPageModel.h
)

qt_add_executable(XiaoJiAutoKey MANUAL_FINALIZATION WIN32
    include/app/input/GlobalInputHook.h
    include/app/input/InputKeyUtils.h
    include/app/input/RawInputManager.h
    include/app/config/ActiveConfigValidator.h
    include/app/config/AutoStartState.h
    include/app/controllers/ControllerResult.h
    include/app/config/ConfigNormalizer.h
    include/app/diagnostics/DriverDiagnosticReport.h
    include/app/coordinators/SettingsCoordinator.h
    include/app/coordinators/DriverCoordinator.h
    include/app/coordinators/ProfileCoordinator.h
    include/app/coordinators/MacroCoordinator.h
    include/app/coordinators/KeyBindingsCoordinator.h
    include/app/coordinators/EngineHookCoordinator.h
    include/app/coordinators/SoundCoordinator.h
    include/app/coordinators/CaptureCoordinator.h
    include/app/coordinators/PageRefreshCoordinator.h
    include/app/coordinators/CloseCoordinator.h
    include/app/coordinators/ConfigCoordinator.h
    include/app/coordinators/EngineStateCoordinator.h
    include/app/coordinators/DriverSelfCheckCoordinator.h
    include/app/coordinators/UpdateCoordinator.h
    include/app/controllers/MacroController.h
    include/app/MainWindow.h
    include/app/view/MainWindowView.h
    include/app/controllers/ProfileController.h
    include/app/services/AppPaths.h
    include/app/services/AutoStartService.h
    include/app/services/TouchpadCompatibility.h
    include/app/services/CodeIntegrityInspector.h
    include/app/services/DdRuntimeService.h
    include/app/services/XiaojiRuntimeService.h
    include/app/services/SoundService.h
    include/app/services/NativeFileDialog.h
    include/app/services/GameRoleService.h
    include/app/services/UpdateService.h
    include/app/win32/NativeTrayIcon.h
    include/app/win32/Win32SystemEventHost.h
    include/app/dialogs/BindingEditDialog.h
    include/app/dialogs/AppMessageDialog.h
    include/app/dialogs/ConfigConfirmDialog.h
    include/app/dialogs/ConfigNameDialog.h
    include/app/dialogs/ShareNamePreview.h
    include/app/dialogs/DriverSelfCheckDialog.h
    include/app/dialogs/CloseConfirmDialog.h
    include/app/dialogs/GameProcessDialog.h
    include/app/dialogs/KeyCaptureDialogBase.h
    include/app/dialogs/MacroStepDialog.h
    include/app/dialogs/MacroRecordingDialog.h
    include/app/dialogs/PauseKeyDialog.h
    include/app/dialogs/SequenceSwitchKeyDialog.h
    include/app/dialogs/ShareExportDialog.h
    include/app/dialogs/ShareImportDialog.h
    include/app/dialogs/SoundSettingsDialog.h
    include/app/dialogs/UpdateDialog.h
    include/core/ClickPositioning.h
    include/core/DiagLog.h
    include/core/ForegroundWatcher.h
    include/core/Jx3RoleDetector.h
    include/core/ShareCodec.h
    include/core/MacroEngine.h
    include/core/MacroTiming.h
    include/core/InputDriver.h
    include/core/InputDriverRouter.h
    src/app/input/GlobalInputHook.cpp
    src/app/input/InputActivityMonitor.cpp
    src/app/input/RawInputManager.cpp
    src/app/config/ActiveConfigValidator.cpp
    src/app/config/ConfigNormalizer.cpp
    src/app/coordinators/SettingsCoordinator.cpp
    src/app/coordinators/DriverCoordinator.cpp
    src/app/coordinators/ProfileCoordinator.cpp
    src/app/coordinators/MacroCoordinator.cpp
    src/app/coordinators/KeyBindingsCoordinator.cpp
    src/app/coordinators/EngineHookCoordinator.cpp
    src/app/coordinators/SoundCoordinator.cpp
    src/app/coordinators/CaptureCoordinator.cpp
    src/app/coordinators/PageRefreshCoordinator.cpp
    src/app/coordinators/CloseCoordinator.cpp
    src/app/coordinators/ConfigCoordinator.cpp
    src/app/coordinators/EngineStateCoordinator.cpp
    src/app/config/LegacyUsageMigration.cpp
    src/app/config/LegacyOverlayMigration.cpp
    src/app/view/PluginEngineDetails.cpp
    src/app/coordinators/DriverSelfCheckCoordinator.cpp
    src/app/diagnostics/DriverDiagnosticReport.cpp
    src/app/coordinators/OnboardingCoordinator.cpp
    src/app/coordinators/UpdateCoordinator.cpp
    src/app/controllers/MacroController.cpp
    src/app/widgets/OverlayBackdropCapture.cpp
    include/app/widgets/OverlayBackdropCapture.h
    src/app/main.cpp
    src/app/main_window/MainWindow.cpp
    src/app/main_window/MainWindowHooks.cpp
    src/app/main_window/MainWindowUi.cpp
    src/app/main_window/MainWindowPlugins.cpp
    src/app/view/MainWindowView.cpp
    src/app/view/TrayMenu.cpp
    src/app/win32/NativeTrayIcon.cpp
    src/app/win32/Win32SystemEventHost.cpp
    src/app/controllers/ProfileController.cpp
    src/app/services/AppPaths.cpp
    src/app/services/AutoStartLocation.cpp
    src/app/services/AutoStartService.cpp
    src/app/services/TouchpadCompatibility.cpp
    src/app/services/CodeIntegrityInspector.cpp
    src/app/services/DdRuntimeService.cpp
    src/app/services/XiaojiRuntimeService.cpp
    src/app/services/NativeFileDialog.cpp
    src/app/services/SoundService.cpp
    src/app/services/ToastService.cpp
    src/app/services/GameRoleService.cpp
    src/app/services/UpdateService.cpp
    src/app/services/PluginService.cpp
    src/app/services/PluginNativeBackend.cpp
    src/app/services/AgentService.cpp
    src/app/dialogs/AppMessageDialog.cpp
    src/app/dialogs/QmlDialog.cpp
    src/app/dialogs/KeyOverviewDialog.cpp
    src/app/dialogs/ConfigConfirmDialog.cpp
    src/app/dialogs/ConfigNameDialog.cpp
    src/app/dialogs/DialogChrome.cpp
    src/app/dialogs/DriverSelfCheckDialog.cpp
    src/app/dialogs/DriverDiagnosticDialog.cpp
    src/app/dialogs/BindingEditDialog.cpp
    src/app/dialogs/BatchEditDialog.cpp
    src/app/dialogs/CloseConfirmDialog.cpp
    src/app/dialogs/GameProcessDialog.cpp
    src/app/dialogs/KeyCaptureDialogBase.cpp
    src/app/dialogs/MacroStepDialog.cpp
    src/app/dialogs/MacroRecordingDialog.cpp
    src/app/dialogs/PauseKeyDialog.cpp
    src/app/dialogs/SequenceSwitchKeyDialog.cpp
    src/app/dialogs/ShareExportDialog.cpp
    src/app/dialogs/ShareImportDialog.cpp
    src/app/dialogs/SoundSettingsDialog.cpp
    src/app/dialogs/UpdateDialog.cpp
    ${CORE_SOURCES}
    ${UI_COMPONENT_SOURCES}
    ${UI_COMPONENT_HEADERS}
    ${UI_MODEL_SOURCES}
    ${UI_MODEL_HEADERS}
    ${MOC_HEADERS}
    resources.qrc
    # miniz (public domain / MIT) - used to unpack downloaded update archives.
    third_party/miniz/miniz.c
    third_party/miniz/miniz_tdef.c
    third_party/miniz/miniz_tinfl.c
    third_party/miniz/miniz_zip.c
    app.rc
)

include(cmake/UiFiles.cmake)
foreach(qml_file IN LISTS QML_FILES)
    get_filename_component(qml_name "${qml_file}" NAME)
    set_source_files_properties("${qml_file}" PROPERTIES QT_RESOURCE_ALIAS "${qml_name}")
endforeach()
set_source_files_properties(src/qml/Theme.qml PROPERTIES QT_QML_SINGLETON_TYPE TRUE)
set_source_files_properties(src/qml/Typography.qml PROPERTIES QT_QML_SINGLETON_TYPE TRUE)
set_source_files_properties(src/qml/CrispyEffects.qml PROPERTIES QT_QML_SINGLETON_TYPE TRUE)
qt_add_qml_module(XiaoJiAutoKey
    URI XiaoJi.UI
    RESOURCE_PREFIX /qt/qml
    QML_FILES ${QML_FILES}
    SOURCES src/ui/components/LiquidGlassItem.h src/ui/components/PluginPageHost.h src/ui/components/PluginPageStack.h
)
target_include_directories(XiaoJiAutoKey PRIVATE
    include
    include/app
    include/core
    src
    src/app
    src/app/main_window
    src/app/controllers
    src/app/services
    src/app/input
    src/app/view
    src/app/config
    src/app/coordinators
    src/app/widgets
    src/core
    src/ui
    src/ui/styles
    src/ui/components
    src/ui/models
    third_party/miniz
)

target_compile_definitions(XiaoJiAutoKey PRIVATE
    UNICODE
    _UNICODE
    WIN32_LEAN_AND_MEAN
    NOMINMAX
    QT_DISABLE_DEPRECATED_UP_TO=0x060C00
    APP_VERSION="${XIAOJI_APP_VERSION}"
    XIAOJI_PLUGIN_CATALOG_URL="${XIAOJI_PLUGIN_CATALOG_URL}"
    XIAOJI_PLUGIN_CATALOG_FALLBACK_URL="${XIAOJI_PLUGIN_CATALOG_FALLBACK_URL}"
    XIAOJI_PLUGIN_CATALOG_PUBLIC_KEY="${XIAOJI_PLUGIN_CATALOG_PUBLIC_KEY}"
    XIAOJI_RELEASE_PUBLIC_KEY="${XIAOJI_RELEASE_PUBLIC_KEY}"
)

set(xiaoji_native_target XiaoJiPluginNative)
if(TARGET XiaoJiHostNative)
    set(xiaoji_native_target XiaoJiHostNative)
endif()
target_link_libraries(XiaoJiAutoKey PRIVATE
    XiaoJi::PluginSDK
    ${xiaoji_native_target}
    Qt6::Core
    Qt6::Gui
    Qt6::GuiPrivate
    Qt6::Concurrent
    Qt6::Network
    Qt6::Svg
    Qt6::Qml
    Qt6::Quick
    Qt6::QuickControls2
    shell32
    ole32
    oleaut32
    taskschd
    uuid
    shlwapi
    winmm
    winhttp
    dwmapi
    d3d11
    dxgi
    dcomp
    gdi32
    user32
    setupapi
    cfgmgr32
    advapi32
    bcrypt
    runtimeobject
    propsys
)

if(MSVC)
    target_compile_options(XiaoJiAutoKey PRIVATE /W4 /permissive- /utf-8)
    xiaoji_enable_parallel_compile(XiaoJiAutoKey)
    set_property(TARGET XiaoJiAutoKey PROPERTY MSVC_RUNTIME_LIBRARY "${xiaoji_host_runtime}")
    # 仅对 miniz 的常量分支及 Qt 生成的 QML 缓存代码关闭对应告警，业务代码保留 /W4。
    set_property(SOURCE third_party/miniz/miniz_zip.c APPEND PROPERTY COMPILE_OPTIONS /wd4127)
    get_target_property(qml_cache_sources XiaoJiAutoKey SOURCES)
    list(FILTER qml_cache_sources INCLUDE REGEX "/[.]rcc/qmlcache/.*_qml[.]cpp$")
    if(qml_cache_sources)
        set_property(SOURCE ${qml_cache_sources} APPEND PROPERTY COMPILE_OPTIONS /wd4702)
    endif()
    # Qt 6.12 在 finalize 时为可执行文件生成默认清单（含 trustInfo）并关闭链接器自带的 UAC 块；
    # 管理员级别须通过 Qt 属性声明，不能再叠加 /MANIFESTUAC，否则 mt.exe 报 level 不一致。
    # app.manifest 仍只提供 DPI 感知设置，由链接器合并。
    set_target_properties(XiaoJiAutoKey PROPERTIES
        QT_WINDOWS_APP_PROJECT_EXECUTION_LEVEL requireAdministrator
        QT_WINDOWS_APP_PROJECT_IDENTIFIER XiaoJi.AutoKey
    )
    target_link_options(XiaoJiAutoKey PRIVATE
        "/MANIFESTINPUT:${CMAKE_SOURCE_DIR}/assets/app.manifest"
    )
endif()

set_target_properties(XiaoJiAutoKey PROPERTIES OUTPUT_NAME "XiaoJiAutoKey")
xiaoji_deploy_builtin_plugins(XiaoJiAutoKey)

if(EXISTS "${CMAKE_SOURCE_DIR}/assets/audio")
    add_custom_command(TARGET XiaoJiAutoKey POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E rm -rf
            "$<TARGET_FILE_DIR:XiaoJiAutoKey>/audio"
        COMMAND ${CMAKE_COMMAND} -E copy_directory
            "${CMAKE_SOURCE_DIR}/assets/audio"
            "$<TARGET_FILE_DIR:XiaoJiAutoKey>/audio"
        COMMENT "Copying built-in audio files to the target audio directory"
    )
endif()

if(EXISTS "${AUTOKEY_USAGE_GUIDE}")
    add_custom_command(TARGET XiaoJiAutoKey POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different
            "${AUTOKEY_USAGE_GUIDE}"
            "$<TARGET_FILE_DIR:XiaoJiAutoKey>/使用说明.mhtml"
        COMMENT "Copying offline usage guide to the target directory"
    )
endif()

add_custom_command(TARGET XiaoJiAutoKey POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E rm -f
        "$<TARGET_FILE_DIR:XiaoJiAutoKey>/DD32.dll"
        "$<TARGET_FILE_DIR:XiaoJiAutoKey>/DD64.dll"
    COMMENT "Removing legacy DD DLLs from the executable root directory"
)

if(WIN32 AND xiaoji_qt_type STREQUAL "SHARED_LIBRARY")
    # 仅动态版需要 Qt DLL、平台插件与 QML 模块，输出到当前配置的程序目录。
    add_custom_command(TARGET XiaoJiAutoKey POST_BUILD
        COMMAND Qt6::windeployqt "$<IF:$<CONFIG:Debug>,--debug,--release>"
            --no-compiler-runtime --qmldir "${CMAKE_CURRENT_SOURCE_DIR}/src/qml"
            --qmldir "${CMAKE_CURRENT_SOURCE_DIR}/plugins/page-overlay"
            "$<TARGET_FILE:XiaoJiAutoKey>"
        VERBATIM)
endif()
qt_finalize_executable(XiaoJiAutoKey)

# 仅保留 Basic 控件样式插件，在静态 Qt 构建下剔除 qmlimportscanner 额外带入的其余内置样式静态库与资源。
get_target_property(_xiaoji_link_libs XiaoJiAutoKey LINK_LIBRARIES)
if(_xiaoji_link_libs)
    list(REMOVE_ITEM _xiaoji_link_libs
        Qt6::qtquickcontrols2fusionstyleplugin
        Qt6::qtquickcontrols2fusionstyleimplplugin
        Qt6::qtquickcontrols2imaginestyleplugin
        Qt6::qtquickcontrols2imaginestyleimplplugin
        Qt6::qtquickcontrols2materialstyleplugin
        Qt6::qtquickcontrols2materialstyleimplplugin
        Qt6::qtquickcontrols2universalstyleplugin
        Qt6::qtquickcontrols2universalstyleimplplugin
        Qt6::qtquickcontrols2fluentwinui3styleplugin
        Qt6::qtquickcontrols2fluentwinui3styleimplplugin
        Qt6::qtquickcontrols2windowsstyleplugin
        Qt6::qtquickcontrols2windowsstyleimplplugin
        Qt6::qtquicknativestyleplugin
    )
    set_property(TARGET XiaoJiAutoKey PROPERTY LINK_LIBRARIES "${_xiaoji_link_libs}")
endif()
