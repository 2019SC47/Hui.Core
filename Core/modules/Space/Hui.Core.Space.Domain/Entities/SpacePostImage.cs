using SqlSugar;

namespace Hui.Core.Space.Entities;

[SugarTable("space_post_image")]
public class SpacePostImage
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "post_id")]
    public Guid PostId { get; set; }

    [SugarColumn(ColumnName = "url")]
    public string Url { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "sort")]
    public int Sort { get; set; }
}
