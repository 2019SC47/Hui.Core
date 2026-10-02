using SqlSugar;

namespace Hui.Core.Chat.Entities;

[SugarTable("chat_session")]
public class ChatSession
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "type")]
    public string Type { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "private_key", IsNullable = true)]
    public string? PrivateKey { get; set; }

    [SugarColumn(ColumnName = "name", IsNullable = true)]
    public string? Name { get; set; }

    [SugarColumn(ColumnName = "avatar", IsNullable = true)]
    public string? Avatar { get; set; }

    [SugarColumn(ColumnName = "description", IsNullable = true)]
    public string? Description { get; set; }

    [SugarColumn(ColumnName = "is_public")]
    public bool IsPublic { get; set; }

    [SugarColumn(ColumnName = "biz_type", IsNullable = true)]
    public string? BizType { get; set; }

    [SugarColumn(ColumnName = "biz_id", IsNullable = true)]
    public Guid? BizId { get; set; }

    [SugarColumn(ColumnName = "owner_id", IsNullable = true)]
    public Guid? OwnerId { get; set; }

    [SugarColumn(ColumnName = "member_count")]
    public int MemberCount { get; set; }

    [SugarColumn(ColumnName = "message_count")]
    public int MessageCount { get; set; }

    [SugarColumn(ColumnName = "next_sequence")]
    public long NextSequence { get; set; }

    [SugarColumn(ColumnName = "next_change_sequence")]
    public long NextChangeSequence { get; set; }

    [SugarColumn(ColumnName = "last_message_id", IsNullable = true)]
    public Guid? LastMessageId { get; set; }

    [SugarColumn(ColumnName = "last_message_at", IsNullable = true)]
    public DateTime? LastMessageAt { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
