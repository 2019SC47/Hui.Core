using SqlSugar;

namespace Hui.Core.Forum.Entities;

[SugarTable("forum_topic")]
public class ForumTopic
{
    [SugarColumn(IsPrimaryKey = true, ColumnName = "id")]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "board_id")]
    public Guid BoardId { get; set; }

    [SugarColumn(ColumnName = "author_id")]
    public Guid AuthorId { get; set; }

    [SugarColumn(ColumnName = "title")]
    public string Title { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "content", ColumnDataType = "text")]
    public string Content { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "status")]
    public short Status { get; set; } = ForumTopicStatus.Published;

    [SugarColumn(ColumnName = "is_top")]
    public bool IsTop { get; set; }

    [SugarColumn(ColumnName = "is_essence")]
    public bool IsEssence { get; set; }

    [SugarColumn(ColumnName = "view_count")]
    public int ViewCount { get; set; }

    [SugarColumn(ColumnName = "reply_count")]
    public int ReplyCount { get; set; }

    [SugarColumn(ColumnName = "like_count")]
    public int LikeCount { get; set; }

    [SugarColumn(ColumnName = "favorite_count")]
    public int FavoriteCount { get; set; }

    [SugarColumn(ColumnName = "last_reply_at", IsNullable = true)]
    public DateTime? LastReplyAt { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
