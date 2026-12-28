cmake_minimum_required(VERSION 3.20)
project(XiaoJiPluginXiaoji VERSION 1.0.0 LANGUAGES C CXX)
set(XIAOJI_PLUGIN_SDK "${CMAKE_CURRENT_SOURCE_DIR}/../../sdk" CACHE PATH "XiaoJi Plugin SDK source")
if(NOT TARGET XiaoJi::PluginSDK)
    add_subdirectory("${XIAOJI_PLUGIN_SDK}" "${CMAKE_CURRENT_BINARY_DIR}/sdk")
endif()
# 同一份设备实现按调用方的运行库分别编译，独立插件及管理工具始终使用静态运行库。
function(xiaoji_add_native_library target runtime)
    set(native_dir "${CMAKE_CURRENT_FUNCTION_LIST_DIR}/third_party/xiaoji")
    add_library(${target} STATIC "${native_dir}/xiaoji_native.cpp")
    target_include_directories(${target} PUBLIC "${native_dir}")
    target_compile_features(${target} PUBLIC cxx_std_20)
    target_compile_definitions(${target} PRIVATE UNICODE _UNICODE)
    target_link_libraries(${target} PUBLIC setupapi cfgmgr32 newdev advapi32 shell32 ole32)
    set_target_properties(${target} PROPERTIES AUTOMOC OFF AUTORCC OFF AUTOUIC OFF)
    if(MSVC)
        target_compile_options(${target} PRIVATE /utf-8 /W4 /permissive-)
        set_property(TARGET ${target} PROPERTY MSVC_RUNTIME_LIBRARY "${runtime}")
    endif()
endfunction()
xiaoji_add_native_library(XiaoJiPluginNative "MultiThreaded$<$<CONFIG:Debug>:Debug>")
if(DEFINED xiaoji_host_runtime AND NOT xiaoji_host_runtime STREQUAL "MultiThreaded$<$<CONFIG:Debug>:Debug>")
    xiaoji_add_native_library(XiaoJiHostNative "${xiaoji_host_runtime}")
endif()
xiaoji_add_plugin(XiaoJiPluginXiaoji MANIFEST "${CMAKE_CURRENT_SOURCE_DIR}/plugin.json"
    OUTPUT_NAME xiaoji-plugin-xiaoji
    SOURCES src/Plugin.cpp src/XiaojiDriver.cpp src/XiaojiKeyMap.cpp
    LIBRARIES XiaoJiPluginNative user32
    RESOURCES "${CMAKE_CURRENT_SOURCE_DIR}/icons")
target_include_directories(XiaoJiPluginXiaoji PRIVATE src)

add_executable(XiaoJiPluginManager third_party/xiaoji/management_cli.cpp)
target_link_libraries(XiaoJiPluginManager PRIVATE XiaoJiPluginNative wintrust crypt32)
set_target_properties(XiaoJiPluginManager PROPERTIES OUTPUT_NAME xiaoji AUTOMOC OFF AUTORCC OFF AUTOUIC OFF)
target_compile_definitions(XiaoJiPluginManager PRIVATE UNICODE _UNICODE)
if(MSVC)
    target_compile_options(XiaoJiPluginManager PRIVATE /utf-8 /W4 /permissive-)
    set_property(TARGET XiaoJiPluginManager PROPERTY MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()
find_program(XIAOJI_PLUGIN_POWERSHELL NAMES powershell.exe REQUIRED)
set(XIAOJI_PLUGIN_INSTALLER "${CMAKE_CURRENT_BINARY_DIR}/installer/xiaoji-setup.exe")
add_custom_command(OUTPUT "${XIAOJI_PLUGIN_INSTALLER}"
    # 安装器仅引用 .NET 框架，不继承 MSBuild 生成的本机 C++ 库搜索路径。
    COMMAND "${CMAKE_COMMAND}" -E env --unset=LIB "${XIAOJI_PLUGIN_POWERSHELL}" -NoProfile -NonInteractive -ExecutionPolicy Bypass
        -File "${CMAKE_CURRENT_SOURCE_DIR}/scripts/build-xiaoji-installer.ps1" -OutputPath "${XIAOJI_PLUGIN_INSTALLER}"
    DEPENDS scripts/build-xiaoji-installer.ps1 third_party/xiaoji/LocalInstaller.cs
        third_party/xiaoji/LocalSetup.cs third_party/xiaoji/DriverStore.cs
        third_party/xiaoji/driver/xiaoji.inf third_party/xiaoji/driver/xiaoji.dll
        third_party/xiaoji/driver/xiaoji.cat third_party/xiaoji/driver/payload.json
    VERBATIM)
add_custom_target(XiaoJiPluginInstaller DEPENDS "${XIAOJI_PLUGIN_INSTALLER}")
add_dependencies(XiaoJiPluginXiaojiPackage XiaoJiPluginManager XiaoJiPluginInstaller)
add_custom_command(TARGET XiaoJiPluginXiaojiPackage POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E make_directory "$<TARGET_FILE_DIR:XiaoJiPluginXiaoji>/driver/xiaoji"
    COMMAND ${CMAKE_COMMAND} -E copy_if_different "$<TARGET_FILE:XiaoJiPluginManager>" "$<TARGET_FILE_DIR:XiaoJiPluginXiaoji>/driver/xiaoji/xiaoji.exe"
    COMMAND ${CMAKE_COMMAND} -E copy_if_different "${XIAOJI_PLUGIN_INSTALLER}" "$<TARGET_FILE_DIR:XiaoJiPluginXiaoji>/driver/xiaoji/xiaoji-setup.exe"
    VERBATIM)
foreach(license LICENSE-AGPL-3.0 LICENSE-HIDMaestro-MIT)
    add_custom_command(TARGET XiaoJiPluginXiaojiPackage POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${CMAKE_CURRENT_SOURCE_DIR}/third_party/xiaoji/${license}" "$<TARGET_FILE_DIR:XiaoJiPluginXiaoji>/driver/xiaoji/${license}"
        VERBATIM)
endforeach()
if(XIAOJI_SIGNED_DRIVER_DIR)
    foreach(payload xiaoji.inf xiaoji.dll xiaoji.cat)
        if(NOT EXISTS "${XIAOJI_SIGNED_DRIVER_DIR}/${payload}")
            message(FATAL_ERROR "Signed XiaojiDriver package is incomplete: ${payload}")
        endif()
        add_custom_command(TARGET XiaoJiPluginXiaojiPackage POST_BUILD
            COMMAND ${CMAKE_COMMAND} -E make_directory "$<TARGET_FILE_DIR:XiaoJiPluginXiaoji>/driver/xiaoji/package"
            COMMAND ${CMAKE_COMMAND} -E copy_if_different "${XIAOJI_SIGNED_DRIVER_DIR}/${payload}"
                "$<TARGET_FILE_DIR:XiaoJiPluginXiaoji>/driver/xiaoji/package/${payload}"
            VERBATIM)
    endforeach()
endif()
