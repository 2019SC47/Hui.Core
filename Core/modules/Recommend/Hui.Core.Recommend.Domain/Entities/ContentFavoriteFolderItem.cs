using SqlSugar;

namespace Hui.Core.Recommend.Entities;

[SugarTable("content_favorite_folder_item")]
public class ContentFavoriteFolderItem
{
    [SugarColumn(ColumnName = "folder_id", IsPrimaryKey = true)] public Guid FolderId { get; set; }
    [SugarColumn(ColumnName = "content_type", IsPrimaryKey = true)] public string ContentType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content_id", IsPrimaryKey = true)] public Guid ContentId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
