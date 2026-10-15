#requires -Version 7.4
param([string]$Version = 'v0.40.0', [string[]]$Models = @('qwen3:8b', 'qwen3:14b'), [switch]$ParallelDownload)
$ErrorActionPreference = 'Stop'
$runtimeRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../.local/ai'))
$binaryRoot = Join-Path $runtimeRoot "ollama-$Version"
New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
$archivePath = Join-Path $runtimeRoot "ollama-$Version.zip"
$releaseUrl = "https://github.com/ollama/ollama/releases/download/$Version"
if (!(Test-Path (Join-Path $binaryRoot 'ollama.exe'))) {
    $checksums = Invoke-RestMethod "$releaseUrl/sha256sum.txt"
    if ($checksums -is [byte[]]) { $checksums = [Text.Encoding]::UTF8.GetString($checksums) }
    $checksumLine = ($checksums -split "`n" | Where-Object { $_ -match '\s+\*?(\./)?ollama-windows-amd64.zip\s*$' })
    if (!$checksumLine) { throw 'Official archive checksum is missing.' }
    $expectedHash = ($checksumLine.Trim() -split '\s+')[0]
    $hasVerifiedArchive = (Test-Path $archivePath) -and (Get-FileHash $archivePath -Algorithm SHA256).Hash -eq $expectedHash
    if (!$hasVerifiedArchive) {
        if ($ParallelDownload) {
            if ($Version -ne 'v0.40.0') { throw 'Parallel downloader supports only the pinned v0.40.0 archive.' }
            & python (Join-Path $PSScriptRoot 'download_runtime.py')
        } else {
            & curl.exe --ssl-revoke-best-effort --fail --location --retry 3 --continue-at - --output $archivePath "$releaseUrl/ollama-windows-amd64.zip"
        }
        if ($LASTEXITCODE -ne 0) { throw 'Ollama runtime download failed; partial data is preserved for resume.' }
    }
    if ((Get-FileHash $archivePath -Algorithm SHA256).Hash -ne $expectedHash) { throw 'Ollama archive checksum mismatch.' }
    Expand-Archive -LiteralPath $archivePath -DestinationPath $binaryRoot -Force
}
& (Join-Path $PSScriptRoot 'Start-LocalRuntime.ps1') -Version $Version
& (Join-Path $PSScriptRoot 'Pull-LocalModels.ps1') -Models $Models
