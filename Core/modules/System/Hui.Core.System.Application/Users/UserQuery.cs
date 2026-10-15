using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;

namespace Hui.Core.System.Users;

internal static class UserQuery
{
    public static async Task FillReferencesAsync(ISqlSugarClient db, IReadOnlyList<UserDto> items,
        bool includeRoles = true, bool includeOrgs = true, CancellationToken cancellationToken = default)
    {
        if (items.Count == 0) return;
        var userIds = items.Select(x => x.Id).ToList();
        if (includeRoles)
        {
            var roles = await db.Queryable<SUserRole, SRole>((userRole, role) => new object[]
                { JoinType.Inner, userRole.RoleId == role.Id })
                .Where((userRole, role) => userIds.Contains(userRole.UserId))
                .Select((userRole, role) => new { userRole.UserId, role.Name }).ToListAsync(cancellationToken);
            var roleMap = roles.GroupBy(x => x.UserId).ToDictionary(x => x.Key,
                x => x.Select(v => v.Name).Distinct().OrderBy(v => v, StringComparer.Ordinal).ToList());
            foreach (var item in items) item.RoleNames = roleMap.GetValueOrDefault(item.Id) ?? [];
        }
        if (includeOrgs)
        {
            var orgs = await db.Queryable<SUserOrg, SOrg>((userOrg, org) => new object[]
                { JoinType.Inner, userOrg.OrgId == org.Id })
                .Where((userOrg, org) => userIds.Contains(userOrg.UserId))
                .Select((userOrg, org) => new { userOrg.UserId, org.Name }).ToListAsync(cancellationToken);
            var orgMap = orgs.GroupBy(x => x.UserId).ToDictionary(x => x.Key,
                x => x.Select(v => v.Name).Distinct().OrderBy(v => v, StringComparer.Ordinal).ToList());
            foreach (var item in items) item.OrgNames = orgMap.GetValueOrDefault(item.Id) ?? [];
        }
    }

    public static ISugarQueryable<UserDto> Build(ISqlSugarClient db, string? keyword, short? state,
        string? sortBy, bool sortDescending)
    {
        keyword = keyword?.Trim();
        if (keyword?.Length > 200) throw new UserFriendlyException("查询关键词不能超过200个字符。");
        if (state.HasValue && state is not (0 or 1 or 2)) throw new UserFriendlyException("请选择启用、停用或已注销状态。");
        var query = db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (user, info) =>
                user.Account.Contains(keyword!) || user.LoginName.Contains(keyword!) ||
                info.Name!.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .WhereIF(state.HasValue, (user, info) => user.State == state);
        var direction = sortDescending ? OrderByType.Desc : OrderByType.Asc;
        query = sortBy switch
        {
            null or "" => query.OrderBy((user, info) => user.CreatedAt, OrderByType.Desc),
            "account" => query.OrderBy((user, info) => user.Account, direction),
            "loginName" => query.OrderBy((user, info) => user.LoginName, direction),
            "name" => query.OrderBy((user, info) => info.Name, direction),
            "state" => query.OrderBy((user, info) => user.State, direction),
            "lastLoginAt" => query.OrderBy((user, info) => user.LastLoginAt, direction),
            _ => throw new UserFriendlyException("当前用户列表不支持该排序字段。")
        };
        return query.OrderBy((user, info) => user.Id, OrderByType.Desc)
            .Select((user, info) => new UserDto
            {
                Id = user.Id, Account = user.Account, LoginName = user.LoginName, State = user.State,
                Name = info.Name, Nickname = info.Nickname, Avatar = info.Avatar,
                LastLoginAt = user.LastLoginAt, Remark = user.Remark
            });
    }
}
