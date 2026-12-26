# A separate 12-epoch learning-rate schedule. The four-epoch benchmark stays intact.
param(
    [ValidateSet('all','qwen','smol','olmo')][string]$Model = 'all',
    [switch]$EvaluateOnly
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root 'backend\.venv\Scripts\python.exe'
$env:PYTHONUTF8 = '1'
$models = if ($Model -eq 'all') { @('qwen','smol','olmo') } else { @($Model) }
foreach ($key in $models) {
    if (!$EvaluateOnly) {
        foreach ($method in @('lora','qlora')) {
            & $python -u (Join-Path $root 'backend\train.py') $method --model $key --epoch-study
            if ($LASTEXITCODE) { throw "$key $method training failed." }
        }
    }
    & $python -u (Join-Path $root 'backend\epochs.py') --model $key
    if ($LASTEXITCODE) { throw "$key checkpoint evaluation failed." }
}
