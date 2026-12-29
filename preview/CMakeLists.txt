cmake_minimum_required(VERSION 3.25)
project(XiaoJiPreview LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
include(../cmake/LocalBuild.cmake)
find_package(Qt6 ${XIAOJI_QT_VERSION} EXACT REQUIRED COMPONENTS Core Gui GuiPrivate Network Qml Quick QuickControls2 Svg)
qt_standard_project_setup(REQUIRES 6.12)

set(PROJECT_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/..")
qt_add_executable(XiaoJiPreview MANUAL_FINALIZATION MACOSX_BUNDLE WIN32
    main.cpp
    PreviewController.h
    PreviewController.cpp
    PreviewExamples.cpp
    PreviewPlugins.cpp
    PreviewOverlay.cpp
    PreviewWorkspaceModel.h
    PreviewWorkspaceModel.cpp
    PreviewWorkspaceController.h
    PreviewWorkspaceController.cpp
    PreviewDialogModel.h
    PreviewKeyInput.h
    PreviewDialogModel.cpp
    PreviewOnboardingModel.h
    PreviewOnboardingModel.cpp
    ${PROJECT_ROOT}/src/ui/models/PageModel.h
    ${PROJECT_ROOT}/src/ui/models/PluginCenterModel.h
    ${PROJECT_ROOT}/src/ui/models/PluginCenterModel.cpp
    ${PROJECT_ROOT}/src/ui/models/SidebarModel.h
    ${PROJECT_ROOT}/src/ui/models/SidebarModel.cpp
    ${PROJECT_ROOT}/src/ui/components/LiquidGlassItem.cpp
    ${PROJECT_ROOT}/src/ui/components/PluginPageContext.h
    ${PROJECT_ROOT}/src/ui/components/PluginPageContext.cpp
    ${PROJECT_ROOT}/src/ui/components/PluginNetworkFactory.h
    ${PROJECT_ROOT}/src/ui/components/PluginNetworkFactory.cpp
    ${PROJECT_ROOT}/src/ui/components/PluginPageHost.h
    ${PROJECT_ROOT}/src/ui/components/PluginPageHost.cpp
    ${PROJECT_ROOT}/src/ui/components/PluginPageStack.cpp
    ${PROJECT_ROOT}/src/ui/components/PluginRuntime.h
    ${PROJECT_ROOT}/src/ui/components/PluginRuntime.cpp
    ${PROJECT_ROOT}/src/ui/components/PluginWindows.h
    ${PROJECT_ROOT}/src/ui/components/PluginWindows.cpp
    ${PROJECT_ROOT}/src/ui/components/PluginBackdropProvider.h
    ${PROJECT_ROOT}/src/ui/components/PluginWindowSurface.h
    ${PROJECT_ROOT}/src/ui/components/PluginWindowSurface.cpp
    ${PROJECT_ROOT}/src/core/plugins/PluginManifest.cpp
    ${PROJECT_ROOT}/src/core/plugins/PluginDataStore.cpp
    ${PROJECT_ROOT}/src/core/plugins/PluginIntegrity.cpp
    ${PROJECT_ROOT}/src/ui/models/GameProcessData.h
    ${PROJECT_ROOT}/src/ui/models/GameProcessData.cpp
    ${PROJECT_ROOT}/src/ui/models/KeyOverviewData.h
    ${PROJECT_ROOT}/src/ui/models/KeyOverviewData.cpp
    ${PROJECT_ROOT}/src/ui/models/DriverPageModel.h
    ${PROJECT_ROOT}/src/ui/models/DriverPageModel.cpp
    ${PROJECT_ROOT}/src/ui/models/SettingsPageModel.h
    ${PROJECT_ROOT}/src/ui/models/SettingsPageModel.cpp
    ${PROJECT_ROOT}/src/ui/models/AboutPageModel.h
    ${PROJECT_ROOT}/src/ui/models/AboutPageModel.cpp
    ${PROJECT_ROOT}/src/ui/models/ShareImportBannerModel.h
    ${PROJECT_ROOT}/src/ui/models/ShareImportBannerModel.cpp
    ${PROJECT_ROOT}/src/ui/models/OverlayNotificationCenter.h
    ${PROJECT_ROOT}/src/ui/models/OverlayNotificationCenter.cpp
    ${PROJECT_ROOT}/src/core/FactionTheme.cpp
    ${PROJECT_ROOT}/src/core/MacroTiming.cpp
    ${PROJECT_ROOT}/src/core/MacroActions.cpp
    ${PROJECT_ROOT}/src/core/MacroRecording.cpp
    ${PROJECT_ROOT}/src/core/RepeatModeRules.cpp
    ${PROJECT_ROOT}/src/core/SoundSettings.cpp
    ${PROJECT_ROOT}/src/ui/models/SoundSettingsData.cpp
    ${PROJECT_ROOT}/src/ui/components/QmlIconProvider.h
    ${PROJECT_ROOT}/src/ui/components/QmlIconProvider.cpp
    ${PROJECT_ROOT}/src/ui/components/SharedQmlEngine.h
    ${PROJECT_ROOT}/src/ui/components/SharedQmlEngine.cpp
)

include(../cmake/UiFiles.cmake)
list(TRANSFORM QML_FILES PREPEND "${PROJECT_ROOT}/" OUTPUT_VARIABLE PREVIEW_QML_FILES)
list(APPEND PREVIEW_QML_FILES PreviewWindow.qml PreviewDialogWindow.qml PreviewPickerWindow.qml)
foreach(qml_file IN LISTS PREVIEW_QML_FILES)
    get_filename_component(qml_name "${qml_file}" NAME)
    set_source_files_properties("${qml_file}" PROPERTIES QT_RESOURCE_ALIAS "${qml_name}")
endforeach()
set_source_files_properties("${PROJECT_ROOT}/src/qml/Theme.qml" PROPERTIES QT_QML_SINGLETON_TYPE TRUE)
set_source_files_properties("${PROJECT_ROOT}/src/qml/Typography.qml" PROPERTIES QT_QML_SINGLETON_TYPE TRUE)
set_source_files_properties("${PROJECT_ROOT}/src/qml/CrispyEffects.qml" PROPERTIES QT_QML_SINGLETON_TYPE TRUE)
qt_add_qml_module(XiaoJiPreview
    URI XiaoJi.UI
    RESOURCE_PREFIX /qt/qml
    QML_FILES ${PREVIEW_QML_FILES}
    SOURCES ${PROJECT_ROOT}/src/ui/components/LiquidGlassItem.h
            ${PROJECT_ROOT}/src/ui/components/PluginPageHost.h
            ${PROJECT_ROOT}/src/ui/components/PluginPageStack.h
)
target_include_directories(XiaoJiPreview PRIVATE
    ${PROJECT_ROOT}/include
    ${PROJECT_ROOT}/include/core
    ${PROJECT_ROOT}/src
    ${PROJECT_ROOT}/src/ui/styles
    ${PROJECT_ROOT}/src/ui/components
)
target_link_libraries(XiaoJiPreview PRIVATE
    Qt6::Core Qt6::Gui Qt6::GuiPrivate Qt6::Qml Qt6::Quick Qt6::QuickControls2 Qt6::Svg Qt6::Network
)
if(WIN32)
    target_sources(XiaoJiPreview PRIVATE
        ${PROJECT_ROOT}/include/app/widgets/OverlayBackdropCapture.h
        ${PROJECT_ROOT}/src/app/widgets/OverlayBackdropCapture.cpp
        ${PROJECT_ROOT}/src/ui/components/GpuLiquidGlassLayer.h
        ${PROJECT_ROOT}/src/ui/components/GpuLiquidGlassLayer.cpp
    )
    target_include_directories(XiaoJiPreview PRIVATE ${PROJECT_ROOT}/include/app)
    target_link_libraries(XiaoJiPreview PRIVATE shell32 ole32 dwmapi d3d11 dxgi dcomp gdi32 user32 runtimeobject)
endif()
file(STRINGS "${PROJECT_ROOT}/CMakeLists.txt" APP_PROJECT_LINE REGEX "^project\\(XiaoJiAutoKey VERSION")
string(REGEX MATCH "[0-9]+\\.[0-9]+\\.[0-9]+" PREVIEW_APP_VERSION "${APP_PROJECT_LINE}")
target_compile_definitions(XiaoJiPreview PRIVATE APP_VERSION="${PREVIEW_APP_VERSION}" NOMINMAX WIN32_LEAN_AND_MEAN QT_DISABLE_DEPRECATED_UP_TO=0x060C00)
if(MSVC)
    target_compile_options(XiaoJiPreview PRIVATE /utf-8 /W4 /permissive-)
    xiaoji_enable_parallel_compile(XiaoJiPreview)
endif()
file(GLOB FACTION_ICONS CONFIGURE_DEPENDS "${PROJECT_ROOT}/assets/factions/*.svg")
file(GLOB CONTROL_ICONS CONFIGURE_DEPENDS "${PROJECT_ROOT}/assets/icons/*.svg")
file(GLOB THEME_ASSETS CONFIGURE_DEPENDS "${PROJECT_ROOT}/assets/themes/*.svg")
qt_add_resources(XiaoJiPreview preview_assets
    PREFIX "/" BASE "${PROJECT_ROOT}"
    FILES "${PROJECT_ROOT}/assets/icon.png" "${PROJECT_ROOT}/assets/icon-active.png" ${FACTION_ICONS} ${CONTROL_ICONS} ${THEME_ASSETS}
)
# 预览复用 SDK 资源包，音频只做可用性展示。
qt_add_resources(XiaoJiPreview preview_resource_packs PREFIX "/plugin-examples" BASE "${PROJECT_ROOT}/sdk/examples"
    FILES "${PROJECT_ROOT}/sdk/examples/theme-pack/plugin.json" "${PROJECT_ROOT}/sdk/examples/sound-pack/plugin.json"
          "${PROJECT_ROOT}/sdk/examples/sound-pack/rise.wav" "${PROJECT_ROOT}/sdk/examples/sound-pack/fall.wav"
          "${PROJECT_ROOT}/sdk/examples/sound-pack/tap.wav" "${PROJECT_ROOT}/sdk/examples/sound-pack/rest.wav"
          "${PROJECT_ROOT}/sdk/examples/sound-pack/switch.wav")
foreach(status_file Main.qml icons/status.svg)
    set_source_files_properties("${PROJECT_ROOT}/sdk/examples/status-page/${status_file}" PROPERTIES QT_RESOURCE_ALIAS "status/${status_file}")
endforeach()
qt_add_resources(XiaoJiPreview preview_plugin_example PREFIX /plugin-examples
    FILES "${PROJECT_ROOT}/sdk/examples/status-page/Main.qml"
          "${PROJECT_ROOT}/sdk/examples/status-page/icons/status.svg")
set(PET_PLUGIN_ROOT "${PROJECT_ROOT}/plugins/pet-xiaoji")
file(GLOB_RECURSE PET_PLUGIN_RESOURCES CONFIGURE_DEPENDS RELATIVE "${PET_PLUGIN_ROOT}"
    "${PET_PLUGIN_ROOT}/ui/*.qml" "${PET_PLUGIN_ROOT}/ui/*.js" "${PET_PLUGIN_ROOT}/icons/*.svg"
    "${PET_PLUGIN_ROOT}/skins/chunyang/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/qixiu/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/wanhua/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/shaolin/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/cangjian/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/tiance/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/changge/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/wudu/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/tangmen/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/mingjiao/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/gaibang/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/cangyun/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/badao/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/penglai/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/lingxuege/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/yantianzong/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/yaozong/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/daozong/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/wanling/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/duanshi/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/wuxianglou/hd/*.png"
    "${PET_PLUGIN_ROOT}/skins/keyboard/*.svg")
# 预览共用正式界面和后台逻辑，仅从内存清单移除原生入口，不加载 DLL 或监听端口。
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${PET_PLUGIN_ROOT}/plugin.json")
file(READ "${PET_PLUGIN_ROOT}/plugin.json" pet_manifest)
string(JSON pet_manifest REMOVE "${pet_manifest}" native)
string(JSON pet_manifest REMOVE "${pet_manifest}" background native)
string(JSON pet_manifest REMOVE "${pet_manifest}" commands 1)
set(pet_preview_manifest "${CMAKE_CURRENT_BINARY_DIR}/pet-preview.json")
file(WRITE "${pet_preview_manifest}" "${pet_manifest}")
set_source_files_properties("${pet_preview_manifest}" PROPERTIES QT_RESOURCE_ALIAS "xiaoji-pet/plugin.json")
set(PET_PLUGIN_FILES Main.qml Background.qml Pet.qml Menu.qml Toast.qml ${PET_PLUGIN_RESOURCES})
set(PET_PREVIEW_RESOURCES "${pet_preview_manifest}")
foreach(pet_file IN LISTS PET_PLUGIN_FILES)
    set(pet_path "${PET_PLUGIN_ROOT}/${pet_file}")
    set_source_files_properties("${pet_path}" PROPERTIES QT_RESOURCE_ALIAS "xiaoji-pet/${pet_file}")
    list(APPEND PET_PREVIEW_RESOURCES "${pet_path}")
endforeach()
qt_add_resources(XiaoJiPreview preview_pet PREFIX /plugin-examples FILES ${PET_PREVIEW_RESOURCES})
set(BAIXIAOSHENG_PLUGIN_FILES Main.qml ui/AlmanacTabs.qml ui/ActivityGroup.qml ui/ActivityPanel.qml ui/CalendarModel.qml ui/CalendarData.js ui/ApiCache.js
    ui/CalendarRequest.qml ui/MonthNavigator.qml ui/MonthStepButton.qml ui/CalendarPane.qml ui/MapSchedule.qml
    ui/MapList.qml ui/MapAgenda.qml ui/AlmanacData.js ui/LibraryModel.qml ui/LibraryPane.qml ui/ReminderSettings.qml
    ui/Chip.qml ui/SectionHead.qml ui/RemoteImage.qml ui/NoticeCard.qml ui/ExamPane.qml ui/NoticePane.qml
    ui/ServerPane.qml ui/FoodPane.qml ui/FlowerPane.qml icons/baixiaosheng.svg)
set(BAIXIAOSHENG_PREVIEW_RESOURCES "${CMAKE_CURRENT_SOURCE_DIR}/BaixiaoshengPreview.qml")
set_source_files_properties("${CMAKE_CURRENT_SOURCE_DIR}/BaixiaoshengPreview.qml" PROPERTIES QT_RESOURCE_ALIAS "BaixiaoshengPreview.qml")
foreach(baixiaosheng_file IN LISTS BAIXIAOSHENG_PLUGIN_FILES)
    set(baixiaosheng_path "${PROJECT_ROOT}/plugins/page-baixiaosheng/${baixiaosheng_file}")
    set_source_files_properties("${baixiaosheng_path}" PROPERTIES QT_RESOURCE_ALIAS "baixiaosheng/${baixiaosheng_file}")
    list(APPEND BAIXIAOSHENG_PREVIEW_RESOURCES "${baixiaosheng_path}")
endforeach()
qt_add_resources(XiaoJiPreview preview_baixiaosheng PREFIX /plugin-examples FILES ${BAIXIAOSHENG_PREVIEW_RESOURCES})
set(USAGE_PLUGIN_FILES plugin.json Main.qml Background.qml ui/UsageData.js ui/UsageModel.qml ui/UsageHeatmap.qml ui/UsageMonthlyTrend.qml)
set(USAGE_PREVIEW_RESOURCES)
foreach(usage_file IN LISTS USAGE_PLUGIN_FILES)
    set(usage_path "${PROJECT_ROOT}/plugins/page-usage/${usage_file}")
    set_source_files_properties("${usage_path}" PROPERTIES QT_RESOURCE_ALIAS "usage/${usage_file}")
    list(APPEND USAGE_PREVIEW_RESOURCES "${usage_path}")
endforeach()
qt_add_resources(XiaoJiPreview preview_usage PREFIX /plugin-examples FILES ${USAGE_PREVIEW_RESOURCES})
set(OVERLAY_PLUGIN_FILES plugin.json Background.qml TitleBarToggle.qml Panel.qml Window.qml Lock.qml Settings.qml WaveStudio.qml
    icons/overlay.svg ui/OverlayDefaults.js ui/RateMeter.js ui/OverlayModel.qml ui/OverlayOptions.qml
    ui/OverlayColorPicker.qml ui/IslandCapsuleBar.qml ui/IslandDrawer.qml ui/OverlayStatusBlock.qml ui/OverlayLockButton.qml
    ui/IslandNotificationBanner.qml ui/IslandNotificationList.qml ui/WaveStudioPanel.qml)
set(OVERLAY_PREVIEW_RESOURCES)
foreach(overlay_file IN LISTS OVERLAY_PLUGIN_FILES)
    set(overlay_path "${PROJECT_ROOT}/plugins/page-overlay/${overlay_file}")
    set_source_files_properties("${overlay_path}" PROPERTIES QT_RESOURCE_ALIAS "overlay/${overlay_file}")
    list(APPEND OVERLAY_PREVIEW_RESOURCES "${overlay_path}")
endforeach()
qt_add_resources(XiaoJiPreview preview_overlay PREFIX /plugin-examples FILES ${OVERLAY_PREVIEW_RESOURCES})
set_source_files_properties("${PROJECT_ROOT}/plugins/driver-xiaoji/icons/driver.svg" PROPERTIES QT_RESOURCE_ALIAS "driver-xiaoji/icons/driver.svg")
set_source_files_properties("${PROJECT_ROOT}/plugins/driver-dd/icons/driver.svg" PROPERTIES QT_RESOURCE_ALIAS "driver-dd/icons/driver.svg")
set_source_files_properties("${PROJECT_ROOT}/plugins/driver-usb/icons/usb.svg" PROPERTIES QT_RESOURCE_ALIAS "driver-usb/icons/usb.svg")
qt_add_resources(XiaoJiPreview preview_driver_icons PREFIX /plugin-examples
    FILES "${PROJECT_ROOT}/plugins/driver-xiaoji/icons/driver.svg"
          "${PROJECT_ROOT}/plugins/driver-dd/icons/driver.svg"
          "${PROJECT_ROOT}/plugins/driver-usb/icons/usb.svg"
)
qt_finalize_executable(XiaoJiPreview)

get_target_property(_preview_link_libs XiaoJiPreview LINK_LIBRARIES)
if(_preview_link_libs)
    list(REMOVE_ITEM _preview_link_libs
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
    set_property(TARGET XiaoJiPreview PROPERTY LINK_LIBRARIES "${_preview_link_libs}")
endif()
