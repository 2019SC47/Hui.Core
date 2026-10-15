using SqlSugar;

namespace Hui.Core.Job.Entities;

[SugarTable("sys_job")]
public class SJob
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "code")]
    public string Code { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "name")]
    public string Name { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "job_class")]
    public string JobClass { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "cron")]
    public string Cron { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "args", IsNullable = true)]
    public string? Args { get; set; }

    [SugarColumn(ColumnName = "enabled")]
    public bool Enabled { get; set; }

    [SugarColumn(ColumnName = "last_run_at", IsNullable = true)]
    public DateTime? LastRunAt { get; set; }

    [SugarColumn(ColumnName = "next_run_at", IsNullable = true)]
    public DateTime? NextRunAt { get; set; }

    [SugarColumn(ColumnName = "sync_status")]
    public string SyncStatus { get; set; } = "PENDING";

    [SugarColumn(ColumnName = "sync_error", IsNullable = true)]
    public string? SyncError { get; set; }

    [SugarColumn(ColumnName = "synced_at", IsNullable = true)]
    public DateTime? SyncedAt { get; set; }

    [SugarColumn(ColumnName = "created_by", IsNullable = true)]
    public Guid? CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_by", IsNullable = true)]
    public Guid? UpdatedBy { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
