using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.AI.Admin;

public sealed record AiProviderDto(Guid Id, string Code, string Name, string ProviderType, string? BaseUrl, string? SecretRef, bool HasSecret, bool Enabled, string Config, DateTime CreatedAt, DateTime? UpdatedAt);
public sealed record AiProviderTestResultDto(bool Success, int? StatusCode, long DurationMs, string Message);

public sealed record AiModelAdminDto(Guid Id, Guid ProviderId, string ProviderCode, string Code, string RemoteModel, string DisplayName, string Capabilities, int? ContextLength, string DataLevelMax, bool Enabled, string Config, DateTime CreatedAt, DateTime? UpdatedAt);
public sealed record AiModelRouteDto(Guid Id, string RouteCode, string PrimaryModelCode, string? FallbackModelCode, string MaxDataLevel, bool Enabled, DateTime CreatedAt, DateTime? UpdatedAt);
public sealed record AiPromptDto(Guid Id, string Code, string Name, string? Description, int VersionCount, int? PublishedVersion, DateTime CreatedAt, DateTime? UpdatedAt);
public sealed record AiPromptVersionDto(Guid Id, Guid PromptId, int VersionNo, string Status, string SystemPrompt, string? OutputPolicy, string? DataSafetyPolicy, string Variables, DateTime? PublishedAt, Guid? PublishedBy, Guid CreatedBy, DateTime CreatedAt);
public sealed record AiAssistantDto(Guid Id, string Code, string Name, string? Description, Guid? PromptVersionId, string ModelRouteCode, string AllowedToolCodes, string AllowedKnowledgeSpaces, string MaxDataLevel, int MaxToolRounds, string ConversationPolicy, bool Enabled, DateTime CreatedAt, DateTime? UpdatedAt);

public sealed class SaveAiProviderInput
{
    [Required, StringLength(64)] public string Code { get; set; } = "";
    [Required, StringLength(100)] public string Name { get; set; } = "";
    [Required, StringLength(32)] public string ProviderType { get; set; } = "ollama";
    [Required, StringLength(500)] public string BaseUrl { get; set; } = "";
    [StringLength(200)] public string? SecretRef { get; set; }
    [StringLength(4000)] public string? SecretValue { get; set; }
    public bool ClearSecret { get; set; }
    public bool Enabled { get; set; } = true;
    [Required] public string Config { get; set; } = "{}";
}

public sealed class SaveAiModelInput
{
    public Guid ProviderId { get; set; }
    [Required, StringLength(64)] public string Code { get; set; } = "";
    [Required, StringLength(200)] public string RemoteModel { get; set; } = "";
    [Required, StringLength(100)] public string DisplayName { get; set; } = "";
    [Required] public string Capabilities { get; set; } = "[]";
    [Range(512, 1048576)] public int? ContextLength { get; set; }
    [Required, StringLength(20)] public string DataLevelMax { get; set; } = "CONFIDENTIAL";
    public bool Enabled { get; set; } = true;
    [Required] public string Config { get; set; } = "{}";
}

public sealed class SaveAiModelRouteInput
{
    [Required, StringLength(64)] public string RouteCode { get; set; } = "";
    [Required, StringLength(64)] public string PrimaryModelCode { get; set; } = "";
    [StringLength(64)] public string? FallbackModelCode { get; set; }
    [Required, StringLength(20)] public string MaxDataLevel { get; set; } = "CONFIDENTIAL";
    public bool Enabled { get; set; } = true;
}

public sealed class SaveAiPromptInput
{
    [Required, StringLength(64)] public string Code { get; set; } = "";
    [Required, StringLength(100)] public string Name { get; set; } = "";
    [StringLength(500)] public string? Description { get; set; }
}

public sealed class CreateAiPromptVersionInput
{
    [Required, StringLength(16000, MinimumLength = 1)] public string SystemPrompt { get; set; } = "";
    [StringLength(4000)] public string? OutputPolicy { get; set; }
    [StringLength(4000)] public string? DataSafetyPolicy { get; set; }
    [Required] public string Variables { get; set; } = "[]";
}

public sealed class SaveAiAssistantInput
{
    [Required, StringLength(64)] public string Code { get; set; } = "";
    [Required, StringLength(100)] public string Name { get; set; } = "";
    [StringLength(500)] public string? Description { get; set; }
    public Guid? PromptVersionId { get; set; }
    [Required, StringLength(64)] public string ModelRouteCode { get; set; } = "";
    [Required] public string AllowedToolCodes { get; set; } = "[]";
    [Required] public string AllowedKnowledgeSpaces { get; set; } = "[]";
    [Required, StringLength(20)] public string MaxDataLevel { get; set; } = "CONFIDENTIAL";
    [Range(0, 5)] public int MaxToolRounds { get; set; }
    [Required] public string ConversationPolicy { get; set; } = "{}";
    public bool Enabled { get; set; } = true;
}

public sealed class AiUsageQuery : PageRequest
{
    public Guid? UserId { get; set; }
    public string? ModelCode { get; set; }
    public string? AssistantCode { get; set; }
    public bool? Success { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}
public sealed record AiUsageDto(Guid RequestId, Guid UserId, Guid? OrgId, string? AssistantCode, string? ProviderCode, string ModelCode, long? InputTokens, long? OutputTokens, int ToolCalls, long DurationMs, bool Success, string? ErrorCode, DateTime CreatedAt);

public sealed class AiAuditQuery : PageRequest
{
    public Guid? UserId { get; set; }
    public string? AssistantCode { get; set; }
    public string? ToolCode { get; set; }
    public bool? Success { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}
public sealed record AiAuditDto(Guid Id, Guid RequestId, Guid UserId, Guid? OrgId, string? AssistantCode, string ModelCode, string? PromptVersion, string EventType, string? ToolCode, string? TargetType, Guid? TargetId, string DataLevel, bool ExternalProcessing, bool Success, string? ErrorCode, string Details, DateTime CreatedAt);
