cmake_minimum_required(VERSION 3.20)
project(XiaoJiPluginPet LANGUAGES CXX)
set(XIAOJI_PLUGIN_SDK "${CMAKE_CURRENT_SOURCE_DIR}/../../sdk" CACHE PATH "XiaoJi Plugin SDK source")
if(NOT TARGET XiaoJi::PluginSDK)
    add_subdirectory("${XIAOJI_PLUGIN_SDK}" "${CMAKE_CURRENT_BINARY_DIR}/sdk")
endif()
xiaoji_add_plugin(XiaoJiPluginPet MANIFEST "${CMAKE_CURRENT_SOURCE_DIR}/plugin.json"
    OUTPUT_NAME xiaoji-pet SOURCES src/Plugin.cpp src/Mcp.cpp src/Vfx.cpp
    LIBRARIES ws2_32 windowsapp
    RESOURCES "${CMAKE_CURRENT_SOURCE_DIR}/ui" "${CMAKE_CURRENT_SOURCE_DIR}/icons"
        "${CMAKE_CURRENT_SOURCE_DIR}/skins" "${CMAKE_CURRENT_SOURCE_DIR}/third_party")
target_compile_features(XiaoJiPluginPet PRIVATE cxx_std_20)
# Windows SDK 19041 的 C++/WinRT 头仍依赖 experimental/coroutine。
set(_pet_win_sdk "${CMAKE_VS_WINDOWS_TARGET_PLATFORM_VERSION}")
if(NOT _pet_win_sdk AND DEFINED ENV{WindowsSDKVersion})
    string(REGEX REPLACE "\\\\$" "" _pet_win_sdk "$ENV{WindowsSDKVersion}")
endif()
if(MSVC AND _pet_win_sdk AND _pet_win_sdk VERSION_LESS "10.0.20348.0")
    # 旧投影的异步模板在定义后才声明 wait_for，需保留旧版模板查找行为。
    target_compile_options(XiaoJiPluginPet PRIVATE /await /Zc:twoPhase-)
endif()
foreach(entry Main.qml Background.qml Pet.qml Menu.qml Toast.qml)
    add_custom_command(TARGET XiaoJiPluginPetPackage POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${CMAKE_CURRENT_SOURCE_DIR}/${entry}" "$<TARGET_FILE_DIR:XiaoJiPluginPet>"
        VERBATIM)
endforeach()
