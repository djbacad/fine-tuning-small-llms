param(
    [string]$Run = 'main',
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
if (!$EvaluateOnly) {
    foreach ($method in @('lora','qlora')) {
        & $python -u (Join-Path $root 'backend\train.py') $method --run $Run --count $Count --rank $Rank --epochs $Epochs --seed $Seed
        if ($LASTEXITCODE) { throw "$method training failed." }
    }
}
& $python -u (Join-Path $root 'backend\evaluate.py') --run $Run
if ($LASTEXITCODE) { throw 'Evaluation failed.' }
