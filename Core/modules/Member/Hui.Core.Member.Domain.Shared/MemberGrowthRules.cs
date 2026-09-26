namespace Hui.Core.Member;

public static class MemberGrowthRules
{
    public const int ExperiencePerLevel = 100;

    public static int GetLevel(int experience) => Math.Max(1, experience / ExperiencePerLevel + 1);
}
