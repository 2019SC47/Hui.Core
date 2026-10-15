using System.Text;
using System.Text.Json;
using Volo.Abp;

namespace Hui.Core.AI;

public sealed class AiSingleToolCallParser(IReadOnlyCollection<string> allowedToolCodes)
{
    private const int MaxChunkLength = 16_384;
    private const int MaxArgumentsLength = 8_000;
    private readonly StringBuilder name = new();
    private readonly StringBuilder arguments = new();
    private string? callId;
    private string? finishReason;
    private bool hasCall;
    private bool hasContent;
    private bool hasTerminal;
    private string? provider;

    public void AddOpenAiChunk(string json)
    {
        if (provider == "ollama") throw InvalidResponse();
        provider = "openai_compatible";
        using var document = Parse(json);
        var root = document.RootElement;
        if (!root.TryGetProperty("choices", out var choices) || choices.ValueKind != JsonValueKind.Array)
            throw InvalidResponse();
        if (choices.GetArrayLength() == 0 && root.TryGetProperty("usage", out var usage)
            && usage.ValueKind == JsonValueKind.Object) return;
        if (choices.GetArrayLength() != 1) throw InvalidResponse();
        var choice = choices[0];
        if (choice.TryGetProperty("finish_reason", out var reason) && reason.ValueKind == JsonValueKind.String)
        {
            if (hasTerminal) throw InvalidResponse();
            finishReason = reason.GetString();
            hasTerminal = true;
        }

        if (!choice.TryGetProperty("delta", out var delta) || delta.ValueKind != JsonValueKind.Object)
            throw InvalidResponse();
        if (delta.TryGetProperty("content", out var text) && text.ValueKind == JsonValueKind.String
            && !string.IsNullOrWhiteSpace(text.GetString())) hasContent = true;
        if (!delta.TryGetProperty("tool_calls", out var calls)) return;
        if (hasTerminal || calls.ValueKind != JsonValueKind.Array || calls.GetArrayLength() != 1)
            throw InvalidResponse();

        var call = calls[0];
        if (!call.TryGetProperty("index", out var index) || index.ValueKind != JsonValueKind.Number
            || !index.TryGetInt32(out var callIndex) || callIndex != 0)
            throw InvalidResponse();
        if (call.TryGetProperty("type", out var type) && (type.ValueKind != JsonValueKind.String
            || type.GetString() != "function"))
            throw InvalidResponse();
        if (call.TryGetProperty("id", out var id))
        {
            if (id.ValueKind != JsonValueKind.String || string.IsNullOrEmpty(id.GetString())
                || id.GetString()!.Length > 128)
                throw InvalidResponse();
            if (callId != null && callId != id.GetString()) throw InvalidResponse();
            callId = id.GetString();
        }
        if (!call.TryGetProperty("function", out var function) || function.ValueKind != JsonValueKind.Object)
            throw InvalidResponse();
        if (function.TryGetProperty("name", out var toolName))
            Append(name, toolName, 128);
        if (function.TryGetProperty("arguments", out var args))
            Append(arguments, args, MaxArgumentsLength);
        hasCall = true;
    }

    public void AddOllamaChunk(string json)
    {
        if (provider == "openai_compatible") throw InvalidResponse();
        provider = "ollama";
        using var document = Parse(json);
        var root = document.RootElement;
        if (root.TryGetProperty("done", out var done) && done.ValueKind == JsonValueKind.True)
        {
            if (hasTerminal) throw InvalidResponse();
            hasTerminal = true;
            finishReason = "stop";
        }
        if (!root.TryGetProperty("message", out var message)) return;
        if (message.ValueKind != JsonValueKind.Object) throw InvalidResponse();
        if (message.TryGetProperty("content", out var text) && text.ValueKind == JsonValueKind.String
            && !string.IsNullOrWhiteSpace(text.GetString())) hasContent = true;
        if (!message.TryGetProperty("tool_calls", out var calls)) return;
        if (hasCall || calls.ValueKind != JsonValueKind.Array || calls.GetArrayLength() != 1)
            throw InvalidResponse();
        var call = calls[0];
        if (!call.TryGetProperty("function", out var function) || function.ValueKind != JsonValueKind.Object
            || !function.TryGetProperty("name", out var toolName)
            || !function.TryGetProperty("arguments", out var args))
            throw InvalidResponse();
        Append(name, toolName, 128);
        if (args.ValueKind == JsonValueKind.Object)
            arguments.Append(args.GetRawText());
        else
            Append(arguments, args, MaxArgumentsLength);
        hasCall = true;
    }

    public AiModelToolCall Complete()
    {
        if (!hasTerminal || !hasCall || hasContent || name.Length is < 1 or > 128
            || arguments.Length is < 1 or > MaxArgumentsLength
            || (provider == "openai_compatible" && (finishReason != "tool_calls" || string.IsNullOrWhiteSpace(callId)))
            || (provider == "ollama" && finishReason != "stop"))
            throw InvalidResponse();
        var toolCode = name.ToString();
        if (!allowedToolCodes.Contains(toolCode, StringComparer.Ordinal))
            throw new UserFriendlyException("模型请求了未授权的 AI Tool。");
        var json = arguments.ToString();
        try
        {
            using var document = JsonDocument.Parse(json);
            if (document.RootElement.ValueKind != JsonValueKind.Object)
                throw new UserFriendlyException("模型 Tool 参数必须是 JSON 对象。");
        }
        catch (JsonException)
        {
            throw new UserFriendlyException("模型返回的 Tool 参数不是有效 JSON。");
        }
        return new AiModelToolCall(callId, toolCode, json);
    }

    private static JsonDocument Parse(string json)
    {
        if (string.IsNullOrWhiteSpace(json) || json.Length > MaxChunkLength)
            throw InvalidResponse();
        try { return JsonDocument.Parse(json); }
        catch (JsonException) { throw InvalidResponse(); }
    }

    private static void Append(StringBuilder buffer, JsonElement value, int limit)
    {
        if (value.ValueKind != JsonValueKind.String) throw InvalidResponse();
        var fragment = value.GetString()!;
        if (fragment.Length + buffer.Length > limit) throw InvalidResponse();
        buffer.Append(fragment);
    }

    private static UserFriendlyException InvalidResponse() =>
        new("模型 Tool Calling 响应不完整或格式无效。");
}
