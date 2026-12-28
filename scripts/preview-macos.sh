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
build_dir="${project_root}/build-qt6/preview-macos"

sysroot_args=()
if [[ -n "${macos_sdk}" ]]; then
    sysroot_args=(-DCMAKE_OSX_SYSROOT="${macos_sdk}")
fi

cmake -S "${project_root}/preview" -B "${build_dir}" \
    -DCMAKE_BUILD_TYPE=Release \
    "${sysroot_args[@]}" \
    -DCMAKE_OSX_DEPLOYMENT_TARGET=14.4 \
    -DQt6_DIR="${qt_prefix}/lib/cmake/Qt6"
cmake --build "${build_dir}" --parallel 4

if [[ "${1:-}" != "--build-only" ]]; then
    exec "${build_dir}/XiaoJiPreview.app/Contents/MacOS/XiaoJiPreview"
fi
