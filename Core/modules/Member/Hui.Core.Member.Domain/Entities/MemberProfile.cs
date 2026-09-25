using SqlSugar;

namespace Hui.Core.Member.Entities;

[SugarTable("member_profile")]
public class MemberProfile
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "level")] public string Level { get; set; } = MemberLevels.Normal;
    [SugarColumn(ColumnName = "super_expires_at", IsNullable = true)] public DateTime? SuperExpiresAt { get; set; }
    [SugarColumn(ColumnName = "total_checkin_count")] public int TotalCheckinCount { get; set; }
    [SugarColumn(ColumnName = "continuous_checkin_days")] public int ContinuousCheckinDays { get; set; }
    [SugarColumn(ColumnName = "last_checkin_date", IsNullable = true)] public DateOnly? LastCheckinDate { get; set; }
    [SugarColumn(ColumnName = "experience")] public int Experience { get; set; }
    [SugarColumn(ColumnName = "growth_level")] public int GrowthLevel { get; set; } = 1;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
