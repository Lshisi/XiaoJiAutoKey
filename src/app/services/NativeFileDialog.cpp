#include "services/NativeFileDialog.h"

#include <QDir>
#include <QWindow>
#include <Windows.h>
#include <shobjidl.h>
#include <wrl/client.h>

namespace {
using Microsoft::WRL::ComPtr;

QStringList runFileOpenDialog(QWindow* owner, const QString& title, const QString& filterLabel,
                              const QString& filterPattern, bool allowMultiSelect) {
    QStringList results;
    const HRESULT coHr = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
    const bool needUninit = SUCCEEDED(coHr);
    struct CoGuard {
        bool active = false;
        ~CoGuard() { if (active) CoUninitialize(); }
    } guard{needUninit};

    ComPtr<IFileOpenDialog> dialog;
    if (FAILED(CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&dialog))) || !dialog) {
        return results;
    }

    DWORD options = 0;
    if (SUCCEEDED(dialog->GetOptions(&options))) {
        options |= FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST | FOS_PATHMUSTEXIST | FOS_NOCHANGEDIR;
        if (allowMultiSelect) options |= FOS_ALLOWMULTISELECT;
        dialog->SetOptions(options);
    }

    const std::wstring wTitle = title.toStdWString();
    if (!wTitle.empty()) dialog->SetTitle(wTitle.c_str());

    const std::wstring wLabel = filterLabel.toStdWString();
    const std::wstring wSpec = filterPattern.toStdWString();
    if (!wLabel.empty() && !wSpec.empty()) {
        const COMDLG_FILTERSPEC spec{wLabel.c_str(), wSpec.c_str()};
        dialog->SetFileTypes(1, &spec);
        dialog->SetFileTypeIndex(1);
    }

    const HWND ownerHwnd = (owner && owner->handle()) ? reinterpret_cast<HWND>(owner->winId()) : nullptr;
    if (FAILED(dialog->Show(ownerHwnd))) {
        return results;
    }

    if (allowMultiSelect) {
        ComPtr<IShellItemArray> items;
        DWORD count = 0;
        if (SUCCEEDED(dialog->GetResults(&items)) && items && SUCCEEDED(items->GetCount(&count))) {
            for (DWORD i = 0; i < count; ++i) {
                ComPtr<IShellItem> item;
                PWSTR rawPath = nullptr;
                if (SUCCEEDED(items->GetItemAt(i, &item)) && item
                    && SUCCEEDED(item->GetDisplayName(SIGDN_FILESYSPATH, &rawPath)) && rawPath) {
                    results.append(QDir::fromNativeSeparators(QString::fromWCharArray(rawPath)));
                    CoTaskMemFree(rawPath);
                }
            }
        }
    } else {
        ComPtr<IShellItem> item;
        PWSTR rawPath = nullptr;
        if (SUCCEEDED(dialog->GetResult(&item)) && item
            && SUCCEEDED(item->GetDisplayName(SIGDN_FILESYSPATH, &rawPath)) && rawPath) {
            results.append(QDir::fromNativeSeparators(QString::fromWCharArray(rawPath)));
            CoTaskMemFree(rawPath);
        }
    }
    return results;
}
} // namespace

namespace NativeFileDialog {

QString getOpenFileName(QWindow* owner, const QString& title, const QString& filterLabel, const QString& filterPattern) {
    const QStringList list = runFileOpenDialog(owner, title, filterLabel, filterPattern, false);
    return list.isEmpty() ? QString() : list.front();
}

QStringList getOpenFileNames(QWindow* owner, const QString& title, const QString& filterLabel, const QString& filterPattern) {
    return runFileOpenDialog(owner, title, filterLabel, filterPattern, true);
}

} // namespace NativeFileDialog
