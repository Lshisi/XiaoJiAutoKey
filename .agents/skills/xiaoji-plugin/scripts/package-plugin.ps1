param(
    [Parameter(Mandatory = $true)][string]$SourceDirectory,
    [string]$PackageName = "",
    [string]$OutputDirectory = ""
)

# Packages a XiaoJi plugin directory into a ZIP that the host can import.
# Only manifest-declared files are collected; plugin.json ends up at the ZIP root.

$ErrorActionPreference = 'Stop'
$utf8 = [System.Text.UTF8Encoding]::new($false)

function ListOf($value) {
    if ($null -eq $value) { return }
    return @($value)
}

function Has-Permission([string]$name) { return $permissions -contains $name }

function Require-Permission([string]$name, [string]$reason) {
    if (-not (Has-Permission $name)) { throw "plugin.json declares $reason but is missing the '$name' permission." }
}

$sourceRoot = (Resolve-Path -LiteralPath $SourceDirectory).Path.TrimEnd('\')
$manifestPath = Join-Path $sourceRoot 'plugin.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "plugin.json was not found in $sourceRoot" }
$manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json

if ($manifest.id -notmatch '^[a-z0-9][a-z0-9.-]{1,94}[a-z0-9]$' -or $manifest.id.Contains('..')) {
    throw 'Invalid plugin id: use 3-96 lowercase letters, digits, dots or hyphens, starting and ending with a letter or digit.'
}
if ($manifest.version -cnotmatch '^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})(?:-rc\.[1-9][0-9]{0,5})?$') {
    throw 'Invalid plugin version: use major.minor.patch or major.minor.patch-rc.N.'
}

$permissions = @(ListOf $manifest.permissions)
$drivers = @(ListOf $manifest.drivers)
$pages = @(ListOf $manifest.pages)
$panels = @(ListOf $manifest.panels)
$windows = @(ListOf $manifest.windows)
$commands = @(ListOf $manifest.commands)
$resources = @(ListOf $manifest.resources)
$background = $manifest.background
$management = $manifest.management
$hasBackground = $null -ne $background
$hasManagement = $null -ne $management -and @($management.PSObject.Properties).Count -gt 0

# 纯资源包无须提供 QML 或 DLL，但仍需声明对应能力。
if ($manifest.themePack) { Require-Permission 'theme.provide' 'themePack' }
if ($manifest.soundPack) { Require-Permission 'sound.provide' 'soundPack' }
if ($drivers.Count + $pages.Count + $panels.Count + $windows.Count -eq 0 -and -not $hasBackground -and -not $manifest.themePack -and -not $manifest.soundPack) {
    throw 'plugin.json declares no driver, page, panel, background, window or resource pack.'
}
if ($drivers.Count -gt 0) {
    Require-Permission 'driver.provide' 'drivers'
    if (-not $manifest.native) { throw 'plugin.json declares drivers but has no native DLL.' }
}
foreach ($driver in $drivers) {
    if (@(ListOf $driver.deviceTokens).Count -gt 0) { Require-Permission 'device.identify' 'deviceTokens' }
}
if ($pages.Count -gt 0) { Require-Permission 'ui.page' 'pages' }
if ($panels.Count -gt 0) { Require-Permission 'ui.panel' 'panels' }
if ($windows.Count -gt 0) { Require-Permission 'ui.window' 'windows' }
if ((Has-Permission 'screen.backdrop') -and $windows.Count -eq 0) { throw 'screen.backdrop 需要声明插件窗口。' }
if ($commands.Count -gt 0) { Require-Permission 'messaging.own' 'commands' }
if ((Has-Permission 'ui.tray') -and -not $hasBackground) { throw 'ui.tray requires a background declaration.' }
if ($hasBackground) { Require-Permission 'runtime.background' 'background' }
if ($hasManagement) { Require-Permission 'system.driver.manage' 'management' }
foreach ($command in $commands) {
    $target = 'background'
    if ($command.PSObject.Properties['target']) { $target = $command.target }
    if ($target -eq 'background' -and -not ($background -and $background.file)) {
        throw "Command '$($command.id)' targets the QML background but background.file is missing."
    }
    if ($target -eq 'native' -and -not $manifest.native) {
        throw "Command '$($command.id)' targets native code but the native DLL is missing."
    }
}

$stagingRoot = [System.IO.Path]::GetFullPath((Join-Path ([System.IO.Path]::GetTempPath()) 'xiaoji-plugin-package'))
$staging = [System.IO.Path]::GetFullPath((Join-Path $stagingRoot ($manifest.id + '\' + $manifest.version)))
if (-not $staging.StartsWith($stagingRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid staging path.' }
if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force }
New-Item -ItemType Directory -Force -Path $staging | Out-Null

function Copy-Tree([string]$entry, [string]$destination) {
    $item = Get-Item -LiteralPath $entry -Force
    if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) { throw "Linked entries are not allowed: $entry" }
    if ($item.PSIsContainer) {
        New-Item -ItemType Directory -Force -Path $destination | Out-Null
        foreach ($child in Get-ChildItem -LiteralPath $entry -Force) { Copy-Tree $child.FullName (Join-Path $destination $child.Name) }
    } else {
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
        Copy-Item -LiteralPath $entry -Destination $destination -Force
    }
}

function Copy-Entry([string]$relative) {
    $normalized = $relative.Replace('\', '/')
    $segments = $normalized.Split('/')
    if (-not $normalized -or $normalized.StartsWith('/') -or $normalized.IndexOfAny([char[]]':*?"<>|') -ge 0 -or
        ($segments | Where-Object { $_ -in @('', '.', '..') -or $_.EndsWith('.') -or $_.EndsWith(' ') -or $_ -match '^(?i:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)' })) {
        throw "Invalid plugin entry: $relative"
    }
    $entryPath = [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $relative))
    if (-not $entryPath.StartsWith($sourceRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) { throw "Plugin entry escaped its root: $relative" }
    $ancestor = $entryPath
    while ($ancestor -and $ancestor.Length -ge $sourceRoot.Length) {
        if ((Get-Item -LiteralPath $ancestor -Force).Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            throw "Linked plugin path is not allowed: $ancestor"
        }
        $ancestor = Split-Path -Parent $ancestor
    }
    if (-not (Test-Path -LiteralPath $entryPath)) { throw "Plugin entry is missing: $relative" }
    Copy-Tree $entryPath (Join-Path $staging $relative)
}

Copy-Entry 'plugin.json'
if ($manifest.native) { Copy-Entry $manifest.native }
$iconNames = @('puzzle', 'keyboard', 'repeat', 'monitor', 'settings', 'info', 'bar-chart', 'music')
if ($manifest.PSObject.Properties['icon']) {
    if ($manifest.icon -isnot [string] -or -not $manifest.icon -or $manifest.icon.Length -gt 256) { throw 'Invalid plugin icon.' }
    if ($manifest.icon -cnotin $iconNames) {
        if ($manifest.icon -notmatch '\.(svg|png)$') { throw 'Plugin icon must be a shared name or SVG/PNG package path.' }
        Copy-Entry $manifest.icon
    }
}
foreach ($page in $pages) {
    Copy-Entry $page.file
    if ($page.PSObject.Properties['icon']) {
        if ($page.icon -isnot [string] -or -not $page.icon -or $page.icon.Length -gt 256) { throw "Invalid page icon: $($page.id)" }
        if ($page.icon -cnotin $iconNames) {
            if ($page.icon -notmatch '\.(svg|png)$') { throw "Page icons must be shared names or SVG/PNG package paths: $($page.id)" }
            Copy-Entry $page.icon
        }
    }
}
if ($background -and $background.file) { Copy-Entry $background.file }
foreach ($panel in $panels) { Copy-Entry $panel.file }
foreach ($window in $windows) { Copy-Entry $window.file }
if ($manifest.soundPack) {
    foreach ($file in ($manifest.soundPack.PSObject.Properties.Value | Select-Object -Unique)) { Copy-Entry $file }
}
foreach ($resource in $resources) { Copy-Entry $resource }
if ($hasManagement) {
    foreach ($operation in $management.PSObject.Properties) {
        if ($operation.Name -notin @('install', 'repair', 'uninstall')) { throw "Unsupported management operation: $($operation.Name)" }
        Copy-Entry $operation.Value.file
    }
}
foreach ($license in Get-ChildItem -LiteralPath $sourceRoot -File -Filter 'LICENSE*') { Copy-Entry $license.Name }

if (Test-Path -LiteralPath (Join-Path $staging 'config.json')) { throw 'User config.json cannot be packaged.' }
$reserved = Get-ChildItem -LiteralPath $staging -Recurse -Force -File -Filter '.installation.json'
if ($reserved) { throw '.installation.json is reserved by the host and cannot be packaged.' }

if (-not $PackageName) { $PackageName = $manifest.id }
if ($PackageName -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$') { throw 'Invalid package name.' }
if (-not $OutputDirectory) { $OutputDirectory = 'dist' }
if ([System.IO.Path]::IsPathRooted($OutputDirectory)) {
    $outputRoot = [System.IO.Path]::GetFullPath($OutputDirectory)
} else {
    $outputRoot = [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path $OutputDirectory))
}
New-Item -ItemType Directory -Force -Path $outputRoot | Out-Null
$zipPath = Join-Path $outputRoot ($PackageName + '-v' + $manifest.version + '.zip')
if (Test-Path -LiteralPath $zipPath) {
    throw "A package for this version already exists: $zipPath. Bump the plugin version instead of overwriting it."
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($staging, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false, $utf8)
if ((Get-Item -LiteralPath $zipPath).Length -gt 64MB) {
    Remove-Item -LiteralPath $zipPath -Force
    throw 'The package exceeds the host limit of 64 MB; reduce the declared resources.'
}
$digest = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
[System.IO.File]::WriteAllText($zipPath + '.sha256', $digest + "`n", $utf8)
Remove-Item -LiteralPath $staging -Recurse -Force

Write-Output $zipPath
Write-Output ('SHA256: ' + $digest)
Write-Output 'Import the ZIP in XiaoJi: Plugin Center > Import.'
