using System.Diagnostics;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

[ExposeServices(typeof(IAiChatService), typeof(IAiGroundedChatService), typeof(IAiPersonaChatService))]
public sealed class AiChatService : IAiChatService, IAiGroundedChatService, IAiPersonaChatService, ITransientDependency
{
    private readonly IHttpClientFactory clientFactory;
    private readonly AiOptions options;
    private readonly AiRequestGate gate;
    private readonly ILogger<AiChatService> logger;
    private readonly AiRuntimeCatalog catalog;
    private readonly IAiExecutionContextAccessor executionContext;
    private readonly IAiTelemetryRecorder telemetry;

    // 保留给现有隔离测试和数据库未启动的开发适配器；正式Host由DI选择完整构造器。
    public AiChatService(IHttpClientFactory clientFactory, IOptions<AiOptions> configuredOptions, AiRequestGate gate, ILogger<AiChatService> logger)
        : this(clientFactory, configuredOptions, gate, logger,
            CreateFallbackCatalog(configuredOptions),
            new AiExecutionContextAccessor(),
            NullTelemetryRecorder.Instance)
    {
    }

    [ActivatorUtilitiesConstructor]
    public AiChatService(
        IHttpClientFactory clientFactory,
        IOptions<AiOptions> configuredOptions,
        AiRequestGate gate,
        ILogger<AiChatService> logger,
        AiRuntimeCatalog catalog,
        IAiExecutionContextAccessor executionContext,
        IAiTelemetryRecorder telemetry)
    {
        this.clientFactory = clientFactory;
        options = configuredOptions.Value;
        this.gate = gate;
        this.logger = logger;
        this.catalog = catalog;
        this.executionContext = executionContext;
        this.telemetry = telemetry;
    }

    public async Task<IReadOnlyList<AiModelDto>> GetModelsAsync(CancellationToken cancellationToken = default) =>
        (await catalog.GetModelsAsync(cancellationToken)).Select(x => x.ToDto()).ToList();

    public IReadOnlyList<AiModelDto> GetModels() => GetModelsAsync().GetAwaiter().GetResult();

    public Task<AiChatResultDto> ChatAsync(AiChatInput input, CancellationToken cancellationToken = default) =>
        CollectAsync(input, null, requireLocal: false, cancellationToken);

    public Task<AiChatResultDto> GenerateAsync(string modelCode, string persona, IReadOnlyList<AiChatMessageDto> messages, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(persona) || persona.Length > 1000) throw new UserFriendlyException("AI人设须为1至1000字符。");
        var instruction = "你是聊天中的AI角色，请坦诚说明AI身份。只能回复文本，没有查询其他会话、访问业务系统、联网或执行真实业务操作的能力。不要声称已经替用户办理业务。\n角色设定：" + persona;
        if (messages.Sum(x => (long)x.Content.Length) + instruction.Length > options.MaxInputCharacters)
            throw new UserFriendlyException("聊天上下文超出模型输入限制。");
        return CollectAsync(new()
        {
            ModelCode = modelCode,
            Messages = messages.ToList(),
            DataLevel = "CONFIDENTIAL",
            MaxOutputTokens = 768
        }, instruction, requireLocal: true, cancellationToken);
    }

    public async Task<IReadOnlyList<AiModelStateDto>> GetModelStatesAsync(CancellationToken cancellationToken = default)
    {
        var models = await catalog.GetModelsAsync(cancellationToken);
        var providerStates = new Dictionary<string, (HashSet<string>? Models, string? Failure)>(StringComparer.Ordinal);

        foreach (var provider in models.Where(x => x.ProviderType == "ollama").GroupBy(x => x.Provider))
        {
            var first = provider.First();
            var names = new HashSet<string>(StringComparer.Ordinal);
            string? failure = null;
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(3));
            try
            {
                await AiProviderEndpointPolicy.ValidateRuntimeAsync(first.BaseUri, first.ProviderType, timeout.Token);
                using var request = new HttpRequestMessage(HttpMethod.Get, new Uri(first.BaseUri, "api/tags"));
                AddAuthorization(request, first.Secret);
                using var response = await clientFactory.CreateClient("aster-ai").SendAsync(request, timeout.Token);
                response.EnsureSuccessStatusCode();
                using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(timeout.Token));
                foreach (var model in document.RootElement.GetProperty("models").EnumerateArray())
                    if (model.TryGetProperty("name", out var name) && name.GetString() is { Length: > 0 } value) names.Add(value);
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested) { failure = "模型服务连接超时。"; }
            catch (Exception exception) when (exception is HttpRequestException or JsonException or KeyNotFoundException or InvalidOperationException or UserFriendlyException)
            { failure = "模型服务不可用或返回无效目录。"; }
            providerStates[first.Provider] = (names, failure);
        }

        return models.Select(model =>
        {
            if (!model.Enabled) return new AiModelStateDto(model.Code, model.Provider, model.RemoteModel, false, model.IsExternal, false, "模型、路由或Provider已停用。");
            if (model.ProviderType != "ollama")
                return new AiModelStateDto(model.Code, model.Provider, model.RemoteModel, true, model.IsExternal, null,
                    string.IsNullOrWhiteSpace(model.Secret) && model.IsExternal ? "外部Provider尚未配置密钥。" : "已配置，连接状态请使用管理端测试。");
            var state = providerStates[model.Provider];
            return new AiModelStateDto(model.Code, model.Provider, model.RemoteModel, true, false,
                state.Failure == null && state.Models!.Contains(model.RemoteModel),
                state.Failure ?? (state.Models!.Contains(model.RemoteModel) ? null : "Provider中未发现该模型。"));
        }).ToList();
    }

    public Task<AiChatResultDto> GenerateAsync(AiGroundedChatRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.SystemInstruction) || string.IsNullOrWhiteSpace(request.Question)
            || string.IsNullOrWhiteSpace(request.SourceJson)
            || (long)request.SystemInstruction.Length + request.Question.Length + request.SourceJson.Length > options.MaxInputCharacters)
            throw new UserFriendlyException("业务上下文超出限制，请缩小单据范围。", "1000001");
        var input = new AiChatInput
        {
            ModelCode = request.ModelCode,
            DataLevel = "CONFIDENTIAL",
            JsonOutput = true,
            MaxOutputTokens = 768,
            Messages = [new() { Content = JsonSerializer.Serialize(new { question = request.Question, source = JsonSerializer.Deserialize<JsonElement>(request.SourceJson) }) }]
        };
        return CollectAsync(input, request.SystemInstruction, requireLocal: true, cancellationToken);
    }

    private async Task<AiChatResultDto> CollectAsync(AiChatInput input, string? systemInstruction, bool requireLocal, CancellationToken cancellationToken)
    {
        var timer = Stopwatch.StartNew();
        var content = new StringBuilder();
        AiChatChunkDto? completed = null;
        await foreach (var chunk in StreamCoreAsync(input, systemInstruction, requireLocal, cancellationToken))
        {
            content.Append(chunk.Content);
            if (chunk.Done) completed = chunk;
        }
        return new(input.ModelCode, content.ToString(), completed?.InputTokens, completed?.OutputTokens,
            completed?.FinishReason ?? "stop", timer.ElapsedMilliseconds);
    }

    public IAsyncEnumerable<AiChatChunkDto> StreamAsync(AiChatInput input, CancellationToken cancellationToken = default) =>
        StreamCoreAsync(input, null, requireLocal: false, cancellationToken);

    public IAsyncEnumerable<AiChatChunkDto> StreamTrustedAsync(
        AiChatInput input, string systemInstruction, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(systemInstruction) ||
            systemInstruction.Length + input.Messages.Sum(x => x.Content.Length) > options.MaxInputCharacters)
            throw new UserFriendlyException("Assistant 的 Prompt 与上下文超出模型输入限制。");
        return StreamCoreAsync(input, systemInstruction, requireLocal: false, cancellationToken);
    }

    private async IAsyncEnumerable<AiChatChunkDto> StreamCoreAsync(
        AiChatInput input,
        string? systemInstruction,
        bool requireLocal,
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        ValidateInput(input);
        var model = await catalog.ResolveAsync(input.ModelCode, cancellationToken);
        ValidateDataBoundary(input, model, requireLocal);

        var semaphore = model.IsExternal ? gate.External : gate.Local;
        if (!await semaphore.WaitAsync(0, cancellationToken))
            throw new UserFriendlyException("模型繁忙，请稍后重试。", "1000001");

        var timer = Stopwatch.StartNew();
        var succeeded = false;
        long? inputTokens = null;
        long? outputTokens = null;
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(options.RequestTimeoutSeconds));
        try
        {
            using var request = CreateRequest(input, model, systemInstruction);
            using var response = await SendAsync(request, timeout.Token, cancellationToken);
            using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var reader = new StreamReader(stream);
            var finishReason = "stop";
            var receivedTerminal = false;
            AiSingleToolCallParser? toolParser = null;
            var isToolCall = false;
            if (input.Tools is { Count: > 0 })
            {
                toolParser = new AiSingleToolCallParser(input.Tools.Select(x => x.Code).ToList());
            }

            while (await ReadLineAsync(reader, timeout.Token, cancellationToken) is { } line)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                if (model.ProviderType != "ollama")
                {
                    if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;
                    line = line[5..].TrimStart();
                    if (line == "[DONE]") { receivedTerminal = true; break; }

                    if (toolParser != null && (isToolCall || line.Contains("\"tool_calls\"")))
                    {
                        isToolCall = true;
                        toolParser.AddOpenAiChunk(line);
                        try
                        {
                            using var doc = JsonDocument.Parse(line);
                            if (doc.RootElement.TryGetProperty("usage", out var usage) && usage.ValueKind == JsonValueKind.Object)
                            {
                                inputTokens = GetNumber(usage, "prompt_tokens");
                                outputTokens = GetNumber(usage, "completion_tokens");
                            }
                        }
                        catch { }
                        continue;
                    }
                }
                else
                {
                    if (toolParser != null && (isToolCall || line.Contains("\"tool_calls\"")))
                    {
                        isToolCall = true;
                        toolParser.AddOllamaChunk(line);
                        try
                        {
                            using var doc = JsonDocument.Parse(line);
                            if (doc.RootElement.TryGetProperty("done", out var done) && done.GetBoolean())
                            {
                                inputTokens = GetNumber(doc.RootElement, "prompt_eval_count");
                                outputTokens = GetNumber(doc.RootElement, "eval_count");
                                receivedTerminal = true;
                                break;
                            }
                        }
                        catch { }
                        continue;
                    }
                }

                var chunk = ParseChunk(line, model.ProviderType != "ollama");
                if (chunk.InputTokens.HasValue) inputTokens = chunk.InputTokens;
                if (chunk.OutputTokens.HasValue) outputTokens = chunk.OutputTokens;
                if (chunk.FinishReason != null) finishReason = chunk.FinishReason;
                if (chunk.Content.Length > 0) yield return chunk with { Done = false };
                if (model.ProviderType == "ollama" && chunk.Done) { receivedTerminal = true; break; }
            }
            if (!receivedTerminal) throw new UserFriendlyException("模型输出中断，请重新尝试。", "1000001");
            succeeded = true;
            if (isToolCall && toolParser != null)
            {
                var toolCall = toolParser.Complete();
                yield return new("", true, inputTokens, outputTokens, "tool_calls", toolCall);
            }
            else
            {
                yield return new("", true, inputTokens, outputTokens, finishReason, null);
            }
        }
        finally
        {
            semaphore.Release();
            var context = executionContext.Current;
            if (context != null)
                await telemetry.RecordAsync(context, input.ModelCode, model.Provider, input.DataLevel, model.IsExternal,
                    inputTokens, outputTokens, timer.ElapsedMilliseconds, succeeded,
                    succeeded ? null : cancellationToken.IsCancellationRequested ? "canceled" : timeout.IsCancellationRequested ? "timeout" : "model_failed");
            logger.LogInformation("AI request Model={ModelCode} Provider={Provider} External={External} Success={Success} InputTokens={InputTokens} OutputTokens={OutputTokens} DurationMs={DurationMs}",
                model.Code, model.Provider, model.IsExternal, succeeded, inputTokens, outputTokens, timer.ElapsedMilliseconds);
        }
    }

    private void ValidateInput(AiChatInput input)
    {
        if (input.Messages is not { Count: >= 1 and <= 32 }
            || input.Messages.Any(message => message == null || message.Role is not ("user" or "assistant")
                || string.IsNullOrWhiteSpace(message.Content) || message.Content.Length > 12000)
            || input.Messages[^1].Role != "user"
            || input.Messages.Sum(message => (long)message.Content.Length) > options.MaxInputCharacters
            || input.MaxOutputTokens is < 1 or > 2048)
            throw new UserFriendlyException("消息格式或长度超出限制，末条消息必须来自用户。", "1000001");
        if (!AiGovernanceConstants.IsDataLevel(input.DataLevel) || input.DataLevel == "RESTRICTED")
            throw new UserFriendlyException("该数据等级不允许进入通用对话。", "1000001");
    }

    private static void ValidateDataBoundary(AiChatInput input, AiRuntimeModel model, bool requireLocal)
    {
        if (requireLocal && model.IsExternal)
            throw new UserFriendlyException("该场景仅支持受控本地模型。", "1000001");
        if (DataLevelRank(input.DataLevel) > DataLevelRank(model.MaxDataLevel))
            throw new UserFriendlyException("所选模型路由不允许处理该数据等级。", "1000001");
        if (model.IsExternal && !input.AllowExternalProcessing)
            throw new UserFriendlyException("使用外部模型前请明确同意将本次全部消息发送到外部Provider。", "1000001");
    }

    private HttpRequestMessage CreateRequest(AiChatInput input, AiRuntimeModel model, string? systemInstruction)
    {
        var messages = new List<object>
        {
            new { role = "system", content = (systemInstruction ?? "你是 PEMS 通用对话助手。你尚未接入业务工具和知识库，不要声称已读取或修改业务数据。")
                + (input.JsonOutput ? "请只输出有效 JSON 对象。" : "") }
        };
        messages.AddRange(input.Messages.Select(message => new { role = message.Role, content = message.Content }));

        if (input.ToolExchange != null)
        {
            if (model.ProviderType == "ollama")
            {
                object argsObj;
                try { argsObj = JsonSerializer.Deserialize<JsonElement>(input.ToolExchange.ArgumentsJson); }
                catch { argsObj = new { }; }

                messages.Add(new
                {
                    role = "assistant",
                    content = "",
                    tool_calls = new[]
                    {
                        new
                        {
                            function = new
                            {
                                name = input.ToolExchange.ToolCode,
                                arguments = argsObj
                            }
                        }
                    }
                });
                messages.Add(new
                {
                    role = "tool",
                    content = input.ToolExchange.ResultJson
                });
            }
            else
            {
                var callId = string.IsNullOrWhiteSpace(input.ToolExchange.CallId) ? "call_0" : input.ToolExchange.CallId;
                messages.Add(new
                {
                    role = "assistant",
                    content = (string?)null,
                    tool_calls = new[]
                    {
                        new
                        {
                            id = callId,
                            type = "function",
                            function = new
                            {
                                name = input.ToolExchange.ToolCode,
                                arguments = input.ToolExchange.ArgumentsJson
                            }
                        }
                    }
                });
                messages.Add(new
                {
                    role = "tool",
                    tool_call_id = callId,
                    content = input.ToolExchange.ResultJson
                });
            }
        }

        var payload = new Dictionary<string, object?>
        {
            ["model"] = model.RemoteModel,
            ["messages"] = messages,
            ["stream"] = true
        };

        if (input.Tools is { Count: > 0 })
        {
            var toolDefs = input.Tools.Select(t =>
            {
                object schemaObj;
                try { schemaObj = JsonSerializer.Deserialize<JsonElement>(t.JsonSchema); }
                catch { schemaObj = new { type = "object" }; }
                return new
                {
                    type = "function",
                    function = new
                    {
                        name = t.Code,
                        description = t.Description,
                        parameters = schemaObj
                    }
                };
            }).ToList();
            payload["tools"] = toolDefs;
            if (model.ProviderType != "ollama")
            {
                payload["tool_choice"] = "auto";
            }
        }

        Uri endpoint;
        if (model.ProviderType == "ollama")
        {
            endpoint = new Uri(model.BaseUri, GetConfigString(model.Config, "chatPath") ?? "api/chat");
            payload["think"] = false;
            var modelOptions = new Dictionary<string, object?>
            {
                ["num_ctx"] = model.ContextLength,
                ["num_predict"] = input.MaxOutputTokens
            };
            if (model.Temperature.HasValue) modelOptions["temperature"] = model.Temperature.Value;
            if (model.TopP.HasValue) modelOptions["top_p"] = model.TopP.Value;
            payload["options"] = modelOptions;
            if (input.JsonOutput) payload["format"] = "json";
        }
        else
        {
            endpoint = new Uri(model.BaseUri, GetConfigString(model.Config, "chatPath") ?? "v1/chat/completions");
            payload["max_tokens"] = input.MaxOutputTokens;
            payload["stream_options"] = new { include_usage = true };
            if (model.Temperature.HasValue) payload["temperature"] = model.Temperature.Value;
            if (model.TopP.HasValue) payload["top_p"] = model.TopP.Value;
            if (input.JsonOutput) payload["response_format"] = new { type = "json_object" };
            if (GetConfigBool(model.Config, "disableThinking")) payload["thinking"] = new { type = "disabled" };
        }

        var request = new HttpRequestMessage(HttpMethod.Post, endpoint) { Content = JsonContent.Create(payload) };
        AddAuthorization(request, model.Secret);
        return request;
    }

    private async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token, CancellationToken callerToken)
    {
        try
        {
            var response = await clientFactory.CreateClient("aster-ai").SendAsync(request, HttpCompletionOption.ResponseHeadersRead, token);
            if (response.IsSuccessStatusCode) return response;
            var status = (int)response.StatusCode;
            response.Dispose();
            throw new UserFriendlyException($"模型服务暂不可用（HTTP {status}），请检查运行状态或配置。", "1000001");
        }
        catch (HttpRequestException) { throw new UserFriendlyException("无法连接模型服务，请检查运行状态。", "1000001"); }
        catch (OperationCanceledException) when (!callerToken.IsCancellationRequested)
        { throw new UserFriendlyException("模型请求超时，请稍后重试。", "1000001"); }
    }

    private static async Task<string?> ReadLineAsync(StreamReader reader, CancellationToken token, CancellationToken callerToken)
    {
        try { return await reader.ReadLineAsync(token); }
        catch (OperationCanceledException) when (!callerToken.IsCancellationRequested)
        { throw new UserFriendlyException("模型请求超时，请稍后重试。", "1000001"); }
        catch (IOException) { throw new UserFriendlyException("模型输出连接中断，请重新尝试。", "1000001"); }
    }

    private static AiChatChunkDto ParseChunk(string line, bool openAiCompatible)
    {
        try
        {
            using var document = JsonDocument.Parse(line);
            var root = document.RootElement;
            if (root.TryGetProperty("error", out _)) throw new JsonException();
            if (!openAiCompatible)
            {
                var content = root.TryGetProperty("message", out var message) ? GetString(message, "content") : "";
                return new(content, root.TryGetProperty("done", out var done) && done.GetBoolean(),
                    GetNumber(root, "prompt_eval_count"), GetNumber(root, "eval_count"), NullString(root, "done_reason"));
            }
            var deltaContent = "";
            string? finishReason = null;
            if (root.TryGetProperty("choices", out var choices) && choices.GetArrayLength() > 0)
            {
                var choice = choices[0];
                if (choice.TryGetProperty("delta", out var delta)) deltaContent = GetString(delta, "content");
                finishReason = NullString(choice, "finish_reason");
            }
            var hasUsage = root.TryGetProperty("usage", out var usage) && usage.ValueKind == JsonValueKind.Object;
            return new(deltaContent, false, hasUsage ? GetNumber(usage, "prompt_tokens") : null,
                hasUsage ? GetNumber(usage, "completion_tokens") : null, finishReason);
        }
        catch (Exception exception) when (exception is JsonException or InvalidOperationException or FormatException)
        { throw new UserFriendlyException("模型返回了无效响应，请检查运行状态。", "1000001"); }
    }

    private static void AddAuthorization(HttpRequestMessage request, string? secret)
    {
        if (!string.IsNullOrWhiteSpace(secret)) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", secret);
    }

    private static string? GetConfigString(string json, string name)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
        }
        catch (JsonException) { return null; }
    }

    private static bool GetConfigBool(string json, string name)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.TryGetProperty(name, out var value) && value.ValueKind is JsonValueKind.True or JsonValueKind.False && value.GetBoolean();
        }
        catch (JsonException) { return false; }
    }

    private static int DataLevelRank(string value) => value switch
    {
        "PUBLIC" => 0,
        "INTERNAL" => 1,
        "CONFIDENTIAL" => 2,
        "RESTRICTED" => 3,
        _ => 99
    };

    private static string GetString(JsonElement element, string name) => NullString(element, name) ?? "";
    private static string? NullString(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind != JsonValueKind.Null ? value.GetString() : null;
    private static long? GetNumber(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Number ? value.GetInt64() : null;

    private static AiRuntimeCatalog CreateFallbackCatalog(IOptions<AiOptions> options)
    {
        var services = new ServiceCollection().BuildServiceProvider();
        return new AiRuntimeCatalog(services, options, new AiSecretProtector(), NullLogger<AiRuntimeCatalog>.Instance);
    }

    private sealed class NullTelemetryRecorder : IAiTelemetryRecorder
    {
        public static readonly NullTelemetryRecorder Instance = new();
        public Task RecordAsync(AiExecutionContext context, string requestedModelCode, string? providerCode, string dataLevel,
            bool externalProcessing, long? inputTokens, long? outputTokens, long durationMs, bool success, string? errorCode) => Task.CompletedTask;
    }
}
