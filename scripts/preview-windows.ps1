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
[System.Environment]::SetEnvironmentVariable('PATH', $null, 'Process')
[System.Environment]::SetEnvironmentVariable('Path', "$(Join-Path $QtPrefixPath 'bin');$processPath", 'Process')

& $CMakePath -S (Join-Path $projectRoot 'preview') -B $buildDir `
    -G 'Visual Studio 17 2022' -A x64 `
    "-DQt6_DIR=$(Join-Path $QtPrefixPath 'lib\cmake\Qt6')"
if ($LASTEXITCODE -ne 0) { throw '预览程序配置失败。' }
& $CMakePath --build $buildDir --config Release --parallel $Parallel
if ($LASTEXITCODE -ne 0) { throw '预览程序编译失败。' }

if (-not $BuildOnly) {
    & (Join-Path $buildDir 'Release\XiaoJiPreview.exe')
}
