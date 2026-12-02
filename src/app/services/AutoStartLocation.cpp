#include "AutoStartLocation.h"

#include <Windows.h>
#include <aclapi.h>
#include <sddl.h>
#include <shlobj.h>

#include <QDir>
#include <QObject>
#include <QScopeGuard>
#include <filesystem>
#include <iterator>
#include <string_view>

namespace {
namespace fs = std::filesystem;

std::wstring knownFolder(REFKNOWNFOLDERID id) {
    PWSTR path = nullptr;
    if (FAILED(SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, nullptr, &path))) return {};
    const auto release = qScopeGuard([&] { CoTaskMemFree(path); });
    return path;
}

bool trustedOwner(PSID sid, PSID installer) {
    return sid && (IsWellKnownSid(sid, WinLocalSystemSid) || IsWellKnownSid(sid, WinBuiltinAdministratorsSid)
        || EqualSid(sid, installer));
}

QString locationAdvice(const fs::path& path, const QString& reason) {
    return QObject::tr("%1（%2）。请把整个小叽文件夹复制到使用默认权限的 Program Files 下，再从新位置开启。")
        .arg(reason, QString::fromStdWString(path.wstring()));
}

bool protectedEntry(const fs::path& path, DWORD unsafe, bool checkInheritance, PSID installer) {
    const DWORD attributes = GetFileAttributesW(path.c_str());
    if (attributes == INVALID_FILE_ATTRIBUTES || (attributes & FILE_ATTRIBUTE_REPARSE_POINT)) return false;
    PSID owner = nullptr;
    PACL acl = nullptr;
    PSECURITY_DESCRIPTOR descriptor = nullptr;
    const DWORD result = GetNamedSecurityInfoW(path.c_str(), SE_FILE_OBJECT,
        OWNER_SECURITY_INFORMATION | DACL_SECURITY_INFORMATION, &owner, nullptr, &acl, nullptr, &descriptor);
    if (result != ERROR_SUCCESS) return false;
    const auto release = qScopeGuard([&] { LocalFree(descriptor); });
    if (!trustedOwner(owner, installer) || !acl) return false;

    GENERIC_MAPPING mapping{FILE_GENERIC_READ, FILE_GENERIC_WRITE, FILE_GENERIC_EXECUTE, FILE_ALL_ACCESS};
    for (WORD index = 0; index < acl->AceCount; ++index) {
        void* entry = nullptr;
        if (!GetAce(acl, index, &entry)) return false;
        const auto* header = static_cast<const ACE_HEADER*>(entry);
        const bool inheritOnly = (header->AceFlags & INHERIT_ONLY_ACE) != 0;
        if (inheritOnly && !checkInheritance) continue;
        if (header->AceType == ACCESS_DENIED_ACE_TYPE) continue;
        if (header->AceType != ACCESS_ALLOWED_ACE_TYPE) return false;
        auto* allowed = static_cast<ACCESS_ALLOWED_ACE*>(entry);
        DWORD access = allowed->Mask;
        MapGenericMask(&access, &mapping);
        if (!(access & unsafe) || trustedOwner(&allowed->SidStart, installer)) continue;
        if (inheritOnly && IsWellKnownSid(&allowed->SidStart, WinCreatorOwnerSid)) continue;
        return false;
    }
    return true;
}
} // namespace

QString autoStartLocationError(const QString& executable) {
    const fs::path exe(QDir::toNativeSeparators(executable).toStdWString());
    const fs::path directory = exe.parent_path();
    const auto volume = directory.root_path();
    // 任务计划程序会解释环境变量与任务参数。登记的路径必须是字面的本地路径。
    if (!exe.is_absolute() || directory == volume || directory.root_name().wstring().size() != 2
        || GetDriveTypeW(volume.c_str()) != DRIVE_FIXED || executable.contains(u'%') || executable.contains(QStringLiteral("$(")))
        return locationAdvice(directory, QObject::tr("登录任务需要本机固定磁盘上的独立程序目录和可直接执行的路径"));
    wchar_t device[32768];
    if (!QueryDosDeviceW(volume.root_name().c_str(), device, DWORD(std::size(device)))
        || !std::wstring_view(device).starts_with(L"\\Device\\"))
        return locationAdvice(volume, QObject::tr("登录任务需要固定的本地卷路径"));

    PSID installer = nullptr;
    // Windows Modules Installer (TrustedInstaller), owner of Program Files on a standard installation.
    if (!ConvertStringSidToSidW(L"S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464", &installer))
        return QObject::tr("无法读取系统安装程序的安全标识。");
    const auto release = qScopeGuard([&] { LocalFree(installer); });
    const auto programFiles = knownFolder(FOLDERID_ProgramFiles);
    const auto programFilesX86 = knownFolder(FOLDERID_ProgramFilesX86);
    const auto unsafePermissions = QObject::tr("此位置含有链接，或无法确认只有管理员和系统能改动程序文件");
    constexpr DWORD replace = WRITE_DAC | WRITE_OWNER | DELETE | FILE_DELETE_CHILD | FILE_WRITE_ATTRIBUTES | FILE_WRITE_EA;
    constexpr DWORD write = replace | FILE_WRITE_DATA | FILE_APPEND_DATA;
    auto ancestor = volume;
    for (const auto& part : directory.relative_path()) {
        const auto child = ancestor / part;
        // 系统安装的 Program Files 自身有固定位置。其它可移动的父目录即使被搬走，
        // 普通账号也不能在相同路径重建目录，让遗留的登录任务指向新文件。
        const bool systemFolder = CompareStringOrdinal(child.c_str(), -1, programFiles.c_str(), -1, TRUE) == CSTR_EQUAL
            || CompareStringOrdinal(child.c_str(), -1, programFilesX86.c_str(), -1, TRUE) == CSTR_EQUAL;
        if (!protectedEntry(ancestor, systemFolder ? replace : replace | FILE_ADD_SUBDIRECTORY, false, installer))
            return locationAdvice(ancestor, unsafePermissions);
        ancestor = child;
    }
    if (!protectedEntry(directory, write, true, installer)) return locationAdvice(directory, unsafePermissions);

    std::error_code error;
    fs::recursive_directory_iterator it(directory, error), end;
    while (!error && it != end) {
        if (!protectedEntry(it->path(), write, true, installer)) return locationAdvice(it->path(), unsafePermissions);
        it.increment(error);
    }
    return error ? locationAdvice(directory, QObject::tr("无法读取完整的程序目录")) : QString();
}
