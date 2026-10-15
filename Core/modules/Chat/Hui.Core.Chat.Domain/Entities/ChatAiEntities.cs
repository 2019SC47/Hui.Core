using SqlSugar;

namespace Hui.Core.Chat.Entities;

[SugarTable("chat_ai_user_profile")]
public sealed class ChatAiUserProfile
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "persona")] public string Persona { get; set; } = "";
    [SugarColumn(ColumnName = "model_code")] public string ModelCode { get; set; } = "general.fast";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "updated_by")] public Guid UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}

[SugarTable("chat_ai_session_setting")]
public sealed class ChatAiSessionSetting
{
    [SugarColumn(ColumnName = "session_id", IsPrimaryKey = true)] public Guid SessionId { get; set; }
    [SugarColumn(ColumnName = "model_code")] public string ModelCode { get; set; } = "general.fast";
    [SugarColumn(ColumnName = "updated_by")] public Guid UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}

[SugarTable("chat_ai_reply_job")]
public sealed class ChatAiReplyJob
{
    [SugarColumn(ColumnName = "source_message_id", IsPrimaryKey = true)] public Guid SourceMessageId { get; set; }
    [SugarColumn(ColumnName = "session_id")] public Guid SessionId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "bot_user_id")] public Guid BotUserId { get; set; }
    [SugarColumn(ColumnName = "model_code")] public string ModelCode { get; set; } = "general.fast";
    [SugarColumn(ColumnName = "profile_revision")] public int ProfileRevision { get; set; }
    [SugarColumn(ColumnName = "state")] public string State { get; set; } = "pending";
    [SugarColumn(ColumnName = "attempts")] public int Attempts { get; set; }
    [SugarColumn(ColumnName = "next_attempt_at")] public DateTime NextAttemptAt { get; set; }
    [SugarColumn(ColumnName = "lease_id", IsNullable = true)] public Guid? LeaseId { get; set; }
    [SugarColumn(ColumnName = "lease_until", IsNullable = true)] public DateTime? LeaseUntil { get; set; }
    [SugarColumn(ColumnName = "reply_message_id", IsNullable = true)] public Guid? ReplyMessageId { get; set; }
    [SugarColumn(ColumnName = "failure_code", IsNullable = true)] public string? FailureCode { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
