param([switch]$Live, [int]$Port = 8017)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cache = Join-Path $root '.cache'
$env:TEMP = $env:TMP = $env:TMPDIR = Join-Path $cache 'tmp'
$env:npm_config_cache = Join-Path $cache 'npm'
$env:PYTHONUTF8 = '1'
New-Item -ItemType Directory -Force -Path $env:TEMP | Out-Null
Push-Location (Join-Path $root 'frontend')
try {
    if (!(Test-Path -LiteralPath 'node_modules\.bin\vite.cmd')) {
        npm.cmd ci --ignore-scripts
        if ($LASTEXITCODE) { throw 'Frontend installation failed.' }
    }
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Frontend build failed.' }
    if ($Live) {
        & (Join-Path $root 'backend\.venv\Scripts\python.exe') (Join-Path $root 'backend\serve.py') --port $Port --live
    } else {
        npm.cmd run preview -- --port $Port --strictPort
    }
} finally {
    Pop-Location
}
