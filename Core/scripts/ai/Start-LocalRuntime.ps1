#requires -Version 7.4
param([string]$Version = 'v0.40.0')
$ErrorActionPreference = 'Stop'
$runtimeRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../.local/ai'))
$executable = Join-Path $runtimeRoot "ollama-$Version/ollama.exe"
if (!(Test-Path $executable)) { throw 'Run Install-LocalRuntime.ps1 first.' }
try {
    $existing = Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2
    Write-Output "Existing Ollama runtime: $($existing.version)"
    return
} catch [System.Net.Http.HttpRequestException], [System.OperationCanceledException] { }
$env:OLLAMA_HOST = '127.0.0.1:11434'
$env:OLLAMA_MODELS = Join-Path $runtimeRoot 'models'
$env:OLLAMA_NO_CLOUD = '1'
$env:OLLAMA_NUM_PARALLEL = '1'
$env:OLLAMA_MAX_LOADED_MODELS = '1'
$env:OLLAMA_CONTEXT_LENGTH = '4096'
New-Item -ItemType Directory -Path $env:OLLAMA_MODELS -Force | Out-Null
$runtimeProcess = Start-Process -FilePath $executable -ArgumentList 'serve' -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimeRoot 'serve.stdout.log') -RedirectStandardError (Join-Path $runtimeRoot 'serve.stderr.log')
$runtimeProcess.Id | Set-Content (Join-Path $runtimeRoot 'serve.pid')
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    Start-Sleep -Seconds 1
    if ($runtimeProcess.HasExited) { throw 'Ollama process exited; inspect Core/.local/ai/serve.stderr.log.' }
    try {
        $ready = Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2
        Write-Output "Ollama ready: $($ready.version) on 127.0.0.1:11434"
        return
    } catch [System.Net.Http.HttpRequestException], [System.OperationCanceledException] { }
}
throw 'Ollama did not become ready; inspect Core/.local/ai/serve.stderr.log.'
