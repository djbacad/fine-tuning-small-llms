# Run after benchmark.ps1. The small sample is a prefix of the main split.
param([ValidateSet('qwen','smol','olmo')][string]$Model = 'qwen')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root 'backend\.venv\Scripts\python.exe'
$env:PYTHONUTF8 = '1'
foreach ($method in @('lora','qlora')) {
    & $python -u (Join-Path $root 'backend\train.py') $method --model $Model --run "$Model-small" --count 256
    if ($LASTEXITCODE) { throw "$method training failed." }
}
foreach ($run in @("$Model-small",$Model)) {
    & $python -u (Join-Path $root 'backend\futures.py') --model $Model --run $run
    if ($LASTEXITCODE) { throw "$run evaluation failed." }
}
