using SqlSugar;

namespace Hui.Core.Chat.Entities;

[SugarTable("chat_message")]
public class ChatMessage
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "session_id")]
    public Guid SessionId { get; set; }

    [SugarColumn(ColumnName = "sender_id")]
    public Guid SenderId { get; set; }

    [SugarColumn(ColumnName = "sequence")]
    public long Sequence { get; set; }

    [SugarColumn(ColumnName = "change_sequence")]
    public long ChangeSequence { get; set; }

    [SugarColumn(ColumnName = "message_type")]
    public string MessageType { get; set; } = ChatMessageTypes.Text;

    [SugarColumn(ColumnName = "content", IsNullable = true)]
    public string? Content { get; set; }

    [SugarColumn(ColumnName = "file_url", IsNullable = true)]
    public string? FileUrl { get; set; }

    [SugarColumn(ColumnName = "duration_seconds", IsNullable = true)]
    public int? DurationSeconds { get; set; }

    [SugarColumn(ColumnName = "reply_message_id", IsNullable = true)]
    public Guid? ReplyMessageId { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "is_ai_generated")] public bool IsAiGenerated { get; set; }
    [SugarColumn(ColumnName = "ai_model_code", IsNullable = true)] public string? AiModelCode { get; set; }
}
