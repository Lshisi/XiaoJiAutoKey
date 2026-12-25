param(
    [string] $QtVersion = "",
    [string] $QtRoot = "",
    [string] $QtSourceDir = "",
    [string] $InstallDir = "",
    [string] $BuildDir = "",
    [string] $CMakePath = "",
    [string] $PythonPath = "",
    [string] $NinjaPath = "",
    [string] $VcVarsAll = "",
    [string] $Proxy = "",
    [int] $Parallel = 0,
    [switch] $Ltcg,
    [switch] $Incremental,
    [switch] $RemoveIntermediates
)

$ErrorActionPreference = "Stop"

# Compatibility wrapper for the familiar one-command Qt build workflow.
$buildArguments = @{}
foreach ($parameterName in $PSBoundParameters.Keys) {
    $buildArguments[$parameterName] = $PSBoundParameters[$parameterName]
}

& (Join-Path $PSScriptRoot "build-static-qt.ps1") @buildArguments
exit $LASTEXITCODE
