using SqlSugar;

namespace Hui.Core.Forum.Entities;

[SugarTable("forum_reply")]
public class ForumReply
{
    [SugarColumn(IsPrimaryKey = true, ColumnName = "id")]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "topic_id")]
    public Guid TopicId { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "parent_id", IsNullable = true)]
    public Guid? ParentId { get; set; }

    [SugarColumn(ColumnName = "reply_user_id", IsNullable = true)]
    public Guid? ReplyUserId { get; set; }

    [SugarColumn(ColumnName = "content", ColumnDataType = "text")]
    public string Content { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
