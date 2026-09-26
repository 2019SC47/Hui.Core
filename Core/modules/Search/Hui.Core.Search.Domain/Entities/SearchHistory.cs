using SqlSugar;

namespace Hui.Core.Search.Entities;

[SugarTable("search_history")]
public class SearchHistory
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "keyword", IsPrimaryKey = true)] public string Keyword { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "searched_at")] public DateTime SearchedAt { get; set; }
}
