namespace Hui.Core.Member;

public sealed class MemberProfileDto
{
    public string Level { get; set; } = MemberLevels.Normal;
    public bool IsSuper { get; set; }
    public DateTime? SuperExpiresAt { get; set; }
    public int TotalCheckinCount { get; set; }
    public int ContinuousCheckinDays { get; set; }
    public DateOnly? LastCheckinDate { get; set; }
    public bool CheckedInToday { get; set; }
}

public sealed class MemberCheckinResultDto
{
    public bool CheckedIn { get; set; }
    public DateOnly CheckinDate { get; set; }
    public int TotalCheckinCount { get; set; }
    public int ContinuousCheckinDays { get; set; }
}

public sealed class MemberCheckinDto
{
    public DateOnly CheckinDate { get; set; }
    public int ContinuousDays { get; set; }
    public DateTime CreatedAt { get; set; }
}
