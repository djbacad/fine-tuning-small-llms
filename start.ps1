# Start Velari Lab from PowerShell. Press Ctrl+C to stop the server.
param(
    [ValidateRange(1, 65535)]
    [int]$Port = 8017,
    [switch]$Recorded
)

$ErrorActionPreference = 'Stop'
$useLive = -not $Recorded
if ($useLive) {
    foreach ($file in @(
        'backend\.venv\Scripts\python.exe'
        'artifacts\main\lora\adapter_model.safetensors'
        'artifacts\main\qlora\adapter_model.safetensors'
    )) {
        if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot $file) -PathType Leaf)) {
            Write-Host "Missing $file. Using the saved benchmark."
            $useLive = $false
            break
        }
    }
}

$mode = if ($useLive) { 'live translations' } else { 'recorded results' }
Write-Host "Starting Velari Lab ($mode) at http://127.0.0.1:$Port/"
Write-Host 'Keep this terminal open. Press Ctrl+C to stop.'
& (Join-Path $PSScriptRoot 'scripts\view.ps1') -Port $Port -Live:$useLive
