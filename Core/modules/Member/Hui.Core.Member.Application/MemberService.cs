using Hui.Core.Identifiers;
using Hui.Core.Member.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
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
        var account = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).FirstAsync();
        return ToDto(profile, account, today);
    }

    public async Task<MemberAccountDto> GetAccountAsync(Guid userId)
    {
        var account = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).FirstAsync();
        return new MemberAccountDto { Balance = account?.Balance ?? 0, Points = account?.Points ?? 0 };
    }

    public async Task<PageResult<MemberAccountFlowDto>> GetAccountFlowsAsync(MemberAccountFlowQuery input, Guid userId)
    {
        var assetType = NormalizeAssetType(input.AssetType);
        var query = db.Queryable<MemberAccountFlow>()
            .Where(x => x.UserId == userId)
            .WhereIF(assetType != null, x => x.AssetType == assetType)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new MemberAccountFlowDto
            {
                Id = x.Id,
                AssetType = x.AssetType,
                ChangeAmount = x.ChangeAmount,
                BalanceAfter = x.BalanceAfter,
                BizType = x.BizType,
                BizId = x.BizId,
                Remark = x.Remark,
                CreatedAt = x.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<MemberAccountFlowDto>(items, total.Value, input.PageIndex, input.PageSize);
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
                var existingAccount = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).FirstAsync();
                await unitOfWork.CommitAsync();
                return new MemberCheckinResultDto
                {
                    CheckedIn = false,
                    CheckinDate = today,
                    TotalCheckinCount = existing?.TotalCheckinCount ?? 1,
                    ContinuousCheckinDays = existing?.ContinuousCheckinDays ?? 1,
                    ExperienceGained = 0,
                    PointsGained = 0,
                    Points = existingAccount?.Points ?? 0,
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
            var isSuper = IsActiveSuper(profile);
            var pointsGained = await GetCheckinPointsAsync(isSuper);
            var account = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).FirstAsync();
            var points = pointsGained;
            var checkinId = IdGenerator.New();

            await db.Insertable(new MemberCheckin
            {
                Id = checkinId,
                UserId = userId,
                CheckinDate = today,
                ContinuousDays = continuousDays,
                ExperienceGained = CheckinExperience,
                PointsGained = pointsGained,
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

            if (account == null)
            {
                await db.Insertable(new MemberAccount
                {
                    UserId = userId,
                    Points = points,
                    Balance = 0,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<MemberAccount>()
                    .SetColumns(x => new MemberAccount { Points = x.Points + pointsGained, UpdatedAt = now })
                    .Where(x => x.UserId == userId)
                    .ExecuteCommandAsync();
                points = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).Select(x => x.Points).FirstAsync();
            }

            if (pointsGained > 0)
            {
                await db.Insertable(new MemberAccountFlow
                {
                    Id = IdGenerator.New(),
                    UserId = userId,
                    AssetType = MemberAssetTypes.Points,
                    ChangeAmount = pointsGained,
                    BalanceAfter = points,
                    BizType = MemberAccountBizTypes.Checkin,
                    BizId = checkinId,
                    Remark = isSuper ? "超级会员签到积分" : "每日签到积分",
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
            return new MemberCheckinResultDto
            {
                CheckedIn = true,
                CheckinDate = today,
                TotalCheckinCount = totalCount,
                ContinuousCheckinDays = continuousDays,
                ExperienceGained = CheckinExperience,
                PointsGained = pointsGained,
                Points = points,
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
                PointsGained = x.PointsGained,
                CreatedAt = x.CreatedAt
            }).ToListAsync();
    }

    private static MemberProfileDto ToDto(MemberProfile? profile, MemberAccount? account, DateOnly today)
    {
        var isSuper = IsActiveSuper(profile);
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
            NextLevelExperience = GetGrowthLevel(profile?.Experience ?? 0) * ExperiencePerLevel,
            Balance = account?.Balance ?? 0,
            Points = account?.Points ?? 0
        };
    }

    private static int GetGrowthLevel(int experience) => Math.Max(1, experience / ExperiencePerLevel + 1);

    private async Task<long> GetCheckinPointsAsync(bool isSuper)
    {
        var key = isSuper ? "member.super.checkin_points" : "member.normal.checkin_points";
        var value = await db.Queryable<SConfig>()
            .Where(x => x.ConfigKey == key && x.Enabled)
            .Select(x => x.ConfigValue)
            .FirstAsync();
        return long.TryParse(value, out var points) && points >= 0 ? points : isSuper ? 20 : 10;
    }

    private static bool IsActiveSuper(MemberProfile? profile) => profile?.Level == MemberLevels.Super &&
        (!profile.SuperExpiresAt.HasValue || profile.SuperExpiresAt > DateTime.UtcNow);

    private static string? NormalizeAssetType(string? assetType)
    {
        if (string.IsNullOrWhiteSpace(assetType)) return null;
        var value = assetType.Trim().ToUpperInvariant();
        return value is MemberAssetTypes.Balance or MemberAssetTypes.Points ? value : null;
    }
}
