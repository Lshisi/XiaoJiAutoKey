#!/usr/bin/env bash
set -euo pipefail

if [[ $# -gt 1 || ( $# -eq 1 && "$1" != "--build-only" ) ]]; then
    echo "用法: $0 [--build-only]" >&2
    exit 2
fi

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
qt_version="$(tr -d '\r\n' < "${project_root}/cmake/QtVersion.txt")"
qt_prefix="${QT_PREFIX_PATH:-${HOME}/Qt/${qt_version}/macos}"
macos_sdk="${MACOS_SDK_PATH:-}"
# Qt 6.8 的链接依赖包含 AGL，优先在本机已装的 SDK 中找兼容版本。
if [[ -z "$macos_sdk" ]]; then
    active_sdk="$(xcrun --sdk macosx --show-sdk-path)"
    for sdk in "$active_sdk" "$(dirname "$active_sdk")"/MacOSX*.sdk /Library/Developer/CommandLineTools/SDKs/MacOSX*.sdk; do
        if [[ -d "$sdk/System/Library/Frameworks/AGL.framework" ]]; then
            macos_sdk="$sdk"
            break
        fi
    done
    macos_sdk="${macos_sdk:-$active_sdk}"
fi
build_dir="${project_root}/build-qt6/preview-macos"

cmake -S "${project_root}/preview" -B "${build_dir}" \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_OSX_SYSROOT="${macos_sdk}" \
    -DCMAKE_OSX_DEPLOYMENT_TARGET=12.0 \
    -DQt6_DIR="${qt_prefix}/lib/cmake/Qt6"
cmake --build "${build_dir}" --parallel 4

if [[ "${1:-}" != "--build-only" ]]; then
    exec "${build_dir}/XiaoJiPreview.app/Contents/MacOS/XiaoJiPreview"
fi
