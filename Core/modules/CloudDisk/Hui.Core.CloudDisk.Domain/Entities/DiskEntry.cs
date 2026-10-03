using SqlSugar;

namespace Hui.Core.CloudDisk.Entities;

[SugarTable("disk_entry")]
public class DiskEntry
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "parent_id", IsNullable = true)] public Guid? ParentId { get; set; }
    [SugarColumn(ColumnName = "entry_type")] public string EntryType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content_type", IsNullable = true)] public string? ContentType { get; set; }
    [SugarColumn(ColumnName = "file_size", IsNullable = true)] public long? FileSize { get; set; }
    [SugarColumn(ColumnName = "download_count")] public long DownloadCount { get; set; }
    [SugarColumn(ColumnName = "file_hash", IsNullable = true)] public string? FileHash { get; set; }
    [SugarColumn(ColumnName = "ftp_server_code", IsNullable = true)] public string? FtpServerCode { get; set; }
    [SugarColumn(ColumnName = "ftp_path", IsNullable = true)] public string? FtpPath { get; set; }
    [SugarColumn(ColumnName = "stored_name", IsNullable = true)] public string? StoredName { get; set; }
    [SugarColumn(ColumnName = "deleted_at", IsNullable = true)] public DateTime? DeletedAt { get; set; }
    [SugarColumn(ColumnName = "recycle_root_id", IsNullable = true)] public Guid? RecycleRootId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
