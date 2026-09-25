using SqlSugar;

namespace Hui.Core.Space.Entities;

[SugarTable("space_like")]
public class SpaceLike
{
    [SugarColumn(ColumnName = "post_id", IsPrimaryKey = true)]
    public Guid PostId { get; set; }

    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
