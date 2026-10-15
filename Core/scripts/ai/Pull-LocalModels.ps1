#requires -Version 7.4
param([string[]]$Models = @('qwen3:8b', 'qwen3:14b'), [string]$BaseUrl = 'http://127.0.0.1:11434')
$ErrorActionPreference = 'Stop'
$reportRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../.local/ai'))
New-Item -ItemType Directory -Path $reportRoot -Force | Out-Null
foreach ($model in $Models) {
    $client = [Net.Http.HttpClient]::new()
    $client.Timeout = [TimeSpan]::FromHours(4)
    $timeout = [Threading.CancellationTokenSource]::new([TimeSpan]::FromHours(4))
    $request = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$BaseUrl/api/pull")
    $request.Content = [Net.Http.StringContent]::new((@{model=$model;stream=$true} | ConvertTo-Json), [Text.Encoding]::UTF8, 'application/json')
    $reportTimer = [Diagnostics.Stopwatch]::StartNew()
    $finished = $false
    try {
        $response = $client.SendAsync($request, [Net.Http.HttpCompletionOption]::ResponseHeadersRead, $timeout.Token).GetAwaiter().GetResult()
        $response.EnsureSuccessStatusCode() | Out-Null
        $reader = [IO.StreamReader]::new($response.Content.ReadAsStreamAsync().GetAwaiter().GetResult())
        while ($null -ne ($line = $reader.ReadLineAsync($timeout.Token).GetAwaiter().GetResult())) {
            if ([string]::IsNullOrWhiteSpace($line)) { continue }
            $progress = $line | ConvertFrom-Json
            if ($progress.error) { throw "Model pull failed: $($progress.error)" }
            $progress | Add-Member -NotePropertyName model -NotePropertyValue $model
            if ($progress.total -gt 0) {
                $progress | Add-Member -NotePropertyName percent -NotePropertyValue ([math]::Round($progress.completed * 100.0 / $progress.total, 2))
            }
            $progress | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $reportRoot 'model-download.json') -Encoding utf8
            if ($reportTimer.Elapsed.TotalSeconds -ge 30 -or $progress.status -eq 'success') {
                Write-Output "$model : $($progress.status) $($progress.percent)%"
                $reportTimer.Restart()
            }
            if ($progress.status -eq 'success') { $finished = $true; break }
        }
        if (!$finished) { throw 'Model download stream ended without success; run again to resume.' }
    } finally {
        if ($reader) { $reader.Dispose(); $reader = $null }
        if ($response) { $response.Dispose(); $response = $null }
        $request.Dispose()
        $timeout.Dispose()
        $client.Dispose()
    }
}
