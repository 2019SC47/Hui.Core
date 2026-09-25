using SqlSugar;

namespace Hui.Core.Space.Entities;

[SugarTable("space_post")]
public class SpacePost
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "content")]
    public string Content { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "visibility")]
    public short Visibility { get; set; }

    [SugarColumn(ColumnName = "comment_count")]
    public int CommentCount { get; set; }

    [SugarColumn(ColumnName = "like_count")]
    public int LikeCount { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
