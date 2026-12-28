param(
    [string]$Configuration = "Release",
    [Parameter(Mandatory = $true)][string]$QtPrefixPath,
    [string]$CMakePath = "D:\software\cmake-3.31.6\bin\cmake.exe",
    [string]$XiaojiSignedDriverDir = "",
    [string]$BuildDirectory = "build-qt6",
    [string]$PluginCatalogPublicKey = "",
    [ValidateRange(0, 999999)][int]$RcNumber = 0
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot 'plugin-files.ps1')

# Normalize PATH casing for child tool invocations.
# Some launch environments inject both PATH and Path, which breaks MSBuild/CL startup.
$processPath = [System.Environment]::GetEnvironmentVariable("PATH", "Process")
if (-not $processPath) {
    $machinePath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [System.Environment]::GetEnvironmentVariable("Path", "User")
    $processPath = (@($machinePath, $userPath) | Where-Object { $_ }) -join ";"
}
[System.Environment]::SetEnvironmentVariable("Path", $null, "Process")
[System.Environment]::SetEnvironmentVariable("PATH", $processPath, "Process")

$repoRoot = Split-Path -Parent $PSScriptRoot
$cmake = $CMakePath
# The CMake bundled with VS BuildTools crashes in cmake_autogen on this machine.
$forbiddenCMakeMarker = "Common7\IDE\CommonExtensions\Microsoft\CMake"
if ($cmake.IndexOf($forbiddenCMakeMarker, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    throw "Do not use the CMake bundled with VS BuildTools. Use the standalone CMake."
}
if (-not (Test-Path $cmake -PathType Leaf)) {
    throw "cmake.exe not found: $cmake"
}
$qtPrefixPath = (Resolve-Path $QtPrefixPath).Path
if (-not (Test-Path (Join-Path $qtPrefixPath "lib\cmake\Qt6\Qt6Config.cmake"))) {
    throw "Qt 6 prefix not found: $qtPrefixPath"
}
if (Test-Path (Join-Path $qtPrefixPath "bin\Qt6Core.dll")) {
    throw "The release package requires static Qt 6. Build it with scripts/build-static-qt.ps1."
}

$buildDir = [System.IO.Path]::GetFullPath((Join-Path $repoRoot $BuildDirectory))
if (-not $buildDir.StartsWith($repoRoot + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "The build directory must be inside the repository: $buildDir"
}
# RC 试用包与正式包分目录，正式打包时显式清除上次的 RC 缓存值。
$distRelative = if ($RcNumber) { "dist\local-tests\rc.$RcNumber" } else { "dist" }
$distDir = Join-Path $repoRoot $distRelative
$packageName = "XiaoJiAutoKey"
$packageDir = Join-Path $distDir $packageName
$zipPath = Join-Path $distDir "XiaoJiAutoKey.zip"
$exePath = Join-Path $buildDir "$Configuration\XiaoJiAutoKey.exe"
$resolvedXiaojiPackage = ""
if ($XiaojiSignedDriverDir) {
    $resolvedXiaojiPackage = (Resolve-Path -LiteralPath $XiaojiSignedDriverDir).Path
    foreach ($fileName in @("xiaoji.inf", "xiaoji.dll", "xiaoji.cat")) {
        if (-not (Test-Path -LiteralPath (Join-Path $resolvedXiaojiPackage $fileName) -PathType Leaf)) {
            throw "Signed XiaojiDriver package is incomplete: $fileName"
        }
    }
}
$audioSrcDir = Join-Path $repoRoot "assets\audio"
$audioDstDir = Join-Path $packageDir "audio"
$audioFileNames = @(
    "$([char]0x6309)$([char]0x952E)$([char]0x5F00)$([char]0x542F).wav",
    "$([char]0x6309)$([char]0x952E)$([char]0x5173)$([char]0x95ED).wav",
    "$([char]0x5FAA)$([char]0x73AF)$([char]0x5F00)$([char]0x542F).wav",
    "$([char]0x5FAA)$([char]0x73AF)$([char]0x5173)$([char]0x95ED).wav"
)
$usageGuideName = "$([char]0x4F7F)$([char]0x7528)$([char]0x8BF4)$([char]0x660E).mhtml"
$usageGuideSrc = Join-Path $repoRoot (Join-Path "assets" $usageGuideName)
# Auto update version
$cmakeListsPath = Join-Path $repoRoot "CMakeLists.txt"
# Auto update version (disabled - manual version control)
# $cmakeListsContent = Get-Content $cmakeListsPath -Raw -Encoding UTF8
# if ($cmakeListsContent -match 'project\(\s*XiaoJiAutoKey\s+VERSION\s+(\d+)\.(\d+)\.(\d+)\s+LANGUAGES\s+CXX\s*\)') {
#     $major = [int]$matches[1]
#     $minor = [int]$matches[2]
#     $patch = [int]$matches[3] + 1
#     $newVersion = "$major.$minor.$patch"
#     $newContent = $cmakeListsContent -replace 'project\(\s*XiaoJiAutoKey\s+VERSION\s+\d+\.\d+\.\d+\s+LANGUAGES\s+CXX\s*\)', "project(XiaoJiAutoKey VERSION $newVersion LANGUAGES CXX)"
#     Set-Content -LiteralPath $cmakeListsPath -Value $newContent -NoNewline -Encoding UTF8
#     Write-Host "Updated version to $newVersion"
# } else {
#     Write-Warning "Could not find version string in CMakeLists.txt"
# }
# Pin Qt6_DIR explicitly: with several Qt installs sharing C:\Qt, bare
# CMAKE_PREFIX_PATH resolution was observed to pick a different kit
# non-deterministically between runs.
$qt6ConfigDir = Join-Path $qtPrefixPath "lib\cmake\Qt6"
$catalogArguments = @()
if ($PSBoundParameters.ContainsKey('PluginCatalogPublicKey')) {
    if ($PluginCatalogPublicKey -and $PluginCatalogPublicKey -notmatch '^B[A-Za-z0-9+/]{86}=$') {
        throw 'The catalog public key must be a Base64 uncompressed P-256 point.'
    }
    $catalogArguments += "-DXIAOJI_PLUGIN_CATALOG_PUBLIC_KEY=$PluginCatalogPublicKey"
}
$vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
$hasVs2022 = $false
if (Test-Path -LiteralPath $vswhere -PathType Leaf) {
    $vs2022Path = (& $vswhere -version "[17.0,18.0)" -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath | Select-Object -First 1)
    $hasVs2022 = -not [string]::IsNullOrWhiteSpace($vs2022Path)
}
$generatorArgs = @("-G", "Visual Studio 17 2022", "-A", "x64")
if (-not $hasVs2022) {
    if (-not (Get-Command cl.exe -ErrorAction SilentlyContinue) -and (Test-Path -LiteralPath $vswhere -PathType Leaf)) {
        $vcVars = (& $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -find "VC\Auxiliary\Build\vcvarsall.bat" | Select-Object -First 1)
        if ($vcVars) {
            $envDump = & cmd.exe /d /c "`"$($vcVars.Trim())`" x64 >NUL 2>&1 && set"
            if ($LASTEXITCODE -ne 0) { throw "Failed to initialize MSVC x64 environment." }
            foreach ($line in $envDump) {
                if ($line -match '^([^=]+)=(.*)$') {
                    if ($Matches[1] -ieq "Path") { $processPath = $Matches[2] }
                    else { [System.Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], "Process") }
                }
            }
            [System.Environment]::SetEnvironmentVariable("Path", $null, "Process")
            [System.Environment]::SetEnvironmentVariable("PATH", $processPath, "Process")
        }
    }
    $clCmd = Get-Command cl.exe -ErrorAction SilentlyContinue
    if (-not $clCmd) {
        throw "MSVC cl.exe not found after environment setup."
    }
    $ninjaCmd = Get-Command ninja.exe -ErrorAction SilentlyContinue
    if (-not $ninjaCmd) {
        $ninjaCandidates = @()
        if (Test-Path -LiteralPath $vswhere -PathType Leaf) {
            $vsNinja = (& $vswhere -latest -products * -find "Common7\IDE\CommonExtensions\Microsoft\CMake\Ninja\ninja.exe" | Select-Object -First 1)
            if ($vsNinja) { $ninjaCandidates += $vsNinja.Trim() }
        }
        $qtParent = Split-Path -Parent $qtPrefixPath
        if ($qtParent) {
            $ninjaCandidates += (Join-Path $qtParent "tools\ninja\ninja.exe")
            $qtGrandParent = Split-Path -Parent $qtParent
            if ($qtGrandParent) {
                $ninjaCandidates += (Join-Path $qtGrandParent "tools\ninja\ninja.exe")
            }
        }
        $resolvedNinja = $ninjaCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -First 1
        if ($resolvedNinja) {
            $processPath = "$processPath;$(Split-Path -Parent $resolvedNinja)"
            [System.Environment]::SetEnvironmentVariable("Path", $null, "Process")
            [System.Environment]::SetEnvironmentVariable("PATH", $processPath, "Process")
            $ninjaCmd = Get-Command ninja.exe -ErrorAction SilentlyContinue
        }
    }
    if (-not $ninjaCmd) {
        throw "ninja.exe not found. Install Ninja or the Visual Studio CMake Ninja component."
    }
    $clCompilerPath = $clCmd.Source.Replace('\', '/')
    $ninjaProgramPath = $ninjaCmd.Source.Replace('\', '/')
    $cachePath = Join-Path $buildDir "CMakeCache.txt"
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
        "-G", "Ninja Multi-Config",
        "-DCMAKE_MAKE_PROGRAM=$ninjaProgramPath",
        "-DCMAKE_C_COMPILER=$clCompilerPath",
        "-DCMAKE_CXX_COMPILER=$clCompilerPath"
    )
}

& $cmake -S $repoRoot -B $buildDir @generatorArgs -DCMAKE_PREFIX_PATH="$qtPrefixPath" -DQt6_DIR="$qt6ConfigDir" "-DXIAOJI_RC_NUMBER=$RcNumber" -DXIAOJI_SIGNED_DRIVER_DIR="$resolvedXiaojiPackage" @catalogArguments
if ($LASTEXITCODE -ne 0) {
    throw "cmake configure failed"
}

& $cmake --build $buildDir --config $Configuration
if ($LASTEXITCODE -ne 0) {
    throw "cmake build failed"
}

if (-not (Test-Path $exePath)) {
    throw "built executable not found: $exePath"
}

New-Item -ItemType Directory -Path $distDir -Force | Out-Null
$packageAncestor = [System.IO.Path]::GetFullPath($packageDir)
while ($packageAncestor -and $packageAncestor.Length -ge $repoRoot.Length) {
    if ((Test-Path -LiteralPath $packageAncestor) -and
        ((Get-Item -LiteralPath $packageAncestor -Force).Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw "Linked package directory is not allowed: $packageAncestor"
    }
    $packageAncestor = Split-Path -Parent $packageAncestor
}
if (Test-Path $packageDir) {
    $resolvedPackageDir = [System.IO.Path]::GetFullPath($packageDir)
    $expectedPackageDir = [System.IO.Path]::GetFullPath((Join-Path $repoRoot "$distRelative\XiaoJiAutoKey"))
    if ($resolvedPackageDir -ne $expectedPackageDir -or
        ((Get-Item -LiteralPath $packageDir).Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw "Refusing to clean an unexpected package directory: $packageDir"
    }
    Remove-Item -LiteralPath $resolvedPackageDir -Recurse -Force
}
New-Item -ItemType Directory -Path $packageDir -Force | Out-Null
Copy-Item $exePath (Join-Path $packageDir "XiaoJiAutoKey.exe") -Force
if (Test-Path $usageGuideSrc) {
    Copy-Item $usageGuideSrc (Join-Path $packageDir $usageGuideName) -Force
} else {
    Write-Warning "usage guide not found: $usageGuideSrc"
}

# Built-in audio files (WAV only)
if (-not (Test-Path $audioSrcDir)) {
    throw "audio source directory not found: $audioSrcDir"
}
New-Item -ItemType Directory -Path $audioDstDir -Force | Out-Null
foreach ($audioFileName in $audioFileNames) {
    $audioSourcePath = Join-Path $audioSrcDir $audioFileName
    if (-not (Test-Path $audioSourcePath -PathType Leaf)) {
        throw "built-in WAV audio file not found: $audioSourcePath"
    }
}
Get-ChildItem -LiteralPath $audioSrcDir -Filter "*.wav" -File | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $audioDstDir $_.Name) -Force
}

# Package only the declared current bundled versions, never user installations or caches.
foreach ($pluginName in @('driver-xiaoji', 'driver-dd', 'page-overlay')) {
    $sourceManifest = Read-XiaojiPluginManifest (Join-Path $repoRoot "plugins\$pluginName")
    # 正式包沿用原有的三段版本限制，独立试发的插件不能混入正式应用。
    if (-not $RcNumber -and $sourceManifest.version.Contains('-rc.')) {
        throw "A stable application package requires a stable bundled plugin: $pluginName"
    }
    $pluginRelative = 'plugins\builtin\' + $sourceManifest.id + '\' + $sourceManifest.version
    $pluginOutput = Join-Path (Split-Path -Parent $exePath) $pluginRelative
    $outputManifest = Read-XiaojiPluginManifest $pluginOutput
    if ($outputManifest.id -ne $sourceManifest.id -or $outputManifest.version -ne $sourceManifest.version) {
        throw "Built plugin does not match its source manifest: $pluginName"
    }
    Copy-XiaojiPluginFiles $pluginOutput (Join-Path $packageDir $pluginRelative)
}

# Create zip
if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

# Ensure no config.json is included in the package
$configInPackage = Join-Path $packageDir "config.json"
if (Test-Path $configInPackage) {
    Remove-Item $configInPackage -Force
}

Compress-Archive -Path $packageDir -DestinationPath $zipPath -Force

Write-Host "Package ready:"
Write-Host "  Folder: $packageDir"
Write-Host "  Zip:    $zipPath"
