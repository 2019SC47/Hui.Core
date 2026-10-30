using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.Document.Entities;

[SugarTable("document_download_task")]
public class DocumentDownloadTask : Entity<Guid>
{
    public DocumentDownloadTask() { }
    public DocumentDownloadTask(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "owner_user_id")] public Guid OwnerUserId { get; set; }
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "business_system", Length = 40)] public string BusinessSystem { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "business_type", Length = 60, IsNullable = true)] public string? BusinessType { get; set; }
    [SugarColumn(ColumnName = "business_id")] public Guid BusinessId { get; set; }
    [SugarColumn(ColumnName = "mode", Length = 20)] public string Mode { get; set; } = DocumentDownloadModes.Single;
    [SugarColumn(ColumnName = "name", Length = 300)] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = DocumentDownloadStatuses.Ready;
    [SugarColumn(ColumnName = "item_count")] public int ItemCount { get; set; }
    [SugarColumn(ColumnName = "total_size")] public long TotalSize { get; set; }
    [SugarColumn(ColumnName = "prepared_size")] public long PreparedSize { get; set; }
    [SugarColumn(ColumnName = "error_code", Length = 80, IsNullable = true)] public string? ErrorCode { get; set; }
    [SugarColumn(ColumnName = "error_message", Length = 1000, IsNullable = true)] public string? ErrorMessage { get; set; }
    [SugarColumn(ColumnName = "retryable")] public bool Retryable { get; set; }
    [SugarColumn(ColumnName = "expires_at", IsNullable = true)] public DateTime? ExpiresAt { get; set; }
    [SugarColumn(ColumnName = "ready_at", IsNullable = true)] public DateTime? ReadyAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
