using SqlSugar;

namespace Hui.Core.Storage.Entities;

[SugarTable("file_storage")]
public class FileStorage
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "original_name")] public string OriginalName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "stored_name")] public string StoredName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "extension", IsNullable = true)] public string? Extension { get; set; }
    [SugarColumn(ColumnName = "content_type", IsNullable = true)] public string? ContentType { get; set; }
    [SugarColumn(ColumnName = "file_size")] public long FileSize { get; set; }
    [SugarColumn(ColumnName = "file_hash", IsNullable = true)] public string? FileHash { get; set; }
    [SugarColumn(ColumnName = "ftp_server_code")] public string FtpServerCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "ftp_path")] public string FtpPath { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "is_public")] public bool IsPublic { get; set; }
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
