using Hui.Core.Member.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Member.Admin;

public sealed class MemberAdminService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<MemberAdminDto>> GetListAsync(MemberAdminQuery input)
    {
        var now = DateTime.UtcNow;
        var query = db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .LeftJoin<MemberProfile>((user, info, member) => user.Id == member.UserId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (user, info, member) =>
                user.Account.Contains(input.Keyword!) || user.LoginName.Contains(input.Keyword!) || info.Nickname!.Contains(input.Keyword!))
            .WhereIF(input.Level == MemberLevels.Super, (user, info, member) =>
                member.Level == MemberLevels.Super && (!member.SuperExpiresAt.HasValue || member.SuperExpiresAt > now))
            .WhereIF(input.Level == MemberLevels.Normal, (user, info, member) =>
                SqlFunc.IsNull(member.Level, MemberLevels.Normal) != MemberLevels.Super ||
                (member.SuperExpiresAt.HasValue && member.SuperExpiresAt <= now))
            .OrderBy((user, info, member) => user.CreatedAt, OrderByType.Desc)
            .Select((user, info, member) => new MemberAdminDto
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
                GrowthLevel = member.GrowthLevel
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
}
