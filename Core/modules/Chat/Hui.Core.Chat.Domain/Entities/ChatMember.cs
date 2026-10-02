using SqlSugar;

namespace Hui.Core.Chat.Entities;

[SugarTable("chat_session_member")]
public class ChatMember
{
    [SugarColumn(ColumnName = "session_id", IsPrimaryKey = true)]
    public Guid SessionId { get; set; }

    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "role")]
    public string Role { get; set; } = "member";

    [SugarColumn(ColumnName = "nickname", IsNullable = true)]
    public string? Nickname { get; set; }

    [SugarColumn(ColumnName = "last_read_message_id", IsNullable = true)]
    public Guid? LastReadMessageId { get; set; }

    [SugarColumn(ColumnName = "last_read_sequence")]
    public long LastReadSequence { get; set; }

    [SugarColumn(ColumnName = "unread_count")]
    public int UnreadCount { get; set; }

    [SugarColumn(ColumnName = "is_top")]
    public bool IsTop { get; set; }

    [SugarColumn(ColumnName = "is_muted")]
    public bool IsMuted { get; set; }

    [SugarColumn(ColumnName = "is_hidden")]
    public bool IsHidden { get; set; }

    [SugarColumn(ColumnName = "joined_at")]
    public DateTime JoinedAt { get; set; }
}
