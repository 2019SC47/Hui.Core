using Hui.Core.Identifiers;
using Hui.Core.Member.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Member;

public sealed class MemberService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    private const int CheckinExperience = 10;
    private const int ExperiencePerLevel = 100;

    public async Task<MemberProfileDto> GetProfileAsync(Guid userId)
    {
        var today = DateOnly.FromDateTime(DateTime.Now);
        var profile = await db.Queryable<MemberProfile>().Where(x => x.UserId == userId).FirstAsync();
        return ToDto(profile, today);
    }

    public async Task<MemberCheckinResultDto> CheckinAsync(Guid userId)
    {
        var today = DateOnly.FromDateTime(DateTime.Now);
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            if (await db.Queryable<MemberCheckin>().AnyAsync(x => x.UserId == userId && x.CheckinDate == today))
            {
                var existing = await db.Queryable<MemberProfile>().Where(x => x.UserId == userId).FirstAsync();
                await unitOfWork.CommitAsync();
                return new MemberCheckinResultDto
                {
                    CheckedIn = false,
                    CheckinDate = today,
                    TotalCheckinCount = existing?.TotalCheckinCount ?? 1,
                    ContinuousCheckinDays = existing?.ContinuousCheckinDays ?? 1,
                    ExperienceGained = 0,
                    Experience = existing?.Experience ?? 0,
                    GrowthLevel = existing?.GrowthLevel ?? 1
                };
            }

            var profile = await db.Queryable<MemberProfile>().Where(x => x.UserId == userId).FirstAsync();
            var continuousDays = profile?.LastCheckinDate == today.AddDays(-1)
                ? profile.ContinuousCheckinDays + 1
                : 1;
            var totalCount = (profile?.TotalCheckinCount ?? 0) + 1;
            var experience = (profile?.Experience ?? 0) + CheckinExperience;
            var growthLevel = GetGrowthLevel(experience);

            await db.Insertable(new MemberCheckin
            {
                Id = IdGenerator.New(),
                UserId = userId,
                CheckinDate = today,
                ContinuousDays = continuousDays,
                ExperienceGained = CheckinExperience,
                CreatedAt = now
            }).ExecuteCommandAsync();

            if (profile == null)
            {
                await db.Insertable(new MemberProfile
                {
                    UserId = userId,
                    Level = MemberLevels.Normal,
                    TotalCheckinCount = totalCount,
                    ContinuousCheckinDays = continuousDays,
                    LastCheckinDate = today,
                    Experience = experience,
                    GrowthLevel = growthLevel,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<MemberProfile>()
                    .SetColumns(x => new MemberProfile
                    {
                        TotalCheckinCount = totalCount,
                        ContinuousCheckinDays = continuousDays,
                        LastCheckinDate = today,
                        Experience = experience,
                        GrowthLevel = growthLevel,
                        UpdatedAt = now
                    })
                    .Where(x => x.UserId == userId)
                    .ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
            return new MemberCheckinResultDto
            {
                CheckedIn = true,
                CheckinDate = today,
                TotalCheckinCount = totalCount,
                ContinuousCheckinDays = continuousDays,
                ExperienceGained = CheckinExperience,
                Experience = experience,
                GrowthLevel = growthLevel
            };
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<List<MemberCheckinDto>> GetRecentCheckinsAsync(Guid userId, int days = 30)
    {
        days = Math.Clamp(days, 1, 90);
        var start = DateOnly.FromDateTime(DateTime.Now).AddDays(-(days - 1));
        return db.Queryable<MemberCheckin>()
            .Where(x => x.UserId == userId && x.CheckinDate >= start)
            .OrderBy(x => x.CheckinDate, OrderByType.Desc)
            .Select(x => new MemberCheckinDto
            {
                CheckinDate = x.CheckinDate,
                ContinuousDays = x.ContinuousDays,
                ExperienceGained = x.ExperienceGained,
                CreatedAt = x.CreatedAt
            }).ToListAsync();
    }

    private static MemberProfileDto ToDto(MemberProfile? profile, DateOnly today)
    {
        var isSuper = profile?.Level == MemberLevels.Super &&
            (!profile.SuperExpiresAt.HasValue || profile.SuperExpiresAt > DateTime.UtcNow);
        return new MemberProfileDto
        {
            Level = isSuper ? MemberLevels.Super : MemberLevels.Normal,
            IsSuper = isSuper,
            SuperExpiresAt = isSuper ? profile?.SuperExpiresAt : null,
            TotalCheckinCount = profile?.TotalCheckinCount ?? 0,
            ContinuousCheckinDays = profile?.ContinuousCheckinDays ?? 0,
            LastCheckinDate = profile?.LastCheckinDate,
            CheckedInToday = profile?.LastCheckinDate == today,
            Experience = profile?.Experience ?? 0,
            GrowthLevel = profile?.GrowthLevel ?? 1,
            NextLevelExperience = GetGrowthLevel(profile?.Experience ?? 0) * ExperiencePerLevel
        };
    }

    private static int GetGrowthLevel(int experience) => Math.Max(1, experience / ExperiencePerLevel + 1);
}
