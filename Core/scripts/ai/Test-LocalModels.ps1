#requires -Version 7.4
param([string[]]$Models = @('qwen3:8b', 'qwen3:14b'), [string]$BaseUrl = 'http://127.0.0.1:11434', [switch]$AppendReport, [string[]]$CaseCodes = @())
$ErrorActionPreference = 'Stop'
$reportRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../.local/ai'))
New-Item -ItemType Directory -Path $reportRoot -Force | Out-Null
$cases = @(
    @{code='chinese'; prompt='请用中文一句话解释采购订单和收货单的区别。'; json=$false},
    @{code='json'; prompt='从文本提取订单号和数量：订单PO-2026-001，数量12。只输出JSON对象，字段orderNo和quantity。'; json=$true},
    @{code='schema'; prompt='从文本提取订单号和数量：订单PO-2026-001，数量12。只输出JSON对象，字段orderNo和quantity。'; json=$true},
    @{code='tool'; prompt='请调用采购订单查询工具，查询订单PO-2026-001，不要猜测订单内容。'; json=$false},
    @{code='context'; prompt=(('背景资料：采购流程必须以正式单据为准。' * 100) + '目标订单编号是PO-2026-099。' + ('背景资料：不要编造供应商和库存信息。' * 100) + '请只回复资料中目标订单编号。'); json=$false}
)
if ($CaseCodes.Count -gt 0) { $cases = @($cases | Where-Object { $_.code -in $CaseCodes }) }
$results = @()
$reportPath = Join-Path $reportRoot 'model-evaluation.json'
if ($AppendReport -and (Test-Path $reportPath)) { $results = @((Get-Content -LiteralPath $reportPath -Raw | ConvertFrom-Json).results) }
$hardware = [ordered]@{cpu=(Get-ItemProperty 'HKLM:/HARDWARE/DESCRIPTION/System/CentralProcessor/0' -Name ProcessorNameString -ErrorAction SilentlyContinue).ProcessorNameString;availableMemoryToProcessBytes=[GC]::GetGCMemoryInfo().TotalAvailableMemoryBytes;gpu=if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {(& nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader,nounits)} else {$null}}
foreach ($model in $Models) {
    Invoke-RestMethod "$BaseUrl/api/generate" -Method Post -ContentType 'application/json' -Body (@{model=$model;keep_alive=0;stream=$false} | ConvertTo-Json) | Out-Null
    foreach ($case in $cases) {
        $body = @{model=$model; messages=@(@{role='user';content=$case.prompt});stream=$true;think=$false;keep_alive='2m'; options=@{num_ctx=4096;num_predict=160;temperature=0;seed=42}}
        if ($case.json) { $body.format = 'json' }
        if ($case.code -eq 'schema') {
            $body.format = @{type='object';properties=@{orderNo=@{type='string'};quantity=@{type='integer'}};required=@('orderNo','quantity');additionalProperties=$false}
        }
        if ($case.code -eq 'tool') {
            $body.tools = @(@{type='function'; function=@{name='purchase_order_get';description='按订单号查询采购订单';parameters=@{type='object';properties=@{orderNo=@{type='string'}};required=@('orderNo')}}})
        }
        $timer = [Diagnostics.Stopwatch]::StartNew()
        try {
            $client = [Net.Http.HttpClient]::new()
            $client.Timeout = [TimeSpan]::FromSeconds(600)
            $request = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$BaseUrl/api/chat")
            $requestTimeout = [Threading.CancellationTokenSource]::new([TimeSpan]::FromSeconds(600))
            $request.Content = [Net.Http.StringContent]::new(($body | ConvertTo-Json -Depth 12), [Text.Encoding]::UTF8, 'application/json')
            try {
                $httpResponse = $client.SendAsync($request, [Net.Http.HttpCompletionOption]::ResponseHeadersRead, $requestTimeout.Token).GetAwaiter().GetResult()
                $httpResponse.EnsureSuccessStatusCode() | Out-Null
                $reader = [IO.StreamReader]::new($httpResponse.Content.ReadAsStreamAsync().GetAwaiter().GetResult())
                $answer = [Text.StringBuilder]::new()
                $toolCalls = @()
                $firstTokenMs = $null
                $response = $null
                while ($null -ne ($line = $reader.ReadLineAsync($requestTimeout.Token).GetAwaiter().GetResult())) {
                    if ([string]::IsNullOrWhiteSpace($line)) { continue }
                    $chunk = $line | ConvertFrom-Json
                    if ($chunk.error) { throw 'Ollama returned an error.' }
                    if ($chunk.message.content -or $chunk.message.tool_calls) {
                        if ($null -eq $firstTokenMs) { $firstTokenMs = $timer.ElapsedMilliseconds }
                        [void]$answer.Append($chunk.message.content)
                        if ($chunk.message.tool_calls) { $toolCalls += $chunk.message.tool_calls }
                    }
                    if ($chunk.done) { $response = $chunk; break }
                }
                if (!$response) { throw 'Model stream ended without completion.' }
                $response.message.content = $answer.ToString()
                $response.message | Add-Member -NotePropertyName tool_calls -NotePropertyValue $toolCalls -Force
            } finally {
                if ($reader) { $reader.Dispose(); $reader = $null }
                if ($httpResponse) { $httpResponse.Dispose(); $httpResponse = $null }
                $request.Dispose()
                $requestTimeout.Dispose()
                $client.Dispose()
            }
            $passed = $false
            switch ($case.code) {
                chinese { $passed = $response.message.content -match '[\u4e00-\u9fff]' -and $response.message.content -match '采购|订单' -and $response.message.content -match '收货' }
                json { try { $parsed = $response.message.content | ConvertFrom-Json; $passed = $parsed.orderNo -eq 'PO-2026-001' -and $parsed.quantity -eq 12 } catch { } }
                schema { try { $parsed = $response.message.content | ConvertFrom-Json; $passed = $parsed.orderNo -eq 'PO-2026-001' -and $parsed.quantity -eq 12 -and @($parsed.PSObject.Properties).Count -eq 2 } catch { } }
                tool { $call = $response.message.tool_calls | Select-Object -First 1; $passed = $call.function.name -eq 'purchase_order_get' -and $call.function.arguments.orderNo -eq 'PO-2026-001' }
                context { $passed = $response.message.content.Trim() -eq 'PO-2026-099' }
            }
            $loaded = Invoke-RestMethod "$BaseUrl/api/ps"
            $results += [ordered]@{model=$model;case=$case.code;passed=$passed;durationMs=$timer.ElapsedMilliseconds;firstTokenMs=$firstTokenMs;loadMs=[math]::Round($response.load_duration/1e6,2);inputTokens=$response.prompt_eval_count;outputTokens=$response.eval_count;tokensPerSecond=if ($response.eval_duration -gt 0) {[math]::Round($response.eval_count/($response.eval_duration/1e9),2)} else {$null};content=$response.message.content;toolCalls=$response.message.tool_calls;loadedModels=$loaded.models}
        } catch {
            $results += [ordered]@{model=$model;case=$case.code;passed=$false;durationMs=$timer.ElapsedMilliseconds;error=$_.Exception.Message}
        }
        $reportPath = Join-Path $reportRoot 'model-evaluation.json'
        [ordered]@{timestampUtc=[DateTime]::UtcNow.ToString('o');contextLength=4096;maxOutputTokens=160;hardware=$hardware;results=$results} | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath $reportPath -Encoding utf8
        [pscustomobject]($results[-1]) | Select-Object model,case,passed,durationMs,tokensPerSecond | Format-Table
    }
    Invoke-RestMethod "$BaseUrl/api/generate" -Method Post -ContentType 'application/json' -Body (@{model=$model;keep_alive=0;stream=$false} | ConvertTo-Json) | Out-Null
}
Write-Output "Report: $reportPath"
