using Hui.Core.Paging;

namespace Hui.Core.Member.Admin;

public sealed class MemberAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Level { get; set; }
}

public sealed class MemberAdminDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Nickname { get; set; }
    public string Level { get; set; } = MemberLevels.Normal;
    public bool IsSuper { get; set; }
    public DateTime? SuperExpiresAt { get; set; }
    public int TotalCheckinCount { get; set; }
    public int ContinuousCheckinDays { get; set; }
    public DateOnly? LastCheckinDate { get; set; }
    public int Experience { get; set; }
    public int GrowthLevel { get; set; } = 1;
    public decimal Balance { get; set; }
    public long Points { get; set; }
}

public sealed class SetSuperMemberInput
{
    public Guid UserId { get; set; }
    public DateTime? ExpiresAt { get; set; }
}

public sealed class AdjustMemberAccountInput
{
    public string AssetType { get; set; } = MemberAssetTypes.Balance;
    public decimal Amount { get; set; }
    public string? Remark { get; set; }
}

public sealed class AdjustMemberGrowthInput
{
    public int DeltaExperience { get; set; }
    public string? Remark { get; set; }
}
