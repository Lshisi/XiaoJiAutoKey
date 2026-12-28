param(
    [string] $QtPrefixPath = '',
    [string] $CMakePath = '',
    [switch] $BuildOnly,
    [ValidateRange(1, 256)][int] $Parallel = 2
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-build.ps1')
$CMakePath = Get-XiaojiCMake $CMakePath
$QtPrefixPath = Get-XiaojiQtPrefix $QtPrefixPath
$projectRoot = Split-Path -Parent $PSScriptRoot
$buildDir = Join-Path $projectRoot 'build-qt6\preview-windows'
$processPath = [System.Environment]::GetEnvironmentVariable('Path', 'Process')
if (-not $processPath) { $processPath = [System.Environment]::GetEnvironmentVariable('PATH', 'Process') }

$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
$hasVs2022 = $false
if (Test-Path -LiteralPath $vswhere -PathType Leaf) {
    $vs2022Path = (& $vswhere -version '[17.0,18.0)' -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath | Select-Object -First 1)
    $hasVs2022 = -not [string]::IsNullOrWhiteSpace($vs2022Path)
}

$generatorArgs = @('-G', 'Visual Studio 17 2022', '-A', 'x64')
if (-not $hasVs2022) {
    if (-not (Get-Command cl.exe -ErrorAction SilentlyContinue) -and (Test-Path -LiteralPath $vswhere -PathType Leaf)) {
        $vcVars = (& $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -find 'VC\Auxiliary\Build\vcvarsall.bat' | Select-Object -First 1)
        if ($vcVars) {
            $envDump = & cmd.exe /d /c "`"$($vcVars.Trim())`" x64 >NUL 2>&1 && set"
            if ($LASTEXITCODE -ne 0) { throw 'MSVC x64 编译环境初始化失败。' }
            foreach ($line in $envDump) {
                if ($line -match '^([^=]+)=(.*)$') {
                    if ($Matches[1] -ieq 'Path') { $processPath = $Matches[2] }
                    else { [System.Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process') }
                }
            }
            [System.Environment]::SetEnvironmentVariable('PATH', $null, 'Process')
            [System.Environment]::SetEnvironmentVariable('Path', $processPath, 'Process')
        }
    }
    $clCmd = Get-Command cl.exe -ErrorAction SilentlyContinue
    if (-not $clCmd) {
        throw '未找到 MSVC cl.exe，请检查 Visual Studio C++ x64 工具链。'
    }
    $ninjaCmd = Get-Command ninja.exe -ErrorAction SilentlyContinue
    if (-not $ninjaCmd) {
        $ninjaCandidates = @()
        if (Test-Path -LiteralPath $vswhere -PathType Leaf) {
            $vsNinja = (& $vswhere -latest -products * -find 'Common7\IDE\CommonExtensions\Microsoft\CMake\Ninja\ninja.exe' | Select-Object -First 1)
            if ($vsNinja) { $ninjaCandidates += $vsNinja.Trim() }
        }
        $qtParent = Split-Path -Parent $QtPrefixPath
        if ($qtParent) {
            $ninjaCandidates += (Join-Path $qtParent 'tools\ninja\ninja.exe')
            $qtGrandParent = Split-Path -Parent $qtParent
            if ($qtGrandParent) {
                $ninjaCandidates += (Join-Path $qtGrandParent 'tools\ninja\ninja.exe')
            }
        }
        $resolvedNinja = $ninjaCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -First 1
        if ($resolvedNinja) {
            $processPath = "$processPath;$(Split-Path -Parent $resolvedNinja)"
            [System.Environment]::SetEnvironmentVariable('PATH', $null, 'Process')
            [System.Environment]::SetEnvironmentVariable('Path', $processPath, 'Process')
            $ninjaCmd = Get-Command ninja.exe -ErrorAction SilentlyContinue
        }
    }
    if (-not $ninjaCmd) {
        throw '未找到 ninja.exe，请安装 Ninja 或 Visual Studio CMake Ninja 组件。'
    }
    $clCompilerPath = $clCmd.Source.Replace('\', '/')
    $ninjaProgramPath = $ninjaCmd.Source.Replace('\', '/')
    $cachePath = Join-Path $buildDir 'CMakeCache.txt'
    if (Test-Path -LiteralPath $cachePath -PathType Leaf) {
        $cacheText = Get-Content -LiteralPath $cachePath -Raw
        if ($cacheText -match '(?m)^CMAKE_CXX_COMPILER:[^=]+=(.+)$') {
            $cachedCl = $Matches[1].Trim()
            if ([string]::Equals($cachedCl.Replace('\', '/'), $clCompilerPath, [System.StringComparison]::OrdinalIgnoreCase)) {
                $clCompilerPath = $cachedCl
            }
        }
    }
    $generatorArgs = @(
        '-G', 'Ninja Multi-Config',
        "-DCMAKE_MAKE_PROGRAM=$ninjaProgramPath",
        "-DCMAKE_CXX_COMPILER=$clCompilerPath"
    )
}

[System.Environment]::SetEnvironmentVariable('PATH', $null, 'Process')
[System.Environment]::SetEnvironmentVariable('Path', "$(Join-Path $QtPrefixPath 'bin');$processPath", 'Process')

& $CMakePath -S (Join-Path $projectRoot 'preview') -B $buildDir `
    @generatorArgs `
    "-DCMAKE_PREFIX_PATH=$QtPrefixPath" `
    "-DQt6_DIR=$(Join-Path $QtPrefixPath 'lib\cmake\Qt6')"
if ($LASTEXITCODE -ne 0) { throw '预览程序配置失败。' }
& $CMakePath --build $buildDir --config Release --parallel $Parallel
if ($LASTEXITCODE -ne 0) { throw '预览程序编译失败。' }

if (-not $BuildOnly) {
    & (Join-Path $buildDir 'Release\XiaoJiPreview.exe')
}
