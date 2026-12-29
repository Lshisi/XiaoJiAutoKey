#include "Jx3RoleDetector.h"

#include "ForegroundWatcher.h"

#include <TlHelp32.h>

#include <algorithm>
#include <array>
#include <charconv>
#include <cmath>
#include <cstring>
#include <cwctype>
#include <filesystem>
#include <map>
#include <mutex>
#include <optional>
#include <unordered_map>
#include <vector>

namespace {

constexpr std::uint64_t kWindowsTicksPerSecond = 10000000ULL;
constexpr std::uint64_t kWindowsToUnixEpochTicks = 116444736000000000ULL;
constexpr std::uint64_t kSessionStartToleranceSec = 8;
constexpr std::size_t kMaxInfoFileBytes = 64 * 1024;
constexpr std::size_t kMaxCombatLogInspectBytes = 128 * 1024;

struct FactionMapping {
    int forceId;
    const char* factionId;
    const wchar_t* displayName;
};

constexpr std::array<FactionMapping, 21> kFactionMappings{{
    {1,   "shaolin",     L"少林"},
    {2,   "wanhua",      L"万花"},
    {3,   "tiance",      L"天策"},
    {4,   "chunyang",    L"纯阳"},
    {5,   "qixiu",       L"七秀"},
    {6,   "wudu",        L"五毒"},
    {7,   "tangmen",     L"唐门"},
    {8,   "cangjian",    L"藏剑"},
    {9,   "gaibang",     L"丐帮"},
    {10,  "mingjiao",    L"明教"},
    {21,  "cangyun",     L"苍云"},
    {22,  "changge",     L"长歌"},
    {23,  "badao",       L"霸刀"},
    {24,  "penglai",     L"蓬莱"},
    {25,  "lingxuege",   L"凌雪阁"},
    {211, "yantianzong", L"衍天宗"},
    {212, "yaozong",     L"药宗"},
    {213, "daozong",     L"刀宗"},
    {214, "wanling",     L"万灵"},
    {215, "duanshi",     L"段氏"},
    {221, "wuxiang",     L"无相楼"},
}};

bool IsKnownForceId(int forceId) noexcept {
    if (forceId == 0) return true;
    for (const auto& item : kFactionMappings) {
        if (item.forceId == forceId) return true;
    }
    return false;
}

std::uint64_t FileTimeToUnixSeconds(const FILETIME& ft) noexcept {
    const std::uint64_t ticks =
        (static_cast<std::uint64_t>(ft.dwHighDateTime) << 32) | static_cast<std::uint64_t>(ft.dwLowDateTime);
    if (ticks <= kWindowsToUnixEpochTicks) return 0;
    return (ticks - kWindowsToUnixEpochTicks) / kWindowsTicksPerSecond;
}

std::wstring ToLowerWide(std::wstring text) {
    std::transform(text.begin(), text.end(), text.begin(),
        [](wchar_t ch) { return static_cast<wchar_t>(std::towlower(ch)); });
    return text;
}

std::string ToLowerAscii(std::string_view text) {
    std::string out(text);
    std::transform(out.begin(), out.end(), out.begin(), [](unsigned char ch) {
        return static_cast<char>(ch >= 'A' && ch <= 'Z' ? (ch - 'A' + 'a') : ch);
    });
    return out;
}

std::string WideToUtf8(std::wstring_view wide) {
    if (wide.empty()) return {};
    const int needed = ::WideCharToMultiByte(
        CP_UTF8, 0, wide.data(), static_cast<int>(wide.size()), nullptr, 0, nullptr, nullptr);
    if (needed <= 0) return {};
    std::string out(static_cast<std::size_t>(needed), '\0');
    ::WideCharToMultiByte(
        CP_UTF8, 0, wide.data(), static_cast<int>(wide.size()), out.data(), needed, nullptr, nullptr);
    return out;
}

std::wstring DecodeBytesWithCodePage(std::string_view bytes, UINT codePage, DWORD flags = 0) {
    if (bytes.empty()) return {};
    const int needed = ::MultiByteToWideChar(
        codePage, flags, bytes.data(), static_cast<int>(bytes.size()), nullptr, 0);
    if (needed <= 0) return {};
    std::wstring out(static_cast<std::size_t>(needed), L'\0');
    ::MultiByteToWideChar(
        codePage, flags, bytes.data(), static_cast<int>(bytes.size()), out.data(), needed);
    return out;
}

// 剑网3国服 Lua 数据文件默认采用 CP936 (GBK) 编码；带 UTF-8 BOM 时按 UTF-8 解码，繁体目录按 CP950 解码。
std::wstring DecodeJx3LuaString(std::string_view bytes, UINT preferredCodePage = 936) {
    if (bytes.empty()) return {};
    if (bytes.size() >= 3
        && static_cast<unsigned char>(bytes[0]) == 0xEF
        && static_cast<unsigned char>(bytes[1]) == 0xBB
        && static_cast<unsigned char>(bytes[2]) == 0xBF) {
        return DecodeBytesWithCodePage(bytes.substr(3), CP_UTF8);
    }
    std::wstring decoded = DecodeBytesWithCodePage(bytes, preferredCodePage, MB_ERR_INVALID_CHARS);
    if (!decoded.empty()) return decoded;
    decoded = DecodeBytesWithCodePage(bytes, CP_UTF8, MB_ERR_INVALID_CHARS);
    if (!decoded.empty()) return decoded;
    return DecodeBytesWithCodePage(bytes, preferredCodePage, 0);
}

std::string EncodeWideWithCodePage(std::wstring_view wide, UINT codePage) {
    if (wide.empty()) return {};
    const int needed = ::WideCharToMultiByte(
        codePage, 0, wide.data(), static_cast<int>(wide.size()), nullptr, 0, nullptr, nullptr);
    if (needed <= 0) return {};
    std::string out(static_cast<std::size_t>(needed), '\0');
    ::WideCharToMultiByte(
        codePage, 0, wide.data(), static_cast<int>(wide.size()), out.data(), needed, nullptr, nullptr);
    return out;
}

// 清理跨服或后缀形式（如 "角色名·服务器" 或 "角色名@服务器"）。
std::wstring NormalizeRoleName(std::wstring name) {
    const auto dotPos = name.find(L'·');
    if (dotPos != std::wstring::npos && dotPos > 0) {
        name.resize(dotPos);
    }
    const auto atPos = name.find(L'@');
    if (atPos != std::wstring::npos && atPos > 0) {
        name.resize(atPos);
    }
    while (!name.empty() && std::iswspace(name.back())) name.pop_back();
    std::size_t start = 0;
    while (start < name.size() && std::iswspace(name[start])) ++start;
    return start > 0 ? name.substr(start) : name;
}

std::uint64_t QueryPathWriteEpochSec(const std::filesystem::path& target) noexcept {
    WIN32_FILE_ATTRIBUTE_DATA data{};
    if (!::GetFileAttributesExW(target.c_str(), GetFileExInfoStandard, &data)) {
        return 0;
    }
    return FileTimeToUnixSeconds(data.ftLastWriteTime);
}

bool ReadFileShared(const std::filesystem::path& filePath,
    std::size_t maxBytes,
    std::string& outContent,
    std::uint64_t* outWriteEpochSec = nullptr) {
    outContent.clear();
    if (outWriteEpochSec) *outWriteEpochSec = 0;

    HANDLE handle = ::CreateFileW(
        filePath.c_str(),
        GENERIC_READ,
        FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL | FILE_FLAG_SEQUENTIAL_SCAN,
        nullptr);
    if (handle == INVALID_HANDLE_VALUE) {
        return false;
    }

    FILETIME writeFt{};
    if (outWriteEpochSec && ::GetFileTime(handle, nullptr, nullptr, &writeFt)) {
        *outWriteEpochSec = FileTimeToUnixSeconds(writeFt);
    }

    LARGE_INTEGER fileSize{};
    if (!::GetFileSizeEx(handle, &fileSize) || fileSize.QuadPart <= 0) {
        ::CloseHandle(handle);
        return false;
    }

    const auto toRead = static_cast<DWORD>(
        std::min<std::uint64_t>(static_cast<std::uint64_t>(fileSize.QuadPart), maxBytes));
    outContent.resize(toRead);
    DWORD bytesRead = 0;
    const BOOL ok = ::ReadFile(handle, outContent.data(), toRead, &bytesRead, nullptr);
    ::CloseHandle(handle);
    if (!ok) {
        outContent.clear();
        return false;
    }
    outContent.resize(bytesRead);
    return !outContent.empty();
}

struct RunningClientProcess {
    DWORD processId = 0;
    std::wstring exeName;
    std::filesystem::path exePath;
    std::uint64_t startEpochSec = 0;
};

std::optional<RunningClientProcess> InspectJx3Process(DWORD processId) {
    if (processId == 0 || processId == ::GetCurrentProcessId()) return std::nullopt;
    HANDLE process = ::OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, processId);
    if (process == nullptr) return std::nullopt;

    wchar_t pathBuffer[2048]{};
    DWORD size = static_cast<DWORD>(std::size(pathBuffer));
    const BOOL pathOk = ::QueryFullProcessImageNameW(process, 0, pathBuffer, &size);

    FILETIME createFt{}, exitFt{}, kernelFt{}, userFt{};
    const BOOL timeOk = ::GetProcessTimes(process, &createFt, &exitFt, &kernelFt, &userFt);
    ::CloseHandle(process);

    if (!pathOk || size == 0) return std::nullopt;

    std::filesystem::path fullPath(std::wstring(pathBuffer, size));
    std::wstring lowerName = ToLowerWide(fullPath.filename().wstring());
    if (!ForegroundWatcher::MatchesBuiltInProcessName(lowerName)) {
        return std::nullopt;
    }

    RunningClientProcess info;
    info.processId = processId;
    info.exeName = std::move(lowerName);
    info.exePath = std::move(fullPath);
    info.startEpochSec = timeOk ? FileTimeToUnixSeconds(createFt) : 0;
    return info;
}

std::optional<RunningClientProcess> FindRunningJx3Process(HWND preferredWindow) {
    const HWND foreground = preferredWindow != nullptr ? preferredWindow : ::GetForegroundWindow();
    if (foreground != nullptr) {
        DWORD fgPid = 0;
        if (::GetWindowThreadProcessId(foreground, &fgPid) != 0 && fgPid != 0) {
            if (auto matched = InspectJx3Process(fgPid)) {
                return matched;
            }
        }
    }

    HANDLE snapshot = ::CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snapshot == INVALID_HANDLE_VALUE) return std::nullopt;

    PROCESSENTRY32W entry{};
    entry.dwSize = sizeof(entry);
    std::optional<RunningClientProcess> best;
    if (::Process32FirstW(snapshot, &entry)) {
        do {
            const std::wstring lowerExe = ToLowerWide(entry.szExeFile);
            if (!ForegroundWatcher::MatchesBuiltInProcessName(lowerExe)) continue;
            auto candidate = InspectJx3Process(entry.th32ProcessID);
            if (!candidate) continue;
            if (!best || candidate->startEpochSec >= best->startEpochSec) {
                best = std::move(candidate);
            }
        } while (::Process32NextW(snapshot, &entry));
    }
    ::CloseHandle(snapshot);
    return best;
}

std::filesystem::path ResolveClientDataRoot(const std::filesystem::path& exePath) {
    std::error_code ec;
    std::filesystem::path current = exePath.parent_path();
    for (int depth = 0; depth < 4 && !current.empty(); ++depth) {
        if (std::filesystem::is_directory(current / L"userdata", ec)
            || std::filesystem::is_directory(current / L"interface", ec)) {
            return current;
        }
        const auto parent = current.parent_path();
        if (parent == current) break;
        current = parent;
    }
    return {};
}

// 解析茗伊 info.jx3dat 的扁平明文 Lua 表（如 return {name="...",server="...",time=12345,uid="..."}）。
std::unordered_map<std::string, std::string> ParseFlatLuaInfoTable(std::string_view content) {
    std::unordered_map<std::string, std::string> fields;
    if (content.size() >= 3
        && static_cast<unsigned char>(content[0]) == 0xEF
        && static_cast<unsigned char>(content[1]) == 0xBB
        && static_cast<unsigned char>(content[2]) == 0xBF) {
        content.remove_prefix(3);
    }

    const auto openBrace = content.find('{');
    if (openBrace == std::string_view::npos) return fields;
    std::size_t pos = openBrace + 1;
    const std::size_t n = content.size();

    auto skipSpaceAndComma = [&]() {
        while (pos < n) {
            const char c = content[pos];
            if (c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == ',') {
                ++pos;
            } else if (c == '-' && pos + 1 < n && content[pos + 1] == '-') {
                pos += 2;
                while (pos < n && content[pos] != '\n') ++pos;
            } else {
                break;
            }
        }
    };

    auto readQuotedString = [&](char quote) -> std::string {
        std::string out;
        ++pos;  // skip opening quote
        while (pos < n) {
            const char c = content[pos++];
            if (c == quote) break;
            if (c == '\\' && pos < n) {
                const char esc = content[pos++];
                switch (esc) {
                case 'n': out.push_back('\n'); break;
                case 'r': out.push_back('\r'); break;
                case 't': out.push_back('\t'); break;
                case '\\': out.push_back('\\'); break;
                case '"': out.push_back('"'); break;
                case '\'': out.push_back('\''); break;
                default: out.push_back(esc); break;
                }
            } else {
                out.push_back(c);
            }
        }
        return out;
    };

    while (pos < n) {
        skipSpaceAndComma();
        if (pos >= n || content[pos] == '}') break;

        std::string key;
        if (content[pos] == '[') {
            ++pos;
            skipSpaceAndComma();
            if (pos < n && (content[pos] == '"' || content[pos] == '\'')) {
                key = readQuotedString(content[pos]);
            } else {
                const std::size_t start = pos;
                while (pos < n && content[pos] != ']') ++pos;
                key = std::string(content.substr(start, pos - start));
            }
            while (pos < n && content[pos] != ']') ++pos;
            if (pos < n && content[pos] == ']') ++pos;
        } else {
            const std::size_t start = pos;
            while (pos < n) {
                const unsigned char ch = static_cast<unsigned char>(content[pos]);
                if (std::isalnum(ch) || ch == '_') ++pos;
                else break;
            }
            if (pos == start) {
                ++pos;
                continue;
            }
            key = std::string(content.substr(start, pos - start));
        }

        skipSpaceAndComma();
        if (pos >= n || content[pos] != '=') {
            while (pos < n && content[pos] != ',' && content[pos] != '}') ++pos;
            continue;
        }
        ++pos;  // skip '='
        skipSpaceAndComma();
        if (pos >= n) break;

        std::string value;
        if (content[pos] == '"' || content[pos] == '\'') {
            value = readQuotedString(content[pos]);
        } else if (content[pos] == '{') {
            int depth = 1;
            ++pos;
            while (pos < n && depth > 0) {
                if (content[pos] == '"' || content[pos] == '\'') {
                    (void)readQuotedString(content[pos]);
                    continue;
                }
                if (content[pos] == '{') ++depth;
                else if (content[pos] == '}') --depth;
                ++pos;
            }
            continue;
        } else {
            const std::size_t start = pos;
            while (pos < n && content[pos] != ',' && content[pos] != '}'
                && content[pos] != ' ' && content[pos] != '\t'
                && content[pos] != '\r' && content[pos] != '\n') {
                ++pos;
            }
            value = std::string(content.substr(start, pos - start));
        }

        if (!key.empty()) {
            fields[std::move(key)] = std::move(value);
        }
    }
    return fields;
}

// 动态绑定 Windows 10/11 系统自带的 winsqlite3.dll，零外部编译依赖、只读参数化查询。
class WinSqlite3 final {
public:
    struct sqlite3;
    struct sqlite3_stmt;

    static constexpr int kSqliteOk = 0;
    static constexpr int kSqliteRow = 100;
    static constexpr int kOpenReadonly = 0x00000001;
    static constexpr int kOpenNomutex = 0x00008000;

    static const WinSqlite3& instance() {
        static WinSqlite3 inst;
        return inst;
    }

    [[nodiscard]] bool available() const noexcept { return ready_; }

    using OpenV2Fn = int(__stdcall*)(const char*, sqlite3**, int, const char*);
    using CloseFn = int(__stdcall*)(sqlite3*);
    using BusyTimeoutFn = int(__stdcall*)(sqlite3*, int);
    using PrepareV2Fn = int(__stdcall*)(sqlite3*, const char*, int, sqlite3_stmt**, const char**);
    using BindTextFn = int(__stdcall*)(sqlite3_stmt*, int, const char*, int, void(__stdcall*)(void*));
    using StepFn = int(__stdcall*)(sqlite3_stmt*);
    using ColumnBlobFn = const void*(__stdcall*)(sqlite3_stmt*, int);
    using ColumnBytesFn = int(__stdcall*)(sqlite3_stmt*, int);
    using ColumnIntFn = int(__stdcall*)(sqlite3_stmt*, int);
    using FinalizeFn = int(__stdcall*)(sqlite3_stmt*);

    OpenV2Fn openV2 = nullptr;
    CloseFn closeDb = nullptr;
    BusyTimeoutFn busyTimeout = nullptr;
    PrepareV2Fn prepareV2 = nullptr;
    BindTextFn bindText = nullptr;
    StepFn step = nullptr;
    ColumnBlobFn columnBlob = nullptr;
    ColumnBytesFn columnBytes = nullptr;
    ColumnIntFn columnInt = nullptr;
    FinalizeFn finalize = nullptr;

private:
    WinSqlite3() {
        module_ = ::LoadLibraryExW(L"winsqlite3.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
        if (!module_) return;
        openV2 = reinterpret_cast<OpenV2Fn>(::GetProcAddress(module_, "sqlite3_open_v2"));
        closeDb = reinterpret_cast<CloseFn>(::GetProcAddress(module_, "sqlite3_close_v2"));
        if (!closeDb) {
            closeDb = reinterpret_cast<CloseFn>(::GetProcAddress(module_, "sqlite3_close"));
        }
        busyTimeout = reinterpret_cast<BusyTimeoutFn>(::GetProcAddress(module_, "sqlite3_busy_timeout"));
        prepareV2 = reinterpret_cast<PrepareV2Fn>(::GetProcAddress(module_, "sqlite3_prepare_v2"));
        bindText = reinterpret_cast<BindTextFn>(::GetProcAddress(module_, "sqlite3_bind_text"));
        step = reinterpret_cast<StepFn>(::GetProcAddress(module_, "sqlite3_step"));
        columnBlob = reinterpret_cast<ColumnBlobFn>(::GetProcAddress(module_, "sqlite3_column_blob"));
        columnBytes = reinterpret_cast<ColumnBytesFn>(::GetProcAddress(module_, "sqlite3_column_bytes"));
        columnInt = reinterpret_cast<ColumnIntFn>(::GetProcAddress(module_, "sqlite3_column_int"));
        finalize = reinterpret_cast<FinalizeFn>(::GetProcAddress(module_, "sqlite3_finalize"));

        ready_ = openV2 && closeDb && prepareV2 && bindText && step
            && columnBlob && columnBytes && columnInt && finalize;
    }

    HMODULE module_ = nullptr;
    bool ready_ = false;
};

// 从茗伊 EncodeByteData 序列化的 tAlertTodayVal BLOB 中提取 force (dwForceID)。
std::optional<int> ExtractForceFromMyEncodedBlob(const std::uint8_t* data, std::size_t size) noexcept {
    if (!data || size < 16) return std::nullopt;

    // EncodeByteData 中字符串键 "force" 编码为: 0x73 ('s'), uint16_le(5), "force"，
    // 随后跟 0 个或多个 0x00 分隔字节，再跟数值标记 0x6E ('n') 与小端 IEEE-754 double。
    constexpr std::array<std::uint8_t, 8> kForceKeyPattern{
        0x73, 0x05, 0x00, 'f', 'o', 'r', 'c', 'e'
    };

    for (std::size_t i = 0; i + kForceKeyPattern.size() + 9 <= size; ++i) {
        if (std::memcmp(data + i, kForceKeyPattern.data(), kForceKeyPattern.size()) != 0) {
            continue;
        }
        std::size_t p = i + kForceKeyPattern.size();
        while (p < size && data[p] == 0x00) ++p;
        if (p + 9 > size || data[p] != 0x6E) continue;
        double rawValue = 0.0;
        std::memcpy(&rawValue, data + p + 1, sizeof(double));
        if (!std::isfinite(rawValue) || rawValue < 0.0 || rawValue > 10000.0) continue;
        const int forceId = static_cast<int>(std::llround(rawValue));
        if (std::abs(rawValue - static_cast<double>(forceId)) > 1e-6) continue;
        if (IsKnownForceId(forceId)) {
            return forceId;
        }
    }
    return std::nullopt;
}

std::optional<int> QueryForceFromMyRoleUserdataDb(const std::filesystem::path& dbPath) {
    const auto& sql = WinSqlite3::instance();
    if (!sql.available()) return std::nullopt;
    std::error_code ec;
    if (!std::filesystem::is_regular_file(dbPath, ec)) return std::nullopt;

    const std::string utf8Path = WideToUtf8(dbPath.wstring());
    if (utf8Path.empty()) return std::nullopt;

    WinSqlite3::sqlite3* db = nullptr;
    if (sql.openV2(utf8Path.c_str(), &db,
            WinSqlite3::kOpenReadonly | WinSqlite3::kOpenNomutex, nullptr) != WinSqlite3::kSqliteOk
        || !db) {
        if (db) sql.closeDb(db);
        return std::nullopt;
    }
    if (sql.busyTimeout) sql.busyTimeout(db, 30);

    constexpr const char* kQuery = "SELECT value FROM data WHERE key = ?1 LIMIT 1";
    constexpr const char* kKey = "MY_RoleStatistics_RoleStat.tAlertTodayVal";
    WinSqlite3::sqlite3_stmt* stmt = nullptr;
    std::optional<int> result;
    if (sql.prepareV2(db, kQuery, -1, &stmt, nullptr) == WinSqlite3::kSqliteOk && stmt) {
        sql.bindText(stmt, 1, kKey, -1, nullptr);
        if (sql.step(stmt) == WinSqlite3::kSqliteRow) {
            const auto* blob = static_cast<const std::uint8_t*>(sql.columnBlob(stmt, 0));
            const int bytes = sql.columnBytes(stmt, 0);
            if (blob && bytes > 0) {
                result = ExtractForceFromMyEncodedBlob(blob, static_cast<std::size_t>(bytes));
            }
        }
        sql.finalize(stmt);
    }
    sql.closeDb(db);
    return result;
}

std::optional<int> QueryForceFromMyGlobalTableDb(
    const std::filesystem::path& dbPath,
    const char* sqlText,
    std::wstring_view roleName,
    std::wstring_view serverName) {
    const auto& sql = WinSqlite3::instance();
    if (!sql.available() || roleName.empty()) return std::nullopt;
    std::error_code ec;
    if (!std::filesystem::is_regular_file(dbPath, ec)) return std::nullopt;

    const std::string utf8Path = WideToUtf8(dbPath.wstring());
    const std::string utf8Role = WideToUtf8(roleName);
    const std::string utf8Server = WideToUtf8(serverName);
    if (utf8Path.empty() || utf8Role.empty()) return std::nullopt;

    WinSqlite3::sqlite3* db = nullptr;
    if (sql.openV2(utf8Path.c_str(), &db,
            WinSqlite3::kOpenReadonly | WinSqlite3::kOpenNomutex, nullptr) != WinSqlite3::kSqliteOk
        || !db) {
        if (db) sql.closeDb(db);
        return std::nullopt;
    }
    if (sql.busyTimeout) sql.busyTimeout(db, 30);

    WinSqlite3::sqlite3_stmt* stmt = nullptr;
    std::optional<int> result;
    if (sql.prepareV2(db, sqlText, -1, &stmt, nullptr) == WinSqlite3::kSqliteOk && stmt) {
        sql.bindText(stmt, 1, utf8Role.c_str(), -1, nullptr);
        sql.bindText(stmt, 2, utf8Server.c_str(), -1, nullptr);
        if (sql.step(stmt) == WinSqlite3::kSqliteRow) {
            const int rawForce = sql.columnInt(stmt, 0);
            if (IsKnownForceId(rawForce)) {
                result = rawForce;
            }
        }
        sql.finalize(stmt);
    }
    sql.closeDb(db);
    return result;
}

// 在 JCL 战斗日志或 fight_stat 明文 Lua 事件记录中查找角色名紧邻的门派 / 心法 ID。
std::optional<int> ExtractForceNearRoleInLuaText(
    std::string_view content,
    std::wstring_view roleName,
    UINT codePage) {
    if (content.empty() || roleName.empty()) return std::nullopt;

    const std::array<std::string, 2> needles{
        "\"" + EncodeWideWithCodePage(roleName, codePage) + "\"",
        "\"" + WideToUtf8(roleName) + "\""
    };

    for (const auto& needle : needles) {
        if (needle.size() <= 2) continue;
        std::size_t searchFrom = 0;
        while (searchFrom < content.size()) {
            const auto pos = content.find(needle, searchFrom);
            if (pos == std::string_view::npos) break;
            searchFrom = pos + needle.size();

            // 向后扫描同一表项内紧跟的最多 3 个整数，检查 forceId 与 kungfuId 对（如 "角色名", 8, 10144）。
            std::size_t cursor = searchFrom;
            const std::size_t limit = std::min(content.size(), searchFrom + 96);
            std::array<int, 3> numbers{};
            std::size_t numCount = 0;
            while (cursor < limit && numCount < numbers.size()) {
                const char c = content[cursor];
                if (c == '}' || c == '\n' || c == '\r' || c == '"') break;
                if (c >= '0' && c <= '9') {
                    const std::size_t numStart = cursor;
                    while (cursor < limit && content[cursor] >= '0' && content[cursor] <= '9') ++cursor;
                    int parsed = -1;
                    const auto slice = content.substr(numStart, cursor - numStart);
                    auto [ptr, ec] = std::from_chars(slice.data(), slice.data() + slice.size(), parsed);
                    if (ec == std::errc{} && ptr == slice.data() + slice.size()) {
                        numbers[numCount++] = parsed;
                    }
                } else {
                    ++cursor;
                }
            }

            if (numCount >= 2) {
                const int kungfuForce = Jx3KungfuIdToForceId(numbers[1]);
                if (kungfuForce > 0 && (numbers[0] == kungfuForce || IsKnownForceId(numbers[0]))) {
                    return numbers[0] > 0 ? numbers[0] : kungfuForce;
                }
            }
            for (std::size_t i = 0; i < numCount; ++i) {
                const int kungfuForce = Jx3KungfuIdToForceId(numbers[i]);
                if (kungfuForce > 0) return kungfuForce;
            }
        }
    }
    return std::nullopt;
}

std::optional<int> QueryForceFromRecentTextDir(
    const std::filesystem::path& dirPath,
    std::wstring_view extFilter,
    std::wstring_view roleName,
    UINT codePage) {
    std::error_code ec;
    if (!std::filesystem::is_directory(dirPath, ec)) return std::nullopt;

    struct CandidateFile {
        std::filesystem::path path;
        std::uint64_t writeSec = 0;
    };
    std::vector<CandidateFile> files;
    for (const auto& entry : std::filesystem::directory_iterator(
             dirPath, std::filesystem::directory_options::skip_permission_denied, ec)) {
        if (!entry.is_regular_file(ec)) continue;
        if (!extFilter.empty() && ToLowerWide(entry.path().extension().wstring()) != extFilter) {
            continue;
        }
        files.push_back(CandidateFile{entry.path(), QueryPathWriteEpochSec(entry.path())});
    }
    std::sort(files.begin(), files.end(), [](const CandidateFile& a, const CandidateFile& b) {
        return a.writeSec > b.writeSec;
    });

    const std::size_t inspectCount = std::min<std::size_t>(files.size(), 3);
    std::string content;
    for (std::size_t i = 0; i < inspectCount; ++i) {
        if (!ReadFileShared(files[i].path, kMaxCombatLogInspectBytes, content)) continue;
        if (auto force = ExtractForceNearRoleInLuaText(content, roleName, codePage)) {
            return force;
        }
    }
    return std::nullopt;
}

struct MyRoleEntry {
    std::filesystem::path roleDir;
    std::string uid;
    std::string edition;
    UINT codePage = 936;
    std::wstring region;
    std::wstring server;
    std::wstring roleName;
    std::uint64_t loginTimeSec = 0;
    std::uint64_t activeTimeSec = 0;
};

struct NativeRoleEntry {
    std::wstring region;
    std::wstring server;
    std::wstring roleName;
    std::uint64_t activeTimeSec = 0;
};

bool ParseMyRoleDirName(const std::wstring& dirName, std::string& outUid, std::string& outEdition) {
    const auto atPos = dirName.find(L'@');
    if (atPos == std::wstring::npos || atPos == 0 || atPos + 1 >= dirName.size()) return false;
    outUid.clear();
    outUid.reserve(atPos);
    for (std::size_t i = 0; i < atPos; ++i) {
        const wchar_t ch = dirName[i];
        if (ch < L'0' || ch > L'9') return false;
        outUid.push_back(static_cast<char>(ch));
    }
    outEdition = ToLowerAscii(WideToUtf8(std::wstring_view(dirName).substr(atPos + 1)));
    return !outEdition.empty();
}

std::vector<MyRoleEntry> ScanMyDataRoles(const std::filesystem::path& myDataRoot) {
    std::vector<MyRoleEntry> roles;
    std::error_code ec;
    if (!std::filesystem::is_directory(myDataRoot, ec)) return roles;

    std::string rawInfo;
    for (const auto& entry : std::filesystem::directory_iterator(
             myDataRoot, std::filesystem::directory_options::skip_permission_denied, ec)) {
        if (!entry.is_directory(ec)) continue;
        std::string uid;
        std::string edition;
        const std::wstring folderName = entry.path().filename().wstring();
        if (!ParseMyRoleDirName(folderName, uid, edition)) continue;

        const auto infoPath = entry.path() / L"info.jx3dat";
        std::uint64_t infoWriteSec = 0;
        if (!ReadFileShared(infoPath, kMaxInfoFileBytes, rawInfo, &infoWriteSec)) continue;

        const auto fields = ParseFlatLuaInfoTable(rawInfo);
        const auto langIt = fields.find("lang");
        const UINT codePage = (langIt != fields.end() && ToLowerAscii(langIt->second) == "zhtw")
            || edition.rfind("zhtw", 0) == 0 ? 950U : 936U;

        const auto nameIt = fields.find("name");
        if (nameIt == fields.end() || nameIt->second.empty()) continue;

        MyRoleEntry role;
        role.roleDir = entry.path();
        role.uid = std::move(uid);
        role.edition = std::move(edition);
        role.codePage = codePage;
        role.roleName = NormalizeRoleName(DecodeJx3LuaString(nameIt->second, codePage));
        if (role.roleName.empty()) continue;

        if (auto it = fields.find("region"); it != fields.end()) {
            role.region = DecodeJx3LuaString(it->second, codePage);
        }
        if (auto it = fields.find("server"); it != fields.end()) {
            role.server = DecodeJx3LuaString(it->second, codePage);
        }
        if (auto it = fields.find("time"); it != fields.end()) {
            std::uint64_t parsedTime = 0;
            const auto& str = it->second;
            auto [ptr, parseEc] = std::from_chars(str.data(), str.data() + str.size(), parsedTime);
            if (parseEc == std::errc{} && ptr == str.data() + str.size()) {
                role.loginTimeSec = parsedTime;
            }
        }

        const std::uint64_t udbWriteSec =
            QueryPathWriteEpochSec(entry.path() / L"userdata" / L"userdata.db");
        role.loginTimeSec = std::max(role.loginTimeSec, infoWriteSec);
        role.activeTimeSec = std::max(role.loginTimeSec, udbWriteSec);
        roles.push_back(std::move(role));
    }
    return roles;
}

bool IsReservedUserdataFolder(const std::wstring& lowerName) {
    return lowerName == L"fight_stat"
        || lowerName == L"combat_logs"
        || lowerName == L"gkp"
        || lowerName == L"cache"
        || lowerName == L"logs"
        || lowerName == L"temp";
}

std::uint64_t ComputeNativeRoleDirActiveTime(const std::filesystem::path& roleDir) {
    std::uint64_t latest = QueryPathWriteEpochSec(roleDir);
    std::error_code ec;
    for (const auto& item : std::filesystem::directory_iterator(
             roleDir, std::filesystem::directory_options::skip_permission_denied, ec)) {
        latest = std::max(latest, QueryPathWriteEpochSec(item.path()));
        if (item.is_directory(ec)
            && ToLowerWide(item.path().filename().wstring()) == L"userpreferences") {
            for (const auto& prefItem : std::filesystem::directory_iterator(
                     item.path(), std::filesystem::directory_options::skip_permission_denied, ec)) {
                latest = std::max(latest, QueryPathWriteEpochSec(prefItem.path()));
            }
        }
    }
    return latest;
}

std::optional<NativeRoleEntry> ScanLatestNativeUserdataRole(const std::filesystem::path& userdataRoot) {
    std::error_code ec;
    if (!std::filesystem::is_directory(userdataRoot, ec)) return std::nullopt;

    std::optional<NativeRoleEntry> best;
    for (const auto& accountEntry : std::filesystem::directory_iterator(
             userdataRoot, std::filesystem::directory_options::skip_permission_denied, ec)) {
        if (!accountEntry.is_directory(ec)) continue;
        const std::wstring accountName = accountEntry.path().filename().wstring();
        if (IsReservedUserdataFolder(ToLowerWide(accountName))) continue;

        for (const auto& regionEntry : std::filesystem::directory_iterator(
                 accountEntry.path(), std::filesystem::directory_options::skip_permission_denied, ec)) {
            if (!regionEntry.is_directory(ec)) continue;
            const std::wstring regionName = regionEntry.path().filename().wstring();

            for (const auto& serverEntry : std::filesystem::directory_iterator(
                     regionEntry.path(), std::filesystem::directory_options::skip_permission_denied, ec)) {
                if (!serverEntry.is_directory(ec)) continue;
                const std::wstring serverName = serverEntry.path().filename().wstring();

                for (const auto& roleEntry : std::filesystem::directory_iterator(
                         serverEntry.path(), std::filesystem::directory_options::skip_permission_denied, ec)) {
                    if (!roleEntry.is_directory(ec)) continue;
                    const std::wstring roleName = NormalizeRoleName(roleEntry.path().filename().wstring());
                    if (roleName.empty() || ToLowerWide(roleName) == L"userpreferences") continue;

                    const std::uint64_t activeSec = ComputeNativeRoleDirActiveTime(roleEntry.path());
                    if (!best || activeSec > best->activeTimeSec) {
                        best = NativeRoleEntry{regionName, serverName, roleName, activeSec};
                    }
                }
            }
        }
    }
    return best;
}

struct CachedForceRecord {
    std::uint64_t activeTimeSec = 0;
    int forceId = -1;
    std::string source;
};

std::mutex& ForceCacheMutex() {
    static std::mutex mutex;
    return mutex;
}

std::map<std::wstring, CachedForceRecord>& ForceCache() {
    static std::map<std::wstring, CachedForceRecord> cache;
    return cache;
}

}  // namespace

std::string Jx3ForceIdToFactionId(int forceId) {
    for (const auto& item : kFactionMappings) {
        if (item.forceId == forceId) return item.factionId;
    }
    return {};
}

std::wstring Jx3ForceIdToDisplayName(int forceId) {
    if (forceId == 0) return L"大侠";
    for (const auto& item : kFactionMappings) {
        if (item.forceId == forceId) return item.displayName;
    }
    return {};
}

int Jx3KungfuIdToForceId(int kungfuId) noexcept {
    switch (kungfuId) {
    // 少林：洗髓经 / 易筋经（旗舰 & 无界）
    case 10002: case 10003: case 100053: case 100069: return 1;
    // 万花：花间游 / 离经易道
    case 10021: case 10028: case 100408: case 100411: return 2;
    // 天策：傲血战意 / 铁牢律
    case 10026: case 10062: case 100406: case 100407: return 3;
    // 纯阳：紫霞功 / 太虚剑意
    case 10014: case 10015: case 100389: case 100398: return 4;
    // 七秀：云裳心经 / 冰心诀
    case 10080: case 10081: case 100409: case 100410: return 5;
    // 五毒：毒经 / 补天诀
    case 10175: case 10176: case 100654: case 100655: return 6;
    // 唐门：惊羽诀 / 天罗诡道
    case 10224: case 10225: case 101716: case 101734: return 7;
    // 藏剑：问水诀 / 山居剑意 / 无界问水
    case 10144: case 10145: case 100725: return 8;
    // 丐帮：笑尘诀
    case 10268: case 100651: return 9;
    // 明教：焚影圣诀 / 明尊琉璃体
    case 10242: case 10243: case 100618: case 100631: return 10;
    // 苍云：铁骨衣 / 分山劲
    case 10389: case 10390: case 101024: case 101025: return 21;
    // 长歌：莫问 / 相知
    case 10447: case 10448: case 101124: case 101125: return 22;
    // 霸刀：北傲诀
    case 10464: case 100994: return 23;
    // 蓬莱：凌海诀
    case 10533: case 101090: return 24;
    // 凌雪阁：隐龙诀
    case 10585: case 101173: return 25;
    // 衍天宗：太玄经
    case 10615: case 101450: return 211;
    // 北天药宗：灵素 / 无方
    case 10626: case 10627: case 101355: case 101374: return 212;
    // 刀宗：孤锋诀
    case 10698: case 101375: return 213;
    // 万灵山庄：山海心诀
    case 10756: case 101740: return 214;
    // 段氏：周天功
    case 10786: case 102278: return 215;
    // 无相楼：幽罗引
    case 10821: case 102393: return 221;
    default: return -1;
    }
}

Jx3DetectedRole DetectCurrentJx3Role(HWND preferredForegroundWindow) {
    Jx3DetectedRole detected;
    const auto client = FindRunningJx3Process(preferredForegroundWindow);
    if (!client) {
        return detected;
    }

    detected.clientRunning = true;
    detected.processId = client->processId;
    detected.executableName = client->exeName;

    const auto dataRoot = ResolveClientDataRoot(client->exePath);
    if (dataRoot.empty()) {
        return detected;
    }
    detected.clientDataRoot = dataRoot.wstring();

    const std::filesystem::path myDataRoot = dataRoot / L"interface" / L"MY#DATA";
    const std::filesystem::path userdataRoot = dataRoot / L"userdata";

    const auto myRoles = ScanMyDataRoles(myDataRoot);
    const MyRoleEntry* latestMyRole = nullptr;
    for (const auto& item : myRoles) {
        if (!latestMyRole
            || item.loginTimeSec > latestMyRole->loginTimeSec
            || (item.loginTimeSec == latestMyRole->loginTimeSec && item.activeTimeSec > latestMyRole->activeTimeSec)) {
            latestMyRole = &item;
        }
    }

    const auto latestNativeRole = ScanLatestNativeUserdataRole(userdataRoot);
    const std::uint64_t sessionThreshold =
        client->startEpochSec > kSessionStartToleranceSec
        ? (client->startEpochSec - kSessionStartToleranceSec)
        : 0;

    const bool myUpdatedInSession =
        latestMyRole != nullptr && latestMyRole->activeTimeSec >= sessionThreshold;
    const bool nativeUpdatedInSession =
        latestNativeRole.has_value() && latestNativeRole->activeTimeSec >= sessionThreshold;

    const MyRoleEntry* matchedMyRole = nullptr;
    bool useNativeIdentity = false;

    if (myUpdatedInSession) {
        // 若原生 userdata 在本次会话里比茗伊晚 15 秒以上刷新了另一个角色，说明玩家换号后本次未启用茗伊。
        if (nativeUpdatedInSession
            && latestNativeRole->roleName != latestMyRole->roleName
            && latestNativeRole->activeTimeSec > latestMyRole->activeTimeSec + 15) {
            useNativeIdentity = true;
        } else {
            matchedMyRole = latestMyRole;
            detected.loggedInDuringSession = true;
        }
    } else if (nativeUpdatedInSession) {
        useNativeIdentity = true;
        detected.loggedInDuringSession = true;
    } else if (latestMyRole && (!latestNativeRole || latestMyRole->activeTimeSec >= latestNativeRole->activeTimeSec)) {
        matchedMyRole = latestMyRole;
        detected.loggedInDuringSession = false;
    } else if (latestNativeRole) {
        useNativeIdentity = true;
        detected.loggedInDuringSession = false;
    }

    if (useNativeIdentity && latestNativeRole) {
        detected.region = latestNativeRole->region;
        detected.server = latestNativeRole->server;
        detected.roleName = latestNativeRole->roleName;
        detected.updatedAtEpochSec = latestNativeRole->activeTimeSec;

        // 反查本机历史 MY#DATA 是否曾记录过同一角色，复用其 UID 目录查询门派。
        for (const auto& candidate : myRoles) {
            if (candidate.roleName != detected.roleName) continue;
            if (!matchedMyRole
                || (candidate.server == detected.server && matchedMyRole->server != detected.server)
                || candidate.activeTimeSec > matchedMyRole->activeTimeSec) {
                matchedMyRole = &candidate;
            }
        }
        if (matchedMyRole) {
            detected.uid = matchedMyRole->uid;
        }
    } else if (matchedMyRole) {
        detected.uid = matchedMyRole->uid;
        detected.region = matchedMyRole->region;
        detected.server = matchedMyRole->server;
        detected.roleName = matchedMyRole->roleName;
        detected.updatedAtEpochSec = matchedMyRole->activeTimeSec;
    }

    if (detected.roleName.empty()) {
        return detected;
    }

    const std::wstring cacheKey =
        detected.clientDataRoot + L"|" + detected.server + L"|" + detected.roleName;
    {
        std::lock_guard lock(ForceCacheMutex());
        const auto it = ForceCache().find(cacheKey);
        if (it != ForceCache().end()
            && it->second.activeTimeSec == detected.updatedAtEpochSec
            && IsKnownForceId(it->second.forceId)) {
            detected.forceId = it->second.forceId;
            detected.factionId = Jx3ForceIdToFactionId(detected.forceId);
            detected.factionName = Jx3ForceIdToDisplayName(detected.forceId);
            detected.source = it->second.source;
            return detected;
        }
    }

    std::optional<int> resolvedForce;
    std::string resolvedSource;

    // 1. 茗伊单角色 userdata.db (tAlertTodayVal 登录即自动写入)
    if (matchedMyRole) {
        resolvedForce = QueryForceFromMyRoleUserdataDb(
            matchedMyRole->roleDir / L"userdata" / L"userdata.db");
        if (resolvedForce) resolvedSource = "my_userdata";
    }

    // 2. 茗伊全局 !all-users@* 下的副本统计 / 旧版角色统计 SQLite 数据库
    if (!resolvedForce) {
        std::error_code ec;
        if (std::filesystem::is_directory(myDataRoot, ec)) {
            for (const auto& entry : std::filesystem::directory_iterator(
                     myDataRoot, std::filesystem::directory_options::skip_permission_denied, ec)) {
                if (!entry.is_directory(ec)) continue;
                const std::wstring folder = ToLowerWide(entry.path().filename().wstring());
                if (folder.rfind(L"!all-users@", 0) != 0) continue;

                const auto statDir = entry.path() / L"userdata" / L"role_statistics";
                resolvedForce = QueryForceFromMyGlobalTableDb(
                    statDir / L"dungeon_stat.v3.db",
                    "SELECT force FROM DungeonInfo WHERE name = ?1 "
                    "ORDER BY CASE WHEN server = ?2 THEN 0 ELSE 1 END, time DESC LIMIT 1",
                    detected.roleName,
                    detected.server);
                if (resolvedForce) {
                    resolvedSource = "my_dungeon";
                    break;
                }

                for (const wchar_t* legacyDb : {L"role_stat.v3.db", L"role_stat.v2.db"}) {
                    resolvedForce = QueryForceFromMyGlobalTableDb(
                        statDir / legacyDb,
                        "SELECT force FROM RoleInfo WHERE name = ?1 "
                        "ORDER BY CASE WHEN server = ?2 THEN 0 ELSE 1 END, time DESC LIMIT 1",
                        detected.roleName,
                        detected.server);
                    if (resolvedForce) {
                        resolvedSource = "my_rolestat";
                        break;
                    }
                }
                if (resolvedForce) break;
            }
        }
    }

    // 3. 茗伊单角色战斗日志 combat_logs/*.jcl
    if (!resolvedForce && matchedMyRole) {
        resolvedForce = QueryForceFromRecentTextDir(
            matchedMyRole->roleDir / L"userdata" / L"combat_logs",
            L".jcl",
            detected.roleName,
            matchedMyRole->codePage);
        if (resolvedForce) resolvedSource = "combat_log";
    }

    // 4. 客户端原生 userdata/fight_stat 战斗统计记录
    if (!resolvedForce) {
        resolvedForce = QueryForceFromRecentTextDir(
            userdataRoot / L"fight_stat",
            L".jx3dat",
            detected.roleName,
            936U);
        if (resolvedForce) resolvedSource = "fight_stat";
    }

    if (resolvedForce && IsKnownForceId(*resolvedForce)) {
        detected.forceId = *resolvedForce;
        detected.factionId = Jx3ForceIdToFactionId(detected.forceId);
        detected.factionName = Jx3ForceIdToDisplayName(detected.forceId);
        detected.source = std::move(resolvedSource);

        std::lock_guard lock(ForceCacheMutex());
        ForceCache()[cacheKey] = CachedForceRecord{
            detected.updatedAtEpochSec,
            detected.forceId,
            detected.source
        };
    } else {
        // 若此前同一角色在本次进程期内已识别过门派，角色活跃时间刚刷新而新库尚未落盘完时回退上次门派。
        std::lock_guard lock(ForceCacheMutex());
        const auto it = ForceCache().find(cacheKey);
        if (it != ForceCache().end() && IsKnownForceId(it->second.forceId)) {
            detected.forceId = it->second.forceId;
            detected.factionId = Jx3ForceIdToFactionId(detected.forceId);
            detected.factionName = Jx3ForceIdToDisplayName(detected.forceId);
            detected.source = it->second.source;
        } else {
            detected.source = "userdata_only";
        }
    }

    return detected;
}
