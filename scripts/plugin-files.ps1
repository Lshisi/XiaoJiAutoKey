function Read-XiaojiPluginManifest([string]$SourceDirectory) {
    $pluginManifest = Get-Content -LiteralPath (Join-Path $SourceDirectory 'plugin.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    # 允许清单中的正式版和带数字序号的候选版。
    $versionPattern = '^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})(?:-rc\.[1-9][0-9]{0,5})?$'
    if ($pluginManifest.id -notmatch '^[a-z0-9][a-z0-9.-]{1,94}[a-z0-9]$' -or
        $pluginManifest.id.Contains('..') -or $pluginManifest.version -cnotmatch $versionPattern) {
        throw 'Invalid plugin identity or version.'
    }
    return $pluginManifest
}

function Copy-XiaojiPluginFiles([string]$SourceDirectory, [string]$DestinationDirectory) {
    $pluginSourceRoot = (Resolve-Path -LiteralPath $SourceDirectory).Path.TrimEnd('\')
    $pluginDestinationRoot = [System.IO.Path]::GetFullPath($DestinationDirectory).TrimEnd('\')
    $pluginManifest = Read-XiaojiPluginManifest $pluginSourceRoot

    function Copy-PluginTree([string]$Entry, [string]$Destination) {
        $pluginItem = Get-Item -LiteralPath $Entry -Force
        if ($pluginItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            throw "Linked plugin entry is not allowed: $Entry"
        }
        if ($pluginItem.PSIsContainer) {
            New-Item -ItemType Directory -Force -Path $Destination | Out-Null
            foreach ($child in Get-ChildItem -LiteralPath $Entry -Force) {
                Copy-PluginTree $child.FullName (Join-Path $Destination $child.Name)
            }
        } else {
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Destination) | Out-Null
            Copy-Item -LiteralPath $Entry -Destination $Destination -Force
        }
    }

    function Copy-PluginEntry([string]$Relative) {
        $normalized = $Relative.Replace('\', '/')
        $segments = $normalized.Split('/')
        if (-not $normalized -or $normalized.StartsWith('/') -or $normalized.IndexOfAny([char[]]':*?"<>|') -ge 0 -or
            ($segments | Where-Object { $_ -in @('', '.', '..') -or $_.EndsWith('.') -or $_.EndsWith(' ') -or $_ -match '^(?i:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)' })) {
            throw "Invalid plugin entry: $Relative"
        }
        $entryPath = [System.IO.Path]::GetFullPath((Join-Path $pluginSourceRoot $Relative))
        if (-not $entryPath.StartsWith($pluginSourceRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
            throw "Plugin entry escaped its root: $Relative"
        }
        $entryAncestor = $entryPath
        while ($entryAncestor -and $entryAncestor.Length -ge $pluginSourceRoot.Length) {
            if ((Get-Item -LiteralPath $entryAncestor -Force).Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
                throw "Linked plugin path is not allowed: $entryAncestor"
            }
            $entryAncestor = Split-Path -Parent $entryAncestor
        }
        Copy-PluginTree $entryPath (Join-Path $pluginDestinationRoot $Relative)
    }

    Copy-PluginEntry 'plugin.json'
    if ($pluginManifest.native) { Copy-PluginEntry $pluginManifest.native }
    $pageIconNames = @('puzzle', 'keyboard', 'repeat', 'monitor', 'settings', 'info', 'bar-chart', 'music')
    if ($pluginManifest.PSObject.Properties['icon']) {
        if ($pluginManifest.icon -isnot [string] -or -not $pluginManifest.icon -or $pluginManifest.icon.Length -gt 256) {
            throw 'Invalid plugin icon.'
        }
        if ($pluginManifest.icon -cnotin $pageIconNames) {
            if ($pluginManifest.icon -notmatch '\.(svg|png)$') { throw 'Plugin icon must be a shared name or SVG/PNG package path.' }
            Copy-PluginEntry $pluginManifest.icon
        }
    }
    foreach ($page in $pluginManifest.pages) {
        Copy-PluginEntry $page.file
        if ($page.PSObject.Properties['icon']) {
            if ($page.icon -isnot [string] -or -not $page.icon -or $page.icon.Length -gt 256) {
                throw "Invalid page icon: $($page.id)"
            }
            if ($page.icon -cnotin $pageIconNames) {
                if ($page.icon -notmatch '\.(svg|png)$') { throw "Page icons must be shared names or SVG/PNG package paths: $($page.id)" }
                Copy-PluginEntry $page.icon
            }
        }
    }
    if ($pluginManifest.background.file) { Copy-PluginEntry $pluginManifest.background.file }
    foreach ($panel in $pluginManifest.panels) { Copy-PluginEntry $panel.file }
    foreach ($window in $pluginManifest.windows) { Copy-PluginEntry $window.file }
    # 同一段音频可以供多个事件共用，沿用包内路径与链接检查。
    if ($pluginManifest.soundPack) {
        foreach ($file in ($pluginManifest.soundPack.PSObject.Properties.Value | Select-Object -Unique)) { Copy-PluginEntry $file }
    }
    foreach ($resource in $pluginManifest.resources) { Copy-PluginEntry $resource }
    if ($pluginManifest.management) {
        foreach ($operation in $pluginManifest.management.PSObject.Properties) { Copy-PluginEntry $operation.Value.file }
    }
    foreach ($license in Get-ChildItem -LiteralPath $pluginSourceRoot -File -Filter 'LICENSE*') { Copy-PluginEntry $license.Name }
    if (Test-Path -LiteralPath (Join-Path $pluginDestinationRoot 'config.json')) { throw 'User config.json cannot be packaged.' }
}
