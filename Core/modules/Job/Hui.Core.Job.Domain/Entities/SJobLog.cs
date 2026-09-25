using SqlSugar;

namespace Hui.Core.Job.Entities;

[SugarTable("sys_job_log")]
public class SJobLog
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "job_id")]
    public Guid JobId { get; set; }

    [SugarColumn(ColumnName = "fire_id")]
    public string FireId { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "started_at")]
    public DateTime StartedAt { get; set; }

    [SugarColumn(ColumnName = "finished_at", IsNullable = true)]
    public DateTime? FinishedAt { get; set; }

    [SugarColumn(ColumnName = "duration_ms", IsNullable = true)]
    public long? DurationMs { get; set; }

    [SugarColumn(ColumnName = "success")]
    public bool Success { get; set; }

    [SugarColumn(ColumnName = "message", IsNullable = true)]
    public string? Message { get; set; }
}
