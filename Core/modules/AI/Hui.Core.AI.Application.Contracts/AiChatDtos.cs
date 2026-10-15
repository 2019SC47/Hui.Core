using System.ComponentModel.DataAnnotations;

namespace Hui.Core.AI;

public sealed class AiChatInput
{
    [Required, StringLength(64)]
    public string ModelCode { get; set; } = "general.fast";

    [Required, MinLength(1), MaxLength(32)]
    public List<AiChatMessageDto> Messages { get; set; } = [];

    public bool AllowExternalProcessing { get; set; }
    [Required, RegularExpression("^(PUBLIC|INTERNAL|CONFIDENTIAL|RESTRICTED)$")]
    public string DataLevel { get; set; } = "CONFIDENTIAL";
    public bool JsonOutput { get; set; }

    [Range(1, 2048)]
    public int MaxOutputTokens { get; set; } = 512;

    public IReadOnlyList<AiToolDescriptor>? Tools { get; set; }
    public AiToolExchangeDto? ToolExchange { get; set; }
}

public sealed class AiChatMessageDto
{
    [Required, RegularExpression("^(user|assistant)$")]
    public string Role { get; set; } = "user";

    [Required, StringLength(12000, MinimumLength = 1)]
    public string Content { get; set; } = "";
}

public sealed record AiModelToolCall(string? CallId, string ToolCode, string ArgumentsJson);
public sealed record AiToolExchangeDto(string ToolCode, string? CallId, string ArgumentsJson, string ResultJson);
public sealed record AiModelDto(string Code, string Provider, string RemoteModel, bool Enabled, bool IsExternal);
public sealed record AiChatResultDto(string ModelCode, string Content, long? InputTokens, long? OutputTokens, string FinishReason, long DurationMs);
public sealed record AiChatChunkDto(string Content, bool Done = false, long? InputTokens = null, long? OutputTokens = null, string? FinishReason = null, AiModelToolCall? ToolCall = null);
