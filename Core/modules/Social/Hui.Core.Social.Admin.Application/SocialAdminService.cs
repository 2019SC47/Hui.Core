using Hui.Core;
using Hui.Core.Paging;
using Hui.Core.Social.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Social.Admin;

public sealed class SocialAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<SocialAdminFriendDto>> GetFriendsAsync(SocialAdminFriendQuery input)
    {
        var query = db.Queryable<SocialFriend>()
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var userIds = rows.SelectMany(x => new[] { x.UserId, x.FriendId }).Distinct().ToList();
        var users = userIds.Count == 0
            ? []
            : await db.Queryable<SUser>()
                .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
                .Where((user, info) => userIds.Contains(user.Id))
                .Select((user, info) => new { user.Id, user.LoginName, user.Account, info.Name, info.Nickname })
                .ToListAsync();
        var names = users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));

        var items = rows.Select(x => new SocialAdminFriendDto
        {
            UserId = x.UserId,
            FriendId = x.FriendId,
            UserName = names.GetValueOrDefault(x.UserId),
            FriendName = names.GetValueOrDefault(x.FriendId),
            Remark = x.Remark,
            GroupId = x.GroupId,
            CreatedAt = x.CreatedAt
        }).ToList();
        return new PageResult<SocialAdminFriendDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SocialAdminRequestDto>> GetRequestsAsync(SocialAdminRequestQuery input)
    {
        var query = db.Queryable<SocialFriendRequest>()
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .WhereIF(input.UserId.HasValue, x => x.FromUserId == input.UserId || x.ToUserId == input.UserId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc);

        RefAsync<int> total = 0;
        var rows = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var userIds = rows.SelectMany(x => new[] { x.FromUserId, x.ToUserId }).Distinct().ToList();
        var users = userIds.Count == 0
            ? []
            : await db.Queryable<SUser>()
                .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
                .Where((user, info) => userIds.Contains(user.Id))
                .Select((user, info) => new { user.Id, user.LoginName, user.Account, info.Name, info.Nickname })
                .ToListAsync();
        var names = users.ToDictionary(
            x => x.Id,
            x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));

        var items = rows.Select(x => new SocialAdminRequestDto
        {
            Id = x.Id,
            FromUserId = x.FromUserId,
            ToUserId = x.ToUserId,
            FromUserName = names.GetValueOrDefault(x.FromUserId),
            ToUserName = names.GetValueOrDefault(x.ToUserId),
            Message = x.Message,
            Status = x.Status,
            CreatedAt = x.CreatedAt,
            HandledAt = x.HandledAt
        }).ToList();
        return new PageResult<SocialAdminRequestDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task DeleteFriendPairAsync(Guid userId, Guid friendId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<SocialFriend>().Where(x =>
                (x.UserId == userId && x.FriendId == friendId) ||
                (x.UserId == friendId && x.FriendId == userId)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
