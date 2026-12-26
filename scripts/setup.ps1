# Run from PowerShell with uv on PATH. Resolve Python inside this checkout.
param([ValidateSet('all','qwen','smol','olmo')][string]$Model = 'all')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cache = Join-Path $root '.cache'
$env:TEMP = $env:TMP = $env:TMPDIR = Join-Path $cache 'tmp'
$env:UV_CACHE_DIR = Join-Path $cache 'uv'
$env:UV_PYTHON_INSTALL_DIR = Join-Path $cache 'py'
$env:UV_TOOL_DIR = Join-Path $cache 'tools'
$env:UV_HTTP_TIMEOUT = '600'
$env:PIP_CACHE_DIR = Join-Path $cache 'pip'
$env:PYTHONUTF8 = '1'
New-Item -ItemType Directory -Force -Path $env:TEMP | Out-Null
$venv = Join-Path $root 'backend\.venv'
$python = Join-Path $venv 'Scripts\python.exe'
if (!(Test-Path -LiteralPath $python)) {
    uv venv --managed-python --python 3.12 --seed $venv
    if ($LASTEXITCODE) { throw 'Failed to create a Python environment.' }
}
$hook = Join-Path $venv 'Lib\site-packages\velari_local.pth'
Set-Content -LiteralPath $hook -Value @('../../..','import velari.paths; velari.paths.configure()') -Encoding ascii
$lock = Join-Path $root 'backend\requirements.lock'
uv pip install --python $python 'torch==2.10.0+cu128' 'torchvision==0.25.0+cu128' 'xformers==0.0.34' --index 'https://download.pytorch.org/whl/cu128' --only-binary :all: -c $lock
if ($LASTEXITCODE) { throw 'CUDA wheel installation failed.' }
uv pip install --python $python -r (Join-Path $root 'backend\requirements.txt') -c $lock
if ($LASTEXITCODE) { throw 'Python dependency installation failed.' }
uv pip check --python $python
if ($LASTEXITCODE) { throw 'Dependency check failed.' }
& $python (Join-Path $root 'backend\download.py') --model $Model
if ($LASTEXITCODE) { throw 'Model download failed.' }
