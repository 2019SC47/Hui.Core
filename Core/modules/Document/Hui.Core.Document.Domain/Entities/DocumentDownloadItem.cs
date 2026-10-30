using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Document.Entities;

[SugarTable("document_download_item")]
public class DocumentDownloadItem : Entity<Guid>
{
    public DocumentDownloadItem() { }
    public DocumentDownloadItem(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "task_id")] public Guid TaskId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "source_type", Length = 40)] public string SourceType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_id")] public Guid SourceId { get; set; }
    [SugarColumn(ColumnName = "source_version", Length = 80, IsNullable = true)] public string? SourceVersion { get; set; }
    [SugarColumn(ColumnName = "storage_file_id", IsNullable = true)] public Guid? StorageFileId { get; set; }
    [SugarColumn(ColumnName = "display_name", Length = 300)] public string DisplayName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "relative_path", Length = 500, IsNullable = true)] public string? RelativePath { get; set; }
    [SugarColumn(ColumnName = "size")] public long Size { get; set; }
    [SugarColumn(ColumnName = "content_hash", Length = 128, IsNullable = true)] public string? ContentHash { get; set; }
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = DocumentDownloadStatuses.Ready;
    [SugarColumn(ColumnName = "error_code", Length = 80, IsNullable = true)] public string? ErrorCode { get; set; }
    [SugarColumn(ColumnName = "error_message", Length = 1000, IsNullable = true)] public string? ErrorMessage { get; set; }
    [SugarColumn(ColumnName = "retryable")] public bool Retryable { get; set; }
}
