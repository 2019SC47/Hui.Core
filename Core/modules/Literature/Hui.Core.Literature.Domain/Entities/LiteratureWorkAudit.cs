using SqlSugar;

namespace Hui.Core.Literature.Entities;

[SugarTable("lit_work_audit")]
public class LiteratureWorkAudit
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "target_type")]
    public string TargetType { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "target_id")]
    public Guid TargetId { get; set; }

    [SugarColumn(ColumnName = "operator_user_id")]
    public Guid OperatorUserId { get; set; }

    [SugarColumn(ColumnName = "from_status")]
    public short FromStatus { get; set; }

    [SugarColumn(ColumnName = "to_status")]
    public short ToStatus { get; set; }

    [SugarColumn(ColumnName = "reason")]
    public string Reason { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
