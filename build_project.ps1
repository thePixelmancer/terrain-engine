#!/usr/bin/env pwsh
# Build script for Regolith addon projects

Set-Location $PSScriptRoot

# Helpers

function Divider { param([string]$Char = "=", [int]$Len = 70)
    Write-Host ($Char * $Len) -ForegroundColor Cyan
}

function Info  ([string]$msg) { Write-Host $msg -ForegroundColor White }
function Hint  ([string]$msg) { Write-Host $msg -ForegroundColor Gray }
function Ok    ([string]$msg) { Write-Host $msg -ForegroundColor Green }
function Warn  ([string]$msg) { Write-Host $msg -ForegroundColor Yellow }
function Err   ([string]$msg) { Write-Host $msg -ForegroundColor Red }

# Graceful Ctrl-C handling
[Console]::TreatControlCAsInput = $false
$null = [Console]::CancelKeyPress  # bind the event
Register-EngineEvent -SourceIdentifier PowerShell.Exiting -Action {
    Write-Host ""
    Warn "Build interrupted."
} | Out-Null

# Welcome

Divider
Ok   "  Welcome to the Regolith Build Script!"
Divider
Write-Host ""
Info "This script builds Minecraft content using Regolith."
Write-Host ""
Warn "What is Regolith?"
Hint "Regolith is a build system for Minecraft Bedrock addons. It takes your"
Hint "source files, scripts, and templates and processes, combines, and packages"
Hint "them into the folder structure Minecraft Bedrock Edition can load."
Write-Host ""
Info "This process will:"
Hint "  - Install required build tools and filters (if needed)"
Hint "  - Execute scripts to generate game content"
Hint "  - Process textures, models, and other assets"
Hint "  - Package everything into a ready-to-use addon"
Write-Host ""

$continue = Read-Host "Do you want to continue? (Y/n)"
if ($continue -eq "n" -or $continue -eq "N") {
    Warn "Build cancelled."
    exit 0
}

Write-Host ""

# Parse config.json (single pass)

$addonName      = (Get-Item $PSScriptRoot).Name   # fallback
$profiles       = @()
$config         = $null

try {
    if (-not (Test-Path "config.json")) { throw "config.json not found" }

    $config = Get-Content "config.json" -Raw | ConvertFrom-Json

    if ($config.name)                          { $addonName = $config.name }
    if ($config.regolith.profiles) {
        $profiles = @($config.regolith.profiles.PSObject.Properties | ForEach-Object {
            [PSCustomObject]@{
                Name        = $_.Name
                Description = if ($_.Value.description) { $_.Value.description } else { "" }
            }
        })
    }
}
catch {
    Warn "Could not parse config.json: $($_.Exception.Message)"
    Warn "Continuing with defaults."
}

Ok "Building: $addonName"
Write-Host ""

# Check Regolith

Warn "Checking Regolith installation..."

if (-not (Get-Command regolith -ErrorAction SilentlyContinue)) {
    Write-Host ""
    Err  "Regolith is not installed or not in PATH."
    Warn "Install it from: https://github.com/Bedrock-OSS/regolith"
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

# Show version
$regolithVersion = (& regolith --version 2>&1) | Select-String '\d+\.\d+' | ForEach-Object { $_.Matches[0].Value }
if ($regolithVersion) { Hint "Regolith version: $regolithVersion" }

Warn "Installing/checking Regolith filters..."
& regolith install-all
if ($LASTEXITCODE -ne 0) {
    Err "regolith install-all failed (exit $LASTEXITCODE)."
    Err "Check your Regolith installation: https://github.com/Bedrock-OSS/regolith"
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host ""

# Profile selection

$selectedProfile = "default"

if ($profiles.Count -eq 0) {
    Warn "No profiles found in config.json - using 'default'."
}
elseif ($profiles.Count -eq 1) {
    $selectedProfile = $profiles[0].Name
    Ok "Using profile: $selectedProfile"
}
else {
    Info "Available profiles:"
    Write-Host ""
    for ($i = 0; $i -lt $profiles.Count; $i++) {
        $num  = "$($i + 1).".PadRight(4)
        $name = $profiles[$i].Name.PadRight(16)
        $desc = if ($profiles[$i].Description) { "- $($profiles[$i].Description)" } else { "" }
        Write-Host "  $num $name $desc" -ForegroundColor White
    }

    Write-Host ""
    Warn "Profile tips:"
    Hint "  dev          Outputs directly to Minecraft's development folders"
    Hint "  default      Creates addon files in this project directory"
    Hint "  release/build  Creates a .mcaddon package for easy installation"
    Write-Host ""
    Ok "For testers: choose 'release' or 'build' to get a portable .mcaddon file."
    Write-Host ""

    $choiceNum = 0
    do {
        $choice = Read-Host "Select a profile (1-$($profiles.Count)) or press Enter for default"

        if ([string]::IsNullOrWhiteSpace($choice)) {
            Warn "Using default profile."
            break
        }

        if ([int]::TryParse($choice, [ref]$choiceNum) -and
            $choiceNum -ge 1 -and $choiceNum -le $profiles.Count) {
            $selectedProfile = $profiles[$choiceNum - 1].Name
            break
        }

        Err "Invalid selection. Enter a number 1-$($profiles.Count), or press Enter for default."
    } while ($true)
}

# Build

Write-Host ""
Ok "Running build with profile: $selectedProfile"
Write-Host ($("-" * 70)) -ForegroundColor Gray

$stopwatch = [System.Diagnostics.Stopwatch]::StartNew()

& regolith run $selectedProfile

$stopwatch.Stop()
$elapsed = $stopwatch.Elapsed
$elapsedStr = if ($elapsed.TotalSeconds -lt 60) {
    "{0:N1}s" -f $elapsed.TotalSeconds
} else {
    "{0}m {1:N1}s" -f [int]$elapsed.Minutes, $elapsed.Seconds
}

Write-Host ($("-" * 70)) -ForegroundColor Gray
Write-Host ""

if ($LASTEXITCODE -eq 0) {
    Ok "Build completed successfully! ($elapsedStr)"
    $outputPath = Resolve-Path "." -ErrorAction SilentlyContinue
    if ($outputPath) { Ok "Output: $outputPath" }
}
else {
    Err "Build failed with exit code $LASTEXITCODE ($elapsedStr)"
}

Write-Host ""
Read-Host "Press Enter to exit"