#pragma once

#include "AppTypes.h"

#include <cstdint>
#include <filesystem>
#include <mutex>
#include <string>

class ConfigStore {
public:
    explicit ConfigStore(std::filesystem::path configPath);

    [[nodiscard]] AppConfig Load() const;
    [[nodiscard]] std::string Serialize(const AppConfig& config) const;
    bool SaveSerialized(const std::string& content, std::wstring& error,
        std::uint32_t lockTimeoutMs = 30000) const;
    bool Save(const AppConfig& config, std::wstring& error,
        std::uint32_t lockTimeoutMs = 30000) const;
    bool RestoreFrom(const std::filesystem::path& sourcePath, std::wstring& error) const;
    [[nodiscard]] static bool IsValidConfigText(const std::string& content);
    [[nodiscard]] static bool IsValidConfigFile(const std::filesystem::path& path);

    [[nodiscard]] const std::filesystem::path& GetPath() const noexcept;
    void SetPath(std::filesystem::path newPath);

private:
    bool WriteAtomically(const std::string& content, std::wstring& error,
        std::uint32_t lockTimeoutMs = 30000) const;
    mutable std::mutex stateMutex_;
    std::filesystem::path configPath_;
    mutable std::string lastSavedContent_;
    mutable bool hasSavedContent_ = false;
};
