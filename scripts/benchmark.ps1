param(
    [ValidateSet('all','qwen','smol','olmo')][string]$Model = 'all',
    [string]$Run,
    [int]$Count = 1024,
    [int]$Rank = 16,
    [int]$Epochs = 4,
    [int]$Seed = 3407,
    [switch]$EvaluateOnly
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root 'backend\.venv\Scripts\python.exe'
$env:PYTHONUTF8 = '1'
$models = if ($Model -eq 'all') { @('qwen','smol','olmo') } else { @($Model) }
foreach ($key in $models) {
    $folder = if (!$Run) { $key } elseif ($Model -eq 'all') { "$key-$Run" } else { $Run }
    if (!$EvaluateOnly) {
        foreach ($method in @('lora','qlora')) {
            & $python -u (Join-Path $root 'backend\train.py') $method --model $key --run $folder --count $Count --rank $Rank --epochs $Epochs --seed $Seed
            if ($LASTEXITCODE) { throw "$key $method training failed." }
        }
    }
    & $python -u (Join-Path $root 'backend\evaluate.py') --model $key --run $folder
    if ($LASTEXITCODE) { throw "$key evaluation failed." }
}
