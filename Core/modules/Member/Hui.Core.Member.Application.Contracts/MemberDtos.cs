using Hui.Core.Paging;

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
    public int Experience { get; set; }
    public int GrowthLevel { get; set; } = 1;
    public int NextLevelExperience { get; set; } = 100;
    public decimal Balance { get; set; }
    public long Points { get; set; }
}

public sealed class MemberCheckinResultDto
{
    public bool CheckedIn { get; set; }
    public DateOnly CheckinDate { get; set; }
    public int TotalCheckinCount { get; set; }
    public int ContinuousCheckinDays { get; set; }
    public int ExperienceGained { get; set; }
    public long PointsGained { get; set; }
    public long Points { get; set; }
    public int Experience { get; set; }
    public int GrowthLevel { get; set; }
}

public sealed class MemberCheckinDto
{
    public DateOnly CheckinDate { get; set; }
    public int ContinuousDays { get; set; }
    public int ExperienceGained { get; set; }
    public long PointsGained { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class MemberAccountDto
{
    public decimal Balance { get; set; }
    public long Points { get; set; }
}

public sealed class MemberAccountFlowQuery : PageRequest
{
    public string? AssetType { get; set; }
}

public sealed class MemberAccountFlowDto
{
    public Guid Id { get; set; }
    public string AssetType { get; set; } = string.Empty;
    public decimal ChangeAmount { get; set; }
    public decimal BalanceAfter { get; set; }
    public string BizType { get; set; } = string.Empty;
    public Guid? BizId { get; set; }
    public string? Remark { get; set; }
    public DateTime CreatedAt { get; set; }
}
