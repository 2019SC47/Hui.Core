using SqlSugar;

namespace Hui.Core.CloudDisk.Entities;

[SugarTable("disk_user_quota")]
public class DiskUserQuota
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "total_quota_bytes")] public long TotalQuotaBytes { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
