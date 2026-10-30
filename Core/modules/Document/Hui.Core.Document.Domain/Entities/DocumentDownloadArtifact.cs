using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Document.Entities;

[SugarTable("document_download_artifact")]
public class DocumentDownloadArtifact : Entity<Guid>
{
    public DocumentDownloadArtifact() { }
    public DocumentDownloadArtifact(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "task_id")] public Guid TaskId { get; set; }
    [SugarColumn(ColumnName = "item_id")] public Guid ItemId { get; set; }
    [SugarColumn(ColumnName = "artifact_type", Length = 20)] public string ArtifactType { get; set; } = DocumentDownloadArtifactTypes.Source;
    [SugarColumn(ColumnName = "storage_file_id", IsNullable = true)] public Guid? StorageFileId { get; set; }
    [SugarColumn(ColumnName = "file_name", Length = 300)] public string FileName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content_type", Length = 200)] public string ContentType { get; set; } = "application/octet-stream";
    [SugarColumn(ColumnName = "size")] public long Size { get; set; }
    [SugarColumn(ColumnName = "etag", Length = 128)] public string Etag { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "expires_at", IsNullable = true)] public DateTime? ExpiresAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
