# Start Velari Lab from PowerShell. Press Ctrl+C to stop the server.
param(
    [ValidateRange(1, 65535)]
    [int]$Port = 8017,
    [switch]$Recorded
)

$ErrorActionPreference = 'Stop'
$python = Join-Path $PSScriptRoot 'backend\.venv\Scripts\python.exe'
$useLive = $false
if (!$Recorded -and (Test-Path -LiteralPath $python -PathType Leaf)) {
    $models = & $python -c "from serve import available_models; print(', '.join(available_models()))"
    $useLive = ($LASTEXITCODE -eq 0 -and !!$models)
    if ($useLive) { Write-Host "Available on GPU: $models" }
}

$mode = if ($useLive) { 'live translations' } else { 'recorded results' }
Write-Host "Starting Velari Lab ($mode) at http://127.0.0.1:$Port/"
Write-Host 'Keep this terminal open. Press Ctrl+C to stop.'
& (Join-Path $PSScriptRoot 'scripts\view.ps1') -Port $Port -Live:$useLive
