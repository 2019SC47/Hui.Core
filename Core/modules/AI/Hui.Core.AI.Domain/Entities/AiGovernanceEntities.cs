using SqlSugar;

namespace Hui.Core.AI.Entities;

public sealed class AiProviderRuntimeConfig
{
    public string? ChatPath { get; set; }
    public string? ModelsPath { get; set; }
    public bool DisableThinking { get; set; }
}

public sealed class AiModelRuntimeConfig
{
    public double? Temperature { get; set; }
    public double? TopP { get; set; }
}

public sealed class AiConversationPolicy
{
    public int? MaxHistoryMessages { get; set; }
    public bool? SummaryEnabled { get; set; }
    public bool? PersistToolPayloads { get; set; }
}

public sealed class AiAuditDetails
{
    public string Scenario { get; set; } = "";
}

[SugarTable("ai_provider")]
public sealed class AiProvider
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = "";
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = "";
    [SugarColumn(ColumnName = "provider_type")] public string ProviderType { get; set; } = "";
    [SugarColumn(ColumnName = "base_url", IsNullable = true)] public string? BaseUrl { get; set; }
    [SugarColumn(ColumnName = "secret_ref", IsNullable = true)] public string? SecretRef { get; set; }
    [SugarColumn(ColumnName = "secret_ciphertext", IsNullable = true)] public string? SecretCiphertext { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "config", ColumnDataType = "jsonb", IsJson = true)]
    public AiProviderRuntimeConfig Config { get; set; } = new();
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("ai_model")]
public sealed class AiModel
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "provider_id")] public Guid ProviderId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = "";
    [SugarColumn(ColumnName = "remote_model")] public string RemoteModel { get; set; } = "";
    [SugarColumn(ColumnName = "display_name")] public string DisplayName { get; set; } = "";
    [SugarColumn(ColumnName = "capabilities", ColumnDataType = "jsonb", IsJson = true)]
    public List<string> Capabilities { get; set; } = [];
    [SugarColumn(ColumnName = "context_length", IsNullable = true)] public int? ContextLength { get; set; }
    [SugarColumn(ColumnName = "data_level_max")] public string DataLevelMax { get; set; } = "CONFIDENTIAL";
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "config", ColumnDataType = "jsonb", IsJson = true)]
    public AiModelRuntimeConfig Config { get; set; } = new();
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("ai_model_route")]
public sealed class AiModelRoute
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "route_code")] public string RouteCode { get; set; } = "";
    [SugarColumn(ColumnName = "primary_model_code")] public string PrimaryModelCode { get; set; } = "";
    [SugarColumn(ColumnName = "fallback_model_code", IsNullable = true)] public string? FallbackModelCode { get; set; }
    [SugarColumn(ColumnName = "max_data_level")] public string MaxDataLevel { get; set; } = "CONFIDENTIAL";
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("ai_prompt")]
public sealed class AiPrompt
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = "";
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = "";
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("ai_prompt_version")]
public sealed class AiPromptVersion
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "prompt_id")] public Guid PromptId { get; set; }
    [SugarColumn(ColumnName = "version_no")] public int VersionNo { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "draft";
    [SugarColumn(ColumnName = "system_prompt")] public string SystemPrompt { get; set; } = "";
    [SugarColumn(ColumnName = "output_policy", IsNullable = true)] public string? OutputPolicy { get; set; }
    [SugarColumn(ColumnName = "data_safety_policy", IsNullable = true)] public string? DataSafetyPolicy { get; set; }
    [SugarColumn(ColumnName = "variables", ColumnDataType = "jsonb", IsJson = true)]
    public List<string> Variables { get; set; } = [];
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "published_by", IsNullable = true)] public Guid? PublishedBy { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("ai_assistant")]
public sealed class AiAssistant
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = "";
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = "";
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "prompt_version_id", IsNullable = true)] public Guid? PromptVersionId { get; set; }
    [SugarColumn(ColumnName = "model_route_code")] public string ModelRouteCode { get; set; } = "";
    [SugarColumn(ColumnName = "allowed_tool_codes", ColumnDataType = "jsonb", IsJson = true)]
    public List<string> AllowedToolCodes { get; set; } = [];
    [SugarColumn(ColumnName = "allowed_knowledge_spaces", ColumnDataType = "jsonb", IsJson = true)]
    public List<string> AllowedKnowledgeSpaces { get; set; } = [];
    [SugarColumn(ColumnName = "max_data_level")] public string MaxDataLevel { get; set; } = "CONFIDENTIAL";
    [SugarColumn(ColumnName = "max_tool_rounds")] public int MaxToolRounds { get; set; }
    [SugarColumn(ColumnName = "conversation_policy", ColumnDataType = "jsonb", IsJson = true)]
    public AiConversationPolicy ConversationPolicy { get; set; } = new();
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("ai_usage_record")]
public sealed class AiUsageRecord
{
    [SugarColumn(ColumnName = "request_id", IsPrimaryKey = true)] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "conversation_id", IsNullable = true)] public Guid? ConversationId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "assistant_code", IsNullable = true)] public string? AssistantCode { get; set; }
    [SugarColumn(ColumnName = "provider_code", IsNullable = true)] public string? ProviderCode { get; set; }
    [SugarColumn(ColumnName = "model_code")] public string ModelCode { get; set; } = "";
    [SugarColumn(ColumnName = "input_tokens", IsNullable = true)] public long? InputTokens { get; set; }
    [SugarColumn(ColumnName = "output_tokens", IsNullable = true)] public long? OutputTokens { get; set; }
    [SugarColumn(ColumnName = "cached_tokens", IsNullable = true)] public long? CachedTokens { get; set; }
    [SugarColumn(ColumnName = "tool_calls")] public int ToolCalls { get; set; }
    [SugarColumn(ColumnName = "duration_ms")] public long DurationMs { get; set; }
    [SugarColumn(ColumnName = "first_token_ms", IsNullable = true)] public long? FirstTokenMs { get; set; }
    [SugarColumn(ColumnName = "success")] public bool Success { get; set; }
    [SugarColumn(ColumnName = "error_code", IsNullable = true)] public string? ErrorCode { get; set; }
    [SugarColumn(ColumnName = "cost", IsNullable = true)] public decimal? Cost { get; set; }
    [SugarColumn(ColumnName = "currency", IsNullable = true)] public string? Currency { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("ai_audit_record")]
public sealed class AiAuditRecord
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_id")] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "assistant_code", IsNullable = true)] public string? AssistantCode { get; set; }
    [SugarColumn(ColumnName = "model_code")] public string ModelCode { get; set; } = "";
    [SugarColumn(ColumnName = "prompt_version", IsNullable = true)] public string? PromptVersion { get; set; }
    [SugarColumn(ColumnName = "event_type")] public string EventType { get; set; } = "model.request";
    [SugarColumn(ColumnName = "tool_code", IsNullable = true)] public string? ToolCode { get; set; }
    [SugarColumn(ColumnName = "target_type", IsNullable = true)] public string? TargetType { get; set; }
    [SugarColumn(ColumnName = "target_id", IsNullable = true)] public Guid? TargetId { get; set; }
    [SugarColumn(ColumnName = "data_level")] public string DataLevel { get; set; } = "INTERNAL";
    [SugarColumn(ColumnName = "external_processing")] public bool ExternalProcessing { get; set; }
    [SugarColumn(ColumnName = "success")] public bool Success { get; set; }
    [SugarColumn(ColumnName = "error_code", IsNullable = true)] public string? ErrorCode { get; set; }
    [SugarColumn(ColumnName = "details", ColumnDataType = "jsonb", IsJson = true)]
    public AiAuditDetails Details { get; set; } = new();
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
