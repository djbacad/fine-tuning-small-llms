# Run after benchmark.ps1. The small sample is a prefix of the main split.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root 'backend\.venv\Scripts\python.exe'
$env:PYTHONUTF8 = '1'
foreach ($method in @('lora','qlora')) {
    & $python -u (Join-Path $root 'backend\train.py') $method --run small --count 256
    if ($LASTEXITCODE) { throw "$method training failed." }
}
foreach ($run in @('small','main')) {
    & $python -u (Join-Path $root 'backend\futures.py') --run $run
    if ($LASTEXITCODE) { throw "$run evaluation failed." }
}
