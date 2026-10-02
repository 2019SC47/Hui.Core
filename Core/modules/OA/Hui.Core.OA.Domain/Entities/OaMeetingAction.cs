using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_meeting_action")]
public class OaMeetingAction
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "meeting_id")] public Guid MeetingId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "operator_user_id")] public Guid OperatorUserId { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "occurred_at")] public DateTime OccurredAt { get; set; }
}
