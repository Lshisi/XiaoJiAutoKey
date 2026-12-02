#include "services/AppPaths.h"

#include <windows.h>

std::filesystem::path AppPaths::executablePath() {
    std::wstring path(32768, L'\0');
    const DWORD length = GetModuleFileNameW(nullptr, path.data(), static_cast<DWORD>(path.size()));
    if (!length || length >= path.size()) return {};
    path.resize(length);
    return path;
}

AppPaths::AppPaths()
    : exeDir_(executablePath().parent_path().wstring()),
      configPath_(std::filesystem::path(exeDir_) / L"config.json"),
      logsDir_(std::filesystem::path(exeDir_) / L"logs") {}

const std::wstring& AppPaths::exeDir() const noexcept {
    return exeDir_;
}

const std::filesystem::path& AppPaths::configPath() const noexcept {
    return configPath_;
}

const std::filesystem::path& AppPaths::logsDir() const noexcept {
    return logsDir_;
}
