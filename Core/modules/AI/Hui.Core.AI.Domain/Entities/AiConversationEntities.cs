using SqlSugar;

namespace Hui.Core.AI.Entities;

[SugarTable("ai_assistant_grant")]
public sealed class AiAssistantGrant
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "assistant_id")] public Guid AssistantId { get; set; }
    [SugarColumn(ColumnName = "role_id")] public Guid RoleId { get; set; }
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("ai_conversation")]
public sealed class AiConversation
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "assistant_id")] public Guid AssistantId { get; set; }
    [SugarColumn(ColumnName = "prompt_version_id", IsNullable = true)] public Guid? PromptVersionId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = "";
    [SugarColumn(ColumnName = "data_level")] public string DataLevel { get; set; } = "CONFIDENTIAL";
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "active";
    [SugarColumn(ColumnName = "generating_at", IsNullable = true)] public DateTime? GeneratingAt { get; set; }
    [SugarColumn(ColumnName = "generating_request_id", IsNullable = true)] public Guid? GeneratingRequestId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}

[SugarTable("ai_message")]
public sealed class AiMessage
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "conversation_id")] public Guid ConversationId { get; set; }
    [SugarColumn(ColumnName = "client_message_id", IsNullable = true)] public Guid? ClientMessageId { get; set; }
    [SugarColumn(ColumnName = "reply_to_id", IsNullable = true)] public Guid? ReplyToId { get; set; }
    [SugarColumn(ColumnName = "role")] public string Role { get; set; } = "";
    [SugarColumn(ColumnName = "content")] public string Content { get; set; } = "";
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "pending";
    [SugarColumn(ColumnName = "model_code", IsNullable = true)] public string? ModelCode { get; set; }
    [SugarColumn(ColumnName = "input_tokens", IsNullable = true)] public long? InputTokens { get; set; }
    [SugarColumn(ColumnName = "output_tokens", IsNullable = true)] public long? OutputTokens { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
