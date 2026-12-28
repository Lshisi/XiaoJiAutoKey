# 只读取项目默认版本，源码包校验值仍由静态 Qt 构建脚本按实际版本选择。
function Get-XiaojiQtVersion {
    return (Get-Content -LiteralPath (Join-Path $PSScriptRoot '..\cmake\QtVersion.txt') -Raw).Trim()
}

# 只查找现有安装根目录。重建 Qt 时允许显式传入尚未创建的目录。
function Get-XiaojiQtRoot {
    param([string] $Suffix = '')
    if ($env:XIAOJI_QT_ROOT) { return $env:XIAOJI_QT_ROOT }
    $drive = [IO.Path]::GetPathRoot($PSScriptRoot)
    foreach ($root in @((Join-Path $drive 'Qt'), "$env:SystemDrive\Qt", "$HOME\Qt")) {
        $candidate = if ($Suffix) { Join-Path $root $Suffix } else { $root }
        if (Test-Path -LiteralPath $candidate) { return $root }
    }
    throw 'Qt not found. Set XIAOJI_QT_ROOT or specify the Qt path explicitly.'
}

# 显式套件优先，其次按动态和静态分别查找，避免误用另一套 Qt。
function Get-XiaojiQtPrefix {
    param([string] $Prefix, [switch] $Static)
    $version = Get-XiaojiQtVersion
    if (!$Prefix) {
        $Prefix = if ($Static) { $env:XIAOJI_QT_STATIC } else { $env:XIAOJI_QT_DYNAMIC }
    }
    if (!$Prefix) {
        $suffix = if ($Static) { "$version-static" } else { "$version\msvc2022_64" }
        $Prefix = Join-Path (Get-XiaojiQtRoot "$suffix\lib\cmake\Qt6\Qt6Config.cmake") $suffix
    }
    if (!(Test-Path -LiteralPath (Join-Path $Prefix 'lib\cmake\Qt6\Qt6Config.cmake') -PathType Leaf)) {
        throw "Qt6Config.cmake not found under $Prefix. Specify -QtPrefixPath."
    }
    return [IO.Path]::GetFullPath($Prefix)
}

# 优先使用明确指定的独立版，自动搜索时跳过不兼容的 VS 内置 CMake。
function Get-XiaojiCMake {
    param([string] $Executable)
    if (!$Executable) { $Executable = $env:XIAOJI_CMAKE }
    if ($Executable) {
        $candidates = @($Executable)
    } else {
        $drive = [IO.Path]::GetPathRoot($PSScriptRoot)
        $candidates = @("$env:ProgramFiles\CMake\bin\cmake.exe")
        $candidates += @(Get-ChildItem -Path (Join-Path $drive 'software\cmake-*\bin\cmake.exe') -File -ErrorAction SilentlyContinue |
            Sort-Object { $_.VersionInfo.FileVersionRaw } -Descending | Select-Object -ExpandProperty FullName)
        $candidates += @(Get-Command cmake.exe -CommandType Application -All -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
    }
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            $path = [IO.Path]::GetFullPath($candidate)
            if ($path -notmatch 'CommonExtensions[\\/]Microsoft[\\/]CMake') { return $path }
        }
    }
    throw 'Standalone CMake not found. Specify -CMakePath or XIAOJI_CMAKE. VS bundled CMake is unsupported.'
}

# 仅在尚未进入开发者命令行时调用，优先定位 VS 2022，未安装时回退到更新版本的 MSVC x64 工具链。
function Get-XiaojiVcVars {
    if ($env:XIAOJI_VCVARSALL) { return $env:XIAOJI_VCVARSALL }
    $finder = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (Test-Path -LiteralPath $finder) {
        $install = & $finder -latest -products '*' -version '[17.0,18.0)' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath | Select-Object -First 1
        if (!$install) {
            $install = & $finder -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath | Select-Object -First 1
        }
        if ($install) { return Join-Path $install.Trim() 'VC\Auxiliary\Build\vcvarsall.bat' }
    }
    throw 'MSVC x64 C++ tools not found. Specify -VcVarsAll or XIAOJI_VCVARSALL.'
}
