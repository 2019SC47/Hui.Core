using Hui.Core.Identifiers;
using Hui.Core.Member.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Member.Admin;

public sealed class MemberAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<MemberAdminDto>> GetListAsync(MemberAdminQuery input)
    {
        var now = DateTime.UtcNow;
        var query = db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .LeftJoin<MemberProfile>((user, info, member) => user.Id == member.UserId)
            .LeftJoin<MemberAccount>((user, info, member, account) => user.Id == account.UserId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (user, info, member, account) =>
                user.Account.Contains(input.Keyword!) || user.LoginName.Contains(input.Keyword!) || info.Nickname!.Contains(input.Keyword!))
            .WhereIF(input.Level == MemberLevels.Super, (user, info, member, account) =>
                member.Level == MemberLevels.Super && (!member.SuperExpiresAt.HasValue || member.SuperExpiresAt > now))
            .WhereIF(input.Level == MemberLevels.Normal, (user, info, member, account) =>
                SqlFunc.IsNull(member.Level, MemberLevels.Normal) != MemberLevels.Super ||
                (member.SuperExpiresAt.HasValue && member.SuperExpiresAt <= now))
            .OrderBy((user, info, member, account) => user.CreatedAt, OrderByType.Desc)
            .Select((user, info, member, account) => new MemberAdminDto
            {
                UserId = user.Id,
                Account = user.Account,
                Nickname = info.Nickname,
                Level = SqlFunc.IsNull(member.Level, MemberLevels.Normal),
                SuperExpiresAt = member.SuperExpiresAt,
                TotalCheckinCount = member.TotalCheckinCount,
                ContinuousCheckinDays = member.ContinuousCheckinDays,
                LastCheckinDate = member.LastCheckinDate,
                Experience = member.Experience,
                GrowthLevel = member.GrowthLevel,
                Balance = account.Balance,
                Points = account.Points
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        foreach (var item in items)
        {
            item.IsSuper = item.Level == MemberLevels.Super && (!item.SuperExpiresAt.HasValue || item.SuperExpiresAt > now);
            if (!item.IsSuper) item.Level = MemberLevels.Normal;
        }
        return new PageResult<MemberAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task SetSuperAsync(SetSuperMemberInput input)
    {
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == input.UserId))
            throw new UserFriendlyException("用户不存在。");
        if (input.ExpiresAt.HasValue && input.ExpiresAt <= DateTime.UtcNow)
            throw new UserFriendlyException("超级会员到期时间必须晚于当前时间。");

        var now = DateTime.UtcNow;
        var existing = await db.Queryable<MemberProfile>().Where(x => x.UserId == input.UserId).FirstAsync();
        if (existing == null)
        {
            await db.Insertable(new MemberProfile
            {
                UserId = input.UserId,
                Level = MemberLevels.Super,
                SuperExpiresAt = input.ExpiresAt,
                CreatedAt = now
            }).ExecuteCommandAsync();
            return;
        }

        await db.Updateable<MemberProfile>()
            .SetColumns(x => new MemberProfile
            {
                Level = MemberLevels.Super,
                SuperExpiresAt = input.ExpiresAt,
                UpdatedAt = now
            })
            .Where(x => x.UserId == input.UserId)
            .ExecuteCommandAsync();
    }

    public async Task SetNormalAsync(Guid userId)
    {
        var existing = await db.Queryable<MemberProfile>().Where(x => x.UserId == userId).FirstAsync();
        if (existing == null) return;
        await db.Updateable<MemberProfile>()
            .SetColumns(x => new MemberProfile
            {
                Level = MemberLevels.Normal,
                SuperExpiresAt = null,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.UserId == userId)
            .ExecuteCommandAsync();
    }

    public async Task AdjustAccountAsync(Guid userId, AdjustMemberAccountInput input)
    {
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId)) throw new UserFriendlyException("用户不存在。");
        var assetType = input.AssetType.Trim().ToUpperInvariant();
        if (assetType is not (MemberAssetTypes.Balance or MemberAssetTypes.Points))
            throw new UserFriendlyException("资产类型无效。");
        if (input.Amount == 0) throw new UserFriendlyException("调整金额不能为 0。");
        if (assetType == MemberAssetTypes.Points && decimal.Truncate(input.Amount) != input.Amount)
            throw new UserFriendlyException("积分调整必须为整数。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var account = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).FirstAsync();
            if (account == null)
            {
                if (input.Amount < 0) throw new UserFriendlyException("账户余额不足。");
                account = new MemberAccount
                {
                    UserId = userId,
                    Balance = assetType == MemberAssetTypes.Balance ? input.Amount : 0,
                    Points = assetType == MemberAssetTypes.Points ? (long)input.Amount : 0,
                    CreatedAt = now
                };
                await db.Insertable(account).ExecuteCommandAsync();
            }
            else if (assetType == MemberAssetTypes.Balance)
            {
                var amount = input.Amount;
                var affected = await db.Updateable<MemberAccount>()
                    .SetColumns(x => new MemberAccount { Balance = x.Balance + amount, UpdatedAt = now })
                    .Where(x => x.UserId == userId && (amount > 0 || x.Balance >= -amount))
                    .ExecuteCommandAsync();
                if (affected == 0) throw new UserFriendlyException("账户余额不足。");
            }
            else
            {
                var pointsAmount = (long)input.Amount;
                var affected = await db.Updateable<MemberAccount>()
                    .SetColumns(x => new MemberAccount { Points = x.Points + pointsAmount, UpdatedAt = now })
                    .Where(x => x.UserId == userId && (pointsAmount > 0 || x.Points >= -pointsAmount))
                    .ExecuteCommandAsync();
                if (affected == 0) throw new UserFriendlyException("账户积分不足。");
            }

            var updated = await db.Queryable<MemberAccount>().Where(x => x.UserId == userId).FirstAsync();
            var balanceAfter = assetType == MemberAssetTypes.Balance ? updated.Balance : updated.Points;
            await db.Insertable(new MemberAccountFlow
            {
                Id = IdGenerator.New(),
                UserId = userId,
                AssetType = assetType,
                ChangeAmount = input.Amount,
                BalanceAfter = balanceAfter,
                BizType = MemberAccountBizTypes.Admin,
                Remark = string.IsNullOrWhiteSpace(input.Remark) ? "管理员调整" : input.Remark.Trim(),
                CreatedAt = now
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task AdjustGrowthAsync(Guid userId, AdjustMemberGrowthInput input)
    {
        if (input.DeltaExperience == 0) throw new UserFriendlyException("经验值调整不能为 0。");
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId)) throw new UserFriendlyException("用户不存在。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var profile = await db.Queryable<MemberProfile>().Where(x => x.UserId == userId).FirstAsync();
            if (profile == null)
            {
                if (input.DeltaExperience < 0) throw new UserFriendlyException("经验值不足。");
                await db.Insertable(new MemberProfile
                {
                    UserId = userId,
                    Level = MemberLevels.Normal,
                    Experience = input.DeltaExperience,
                    GrowthLevel = MemberGrowthRules.GetLevel(input.DeltaExperience),
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                var newExperience = profile.Experience + input.DeltaExperience;
                if (newExperience < 0) throw new UserFriendlyException("经验值不足。");
                await db.Updateable<MemberProfile>()
                    .SetColumns(x => new MemberProfile
                    {
                        Experience = newExperience,
                        GrowthLevel = MemberGrowthRules.GetLevel(newExperience),
                        UpdatedAt = now
                    })
                    .Where(x => x.UserId == userId)
                    .ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
