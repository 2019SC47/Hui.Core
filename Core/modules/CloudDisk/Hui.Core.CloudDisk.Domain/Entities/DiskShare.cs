using SqlSugar;

namespace Hui.Core.CloudDisk.Entities;

[SugarTable("disk_share")]
public class DiskShare
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "entry_id")] public Guid EntryId { get; set; }
    [SugarColumn(ColumnName = "owner_id")] public Guid OwnerId { get; set; }
    [SugarColumn(ColumnName = "token")] public string Token { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "access_count")] public long AccessCount { get; set; }
    [SugarColumn(ColumnName = "expires_at", IsNullable = true)] public DateTime? ExpiresAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
