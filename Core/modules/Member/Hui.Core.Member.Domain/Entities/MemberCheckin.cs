using SqlSugar;

namespace Hui.Core.Member.Entities;

[SugarTable("member_checkin")]
public class MemberCheckin
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "checkin_date")] public DateOnly CheckinDate { get; set; }
    [SugarColumn(ColumnName = "continuous_days")] public int ContinuousDays { get; set; }
    [SugarColumn(ColumnName = "experience_gained")] public int ExperienceGained { get; set; }
    [SugarColumn(ColumnName = "points_gained")] public long PointsGained { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
