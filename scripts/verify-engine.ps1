[CmdletBinding()]
param(
    [string[]]$Driver = @('recording'),
    [ValidateSet('all','regression','single','composite','complex','validation','stress','config','external','K1','K2','K3','K4','K5','related','macro')]
    [string]$Suite = 'all',
    [string]$Case = '',
    [string]$Tag = '',
    [uint32]$Seed = 117,
    [ValidateRange(1,20)][int]$Repeat = 1,
    [ValidateRange(10,7200)][int]$TimeoutSeconds = 900,
    [string]$QtPrefixPath = '',
    [string]$CMakePath = '',
    [string]$BuildDirectory = '',
    [string]$OutputRoot = '',
    [string]$CatalogPath = '',
    [string]$DdRuntimeDirectory = '',
    [switch]$BuildOnly,
    [switch]$List,
    [switch]$AllowRealInput
)

$ErrorActionPreference = 'Stop'
$repo = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$source = Join-Path $repo 'verification\engine'
$fixtures = Join-Path $repo 'verification\fixtures'
$catalog = if ($CatalogPath) { [IO.Path]::GetFullPath($CatalogPath) } else { Join-Path $repo 'verification\scenarios\catalog.json' }
if (!$BuildDirectory) { $BuildDirectory = Join-Path $repo 'build-qt6\engine-verification' }
if (!$OutputRoot) { $OutputRoot = Join-Path $BuildDirectory 'runs' }
if (!$DdRuntimeDirectory) { $DdRuntimeDirectory = Join-Path $repo 'plugins\driver-dd\driver' }
$BuildDirectory = [IO.Path]::GetFullPath($BuildDirectory)
$OutputRoot = [IO.Path]::GetFullPath($OutputRoot)
$drivers = @($Driver | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim().ToLowerInvariant() } | Select-Object -Unique)
foreach ($name in $drivers) {
    if ($name -notin @('recording','dd','xiaoji')) { throw "Unknown driver: $name" }
}
if (!$drivers.Count) { throw 'At least one driver is required.' }
if ($BuildDirectory -eq $repo) { throw 'The repository root cannot be the build directory.' }
if (!$BuildOnly -and !$List -and @($drivers | Where-Object { $_ -ne 'recording' }).Count -and !$AllowRealInput) {
    throw 'Real drivers require -AllowRealInput. The default recording backend sends no system input.'
}
. (Join-Path $PSScriptRoot 'local-build.ps1')
$CMakePath = Get-XiaojiCMake $CMakePath
$QtPrefixPath = Get-XiaojiQtPrefix $QtPrefixPath -Static
if ($CMakePath -match 'CommonExtensions[\\/]Microsoft[\\/]CMake') {
    throw 'Use standalone CMake, not the VS BuildTools bundled CMake.'
}
if (!(Test-Path -LiteralPath $CMakePath -PathType Leaf)) { throw "CMake not found: $CMakePath" }
if (!(Test-Path -LiteralPath $QtPrefixPath -PathType Container)) { throw "Qt not found: $QtPrefixPath" }

function Write-Json($Path, $Value) {
    [IO.File]::WriteAllText($Path, ($Value | ConvertTo-Json -Depth 100), [Text.UTF8Encoding]::new($false))
}
function Get-HashMap($Paths) {
    $map = [ordered]@{}
    foreach ($p in @($Paths | Sort-Object -Unique)) {
        $map[$p] = if (Test-Path -LiteralPath $p -PathType Leaf) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash } else { $null }
    }
    return $map
}
function Quote-NativeArgument([string]$Value) {
    # CommandLineToArgvW quoting, including embedded quotes and trailing slashes.
    $escaped = [regex]::Replace($Value, '(\\*)"', '$1$1\"')
    $escaped = [regex]::Replace($escaped, '(\\+)$', '$1$1')
    return '"' + $escaped + '"'
}
function Invoke-CMake([string[]]$NativeArguments, [string]$LogName) {
    $argumentLine = ($NativeArguments | ForEach-Object { Quote-NativeArgument $_ }) -join ' '
    $stdout = Join-Path $BuildDirectory "$LogName.stdout.log"
    $stderr = Join-Path $BuildDirectory "$LogName.stderr.log"
    $buildProcess = Start-Process -FilePath $CMakePath -ArgumentList $argumentLine -WorkingDirectory $repo `
        -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $null = $buildProcess.Handle
    $buildProcess.WaitForExit()
    $buildProcess.Refresh()
    $code = $buildProcess.ExitCode
    $lines = @(Get-Content -LiteralPath $stdout -Encoding UTF8)
    $lines += @(Get-Content -LiteralPath $stderr -Encoding UTF8)
    $lines | Tee-Object -FilePath (Join-Path $BuildDirectory "$LogName.log") | Write-Host
    if ($null -eq $code -or $code -ne 0) { throw "CMake $LogName failed: $code" }
}

$guardPaths = @((Join-Path $repo 'config.json'), (Join-Path $repo 'build-qt6\Release\config.json'),
    (Join-Path $DdRuntimeDirectory 'config.json'), $catalog)
$guardPaths += @(Get-ChildItem -LiteralPath $fixtures -File | ForEach-Object { $_.FullName })
$before = Get-HashMap $guardPaths
New-Item -ItemType Directory -Path $BuildDirectory -Force | Out-Null
$originalPath = [Environment]::GetEnvironmentVariable('Path','Process')
if (!$originalPath) { $originalPath = [Environment]::GetEnvironmentVariable('PATH','Process') }
$originalPathExt = [Environment]::GetEnvironmentVariable('PATHEXT','Process')
try {
    [Environment]::SetEnvironmentVariable('PATH',$null,'Process')
    $cleanPath = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\Wbem;$PSHOME"
    [Environment]::SetEnvironmentVariable('Path',$cleanPath,'Process')
    [Environment]::SetEnvironmentVariable('PATHEXT',".COM;.EXE;.BAT;.CMD;$originalPathExt",'Process')
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    $hasVs2022 = $false
    if (Test-Path -LiteralPath $vswhere -PathType Leaf) {
        $vs2022Path = (& $vswhere -version '[17.0,18.0)' -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath | Select-Object -First 1)
        $hasVs2022 = -not [string]::IsNullOrWhiteSpace($vs2022Path)
    }
    $generatorArgs = @('-G','Visual Studio 17 2022','-A','x64')
    if (!$hasVs2022) {
        if (Test-Path -LiteralPath $vswhere -PathType Leaf) {
            $vcVars = (& $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -find 'VC\Auxiliary\Build\vcvarsall.bat' | Select-Object -First 1)
            if ($vcVars) {
                $envDump = & cmd.exe /d /c "`"$($vcVars.Trim())`" x64 >NUL 2>&1 && set"
                if ($LASTEXITCODE -ne 0) { throw 'Failed to initialize MSVC x64 environment.' }
                foreach ($line in $envDump) {
                    if ($line -match '^([^=]+)=(.*)$') {
                        if ($Matches[1] -ieq 'Path') { $cleanPath = $Matches[2] }
                        else { [Environment]::SetEnvironmentVariable($Matches[1],$Matches[2],'Process') }
                    }
                }
                [Environment]::SetEnvironmentVariable('PATH',$null,'Process')
                [Environment]::SetEnvironmentVariable('Path',$cleanPath,'Process')
            }
        }
        $clCmd = Get-Command cl.exe -ErrorAction SilentlyContinue
        if (!$clCmd) {
            throw 'MSVC cl.exe not found after environment setup.'
        }
        $ninjaCmd = Get-Command ninja.exe -ErrorAction SilentlyContinue
        if (!$ninjaCmd) {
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
            foreach ($dir in @($originalPath -split ';')) {
                if ($dir) { $ninjaCandidates += (Join-Path $dir.Trim() 'ninja.exe') }
            }
            $resolvedNinja = $ninjaCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -First 1
            if ($resolvedNinja) {
                $cleanPath = "$cleanPath;$(Split-Path -Parent $resolvedNinja)"
                [Environment]::SetEnvironmentVariable('PATH',$null,'Process')
                [Environment]::SetEnvironmentVariable('Path',$cleanPath,'Process')
                $ninjaCmd = Get-Command ninja.exe -ErrorAction SilentlyContinue
            }
        }
        if (!$ninjaCmd) {
            throw 'ninja.exe not found. Install Ninja or the Visual Studio CMake Ninja component.'
        }
        $clCompilerPath = $clCmd.Source.Replace('\','/')
        $ninjaProgramPath = $ninjaCmd.Source.Replace('\','/')
        $cachePath = Join-Path $BuildDirectory 'CMakeCache.txt'
        if (Test-Path -LiteralPath $cachePath -PathType Leaf) {
            $cacheText = Get-Content -LiteralPath $cachePath -Raw
            if ($cacheText -match '(?m)^CMAKE_CXX_COMPILER:[^=]+=(.+)$') {
                $cachedCl = $Matches[1].Trim()
                if ([string]::Equals($cachedCl.Replace('\','/'), $clCompilerPath, [System.StringComparison]::OrdinalIgnoreCase)) {
                    $clCompilerPath = $cachedCl
                }
            }
        }
        $generatorArgs = @(
            '-G','Ninja Multi-Config',
            "-DCMAKE_MAKE_PROGRAM=$ninjaProgramPath",
            "-DCMAKE_C_COMPILER=$clCompilerPath",
            "-DCMAKE_CXX_COMPILER=$clCompilerPath"
        )
    }
    $qt6ConfigDir = Join-Path $QtPrefixPath 'lib\cmake\Qt6'
    Invoke-CMake (@('-S',$source,'-B',$BuildDirectory) + $generatorArgs + @("-DCMAKE_PREFIX_PATH=$QtPrefixPath","-DQt6_DIR=$qt6ConfigDir")) 'configure'
    Invoke-CMake @('--build',$BuildDirectory,'--config','Release','--target','engine-checks','--parallel','8') 'build'
} finally {
    [Environment]::SetEnvironmentVariable('PATH',$null,'Process')
    [Environment]::SetEnvironmentVariable('Path',$originalPath,'Process')
    [Environment]::SetEnvironmentVariable('PATHEXT',$originalPathExt,'Process')
}
if ($BuildOnly) {
    Write-Host "Build completed. No verification executable was started: $BuildDirectory\Release\engine-checks.exe"
    return
}

$exe = Join-Path $BuildDirectory 'Release\engine-checks.exe'
$git = (Get-Command git.exe -ErrorAction SilentlyContinue).Source
if (!$git) {
    foreach ($path in @("$env:ProgramFiles\Git\cmd\git.exe", (Join-Path ([IO.Path]::GetPathRoot($repo)) 'software\Git\cmd\git.exe'))) {
        if (Test-Path -LiteralPath $path -PathType Leaf) { $git = $path; break }
    }
}
if (!$git) { throw 'Git is required to record source provenance.' }
try {
    [Environment]::SetEnvironmentVariable('PATHEXT',".COM;.EXE;.BAT;.CMD;$originalPathExt",'Process')
    $commit = (& $git -C $repo rev-parse HEAD | Out-String).Trim()
    if ($LASTEXITCODE) { throw 'Cannot identify current commit.' }
    $statusBefore = (& $git -C $repo status --porcelain | Out-String)
    if ($LASTEXITCODE) { throw 'Cannot record working tree state.' }
} finally {
    [Environment]::SetEnvironmentVariable('PATHEXT',$originalPathExt,'Process')
}
$run = Join-Path $OutputRoot ((Get-Date).ToString('yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Path $run | Out-Null
Copy-Item -LiteralPath $catalog -Destination (Join-Path $run 'catalog.snapshot.json')
$runs = @()
$exitStatus = 0
$stop = $false
$manifest = [ordered]@{
    schemaVersion = 1; commit = $commit; sourceDirty = [bool]$statusBefore.Trim(); trackedStatus = $statusBefore
    startedAt = [DateTime]::UtcNow.ToString('o'); suite = $Suite; caseFilter = $Case; tag = $Tag; seed = $Seed
    exeSHA256 = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
    catalogSHA256 = (Get-FileHash -LiteralPath $catalog -Algorithm SHA256).Hash
    catalogPath = $catalog; catalogOnly = [bool]$CatalogPath
    requestedDrivers = $drivers; repeat = $Repeat; listOnly = [bool]$List; userFilesBefore = $before
}
Write-Json (Join-Path $run 'manifest.json') $manifest
try {
    if (!$List -and (Get-Process -Name XiaoJiAutoKey,engine-checks -ErrorAction SilentlyContinue)) {
        throw 'Close the main application and other verification processes before running.'
    }
    foreach ($driverName in $drivers) {
        if ($stop) { break }
        for ($iteration=1; $iteration -le $Repeat; $iteration++) {
            $output = Join-Path $run "$driverName-$iteration"
            New-Item -ItemType Directory -Path $output | Out-Null
            $arguments = @('--driver',$driverName,'--suite',$Suite,'--fixtures',$fixtures,'--catalog',$catalog,
                '--runtime',$DdRuntimeDirectory,'--output',$output,'--commit',$commit,'--seed',"$Seed",'--timeout-ms',"$($TimeoutSeconds*1000)")
            if ($Case) { $arguments += @('--case',$Case) }
            if ($Tag) { $arguments += @('--tag',$Tag) }
            if ($List) { $arguments += '--list' }
            if ($CatalogPath) { $arguments += '--catalog-only' }
            if ($AllowRealInput) { $arguments += '--allow-real-input' }
            if ($statusBefore.Trim()) { $arguments += '--source-dirty' }
            if ($driverName -ne 'recording' -and !$List) {
                Write-Warning "Real $driverName input will be intercepted. Do not use the keyboard/mouse during this run. Escape aborts."
                Start-Sleep -Seconds 3
            }
            $argumentLine = ($arguments | ForEach-Object { Quote-NativeArgument $_ }) -join ' '
            $processPathWithQt = [Environment]::GetEnvironmentVariable('Path','Process')
            $qtBinDir = Join-Path $QtPrefixPath 'bin'
            if (Test-Path -LiteralPath $qtBinDir -PathType Container) {
                [Environment]::SetEnvironmentVariable('PATH',$null,'Process')
                [Environment]::SetEnvironmentVariable('Path',"$qtBinDir;$processPathWithQt",'Process')
            }
            $process = Start-Process -FilePath $exe -ArgumentList $argumentLine -WorkingDirectory $output -WindowStyle Hidden -PassThru `
                -RedirectStandardOutput (Join-Path $output 'console.log') -RedirectStandardError (Join-Path $output 'stderr.log')
            if (Test-Path -LiteralPath $qtBinDir -PathType Container) {
                [Environment]::SetEnvironmentVariable('PATH',$null,'Process')
                [Environment]::SetEnvironmentVariable('Path',$processPathWithQt,'Process')
            }
            # Windows PowerShell 5.1 otherwise loses ExitCode after WaitForExit on a detached child.
            $null = $process.Handle
            $timedOut = !$process.WaitForExit(($TimeoutSeconds+10)*1000)
            if ($timedOut) {
                [IO.File]::WriteAllText((Join-Path $output 'cancel.flag'),'watchdog timeout')
                if (!$process.WaitForExit(10000)) {
                    $process.Kill(); $process.WaitForExit()
                    Write-Warning 'The process was terminated. Input release is UNCONFIRMED; no further driver run will start.'
                }
                $stop = $true
            }
            $process.WaitForExit()
            $process.Refresh()
            $code = $process.ExitCode
            if ($null -eq $code) { $code = 2 }
            if ($timedOut) { $code = 2 }
            $reportFile = Join-Path $output 'results.json'
            $report = if (Test-Path -LiteralPath $reportFile) { Get-Content -LiteralPath $reportFile -Raw -Encoding UTF8 | ConvertFrom-Json } else { $null }
            $runs += [ordered]@{ driver=$driverName; iteration=$iteration; exitCode=$code; timedOut=$timedOut
                report=$reportFile; overall=$(if ($timedOut -or !$report) { 'ABORTED' } else { $report.overall }); counts=$report.counts }
            if ($List -and $report) { $report.results | Select-Object id,description | Format-Table -AutoSize | Out-Host }
            else { Get-Content -LiteralPath (Join-Path $output 'console.log') -Encoding UTF8 | Write-Host }
            Write-Host "$driverName / $iteration : $($runs[-1].overall), exit $code"
            if ($code -ne 0 -and ($exitStatus -eq 0 -or $code -in @(1,2,5,6))) { $exitStatus=$code }
            if ($code -in @(2,5)) { $stop=$true; break }
        }
    }
} catch {
    $exitStatus=2
    $manifest['error']=$_.Exception.Message
    Write-Warning "Verification aborted: $($_.Exception.Message)"
} finally {
    $after = Get-HashMap $guardPaths
    $unchanged = $true
    foreach ($p in $before.Keys) { if ($before[$p] -ne $after[$p]) { $unchanged=$false } }
    $manifest['completedAt']=[DateTime]::UtcNow.ToString('o')
    $manifest['runs']=$runs
    $manifest['userFilesAfter']=$after
    $manifest['guardedFilesUnchanged']=$unchanged
    try {
        [Environment]::SetEnvironmentVariable('PATHEXT',".COM;.EXE;.BAT;.CMD;$originalPathExt",'Process')
        $manifest['trackedStatusAfter']=(& $git -C $repo status --porcelain | Out-String)
        if ($LASTEXITCODE) { throw 'Cannot record final working tree state.' }
    } catch {
        $exitStatus=2
        $manifest['finalStatusError']=$_.Exception.Message
        Write-Warning "Cannot record final working tree state: $($_.Exception.Message)"
    } finally {
        [Environment]::SetEnvironmentVariable('PATHEXT',$originalPathExt,'Process')
    }
    if (!$unchanged) { $exitStatus=2; Write-Warning 'Guarded files changed; they have NOT been restored or overwritten.' }
    $manifest['exitCode']=$exitStatus
    Write-Json (Join-Path $run 'manifest.json') $manifest
    $lines = @('# Engine verification report','',"Commit: ``$commit``", "Suite: ``$Suite``; seed: $Seed; list only: $([bool]$List)",
        '', '| Driver | Iteration | Outcome | Exit |', '| --- | ---: | --- | ---: |')
    foreach ($r in $runs) { $lines += "| $($r.driver) | $($r.iteration) | $($r.overall) | $($r.exitCode) |" }
    $lines += @('',"Guarded files unchanged: $unchanged",'',
        'Each driver directory contains results.json (expectations, observed states, generated random actions and coverage), events.csv and owners.csv.',
        'Recording output is NOT real-driver evidence. NOT_VERIFIED/BLOCKED/CONTAMINATED are not passes. No automatic retries are performed.',
        'Game acceptance, physical WM_INPUT ingress, full application feedback filtering and real foreground recognition are not certified.')
    [IO.File]::WriteAllLines((Join-Path $run 'report.md'),$lines,[Text.UTF8Encoding]::new($false))
    Write-Host "Reports: $run"
}
if ($exitStatus) { exit $exitStatus }
