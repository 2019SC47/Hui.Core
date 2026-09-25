using SqlSugar;

namespace Hui.Core.Forum.Entities;

[SugarTable("forum_topic_like")]
public class ForumTopicLike
{
    [SugarColumn(IsPrimaryKey = true, ColumnName = "topic_id")]
    public Guid TopicId { get; set; }

    [SugarColumn(IsPrimaryKey = true, ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
