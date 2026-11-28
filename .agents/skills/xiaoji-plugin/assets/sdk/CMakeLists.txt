cmake_minimum_required(VERSION 3.20)
project(XiaoJiPluginSDK VERSION 1.0.0 LANGUAGES C CXX)

add_library(XiaoJiPluginSDK INTERFACE)
add_library(XiaoJi::PluginSDK ALIAS XiaoJiPluginSDK)
target_include_directories(XiaoJiPluginSDK INTERFACE ${CMAKE_CURRENT_SOURCE_DIR}/include)
target_compile_features(XiaoJiPluginSDK INTERFACE cxx_std_20)

include(cmake/XiaoJiPlugin.cmake)
