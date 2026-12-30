#pragma once

#include <Windows.h>

#include <cstdint>
#include <string>
#include <string_view>

// 单开剑网3客户端当前角色与门派只读探测结果（不读取游戏进程内存，仅检查进程路径与本地数据文件）。
struct Jx3DetectedRole {
    bool clientRunning = false;
    DWORD processId = 0;
    std::wstring executableName;
    std::wstring clientDataRoot;
    std::string uid;
    std::wstring region;
    std::wstring server;
    std::wstring roleName;
    // -1 表示尚未识别门派；0 表示大侠（无门派）；>0 表示剑网3 dwForceID。
    int forceId = -1;
    // 对应小叽内置 21 门派 ID（如 "cangjian"、"wuxiang"）；大侠或未识别时为空。
    std::string factionId;
    // 门派展示名称（如 L"藏剑"、L"无相楼"、L"大侠"）；未识别时为空。
    std::wstring factionName;
    // 命中来源标识（"my_userdata" / "my_dungeon" / "my_rolestat" / "combat_log" / "fight_stat" / "userdata_only"）。
    std::string source;
    std::uint64_t updatedAtEpochSec = 0;
    // 角色本地数据活跃时间是否不早于当前客户端进程启动时间（区分本次已登录进角色与刚启动尚在选人页）。
    bool loggedInDuringSession = false;

    [[nodiscard]] bool hasRole() const noexcept {
        return !roleName.empty();
    }

    [[nodiscard]] bool hasFaction() const noexcept {
        return !factionId.empty() || forceId == 0;
    }

    [[nodiscard]] bool operator==(const Jx3DetectedRole& other) const noexcept {
        return clientRunning == other.clientRunning
            && processId == other.processId
            && executableName == other.executableName
            && uid == other.uid
            && region == other.region
            && server == other.server
            && roleName == other.roleName
            && forceId == other.forceId
            && factionId == other.factionId
            && source == other.source
            && loggedInDuringSession == other.loggedInDuringSession;
    }

    [[nodiscard]] bool operator!=(const Jx3DetectedRole& other) const noexcept {
        return !(*this == other);
    }
};

// 将剑网3底层 dwForceID 映射为小叽内置门派 ID（未知或大侠返回空串）。
[[nodiscard]] std::string Jx3ForceIdToFactionId(int forceId);

// 将剑网3底层 dwForceID 映射为中文门派名（0 返回 L"大侠"，未知返回空串）。
[[nodiscard]] std::wstring Jx3ForceIdToDisplayName(int forceId);

// 将剑网3心法 ID（涵盖旗舰端 5 位心法与无界端 6 位心法）映射为 dwForceID，未知返回 -1。
[[nodiscard]] int Jx3KungfuIdToForceId(int kungfuId) noexcept;

// 探测当前运行中的单开剑网3客户端及其登录角色与门派（包含磁盘只读扫描，应在后台线程调用）。
[[nodiscard]] Jx3DetectedRole DetectCurrentJx3Role(HWND preferredForegroundWindow = nullptr);
