using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Social.Entities;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Social.Friends;

public sealed class SocialService(ISqlSugarClient db, IUnitOfWork unitOfWork, NotificationService notificationService) : ITransientDependency
{
    public async Task<PageResult<SocialUserDto>> SearchUsersAsync(SocialUserQuery input, Guid userId)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => user.State == 1 && user.Id != userId)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (user, info) =>
                user.Account.Contains(keyword!) || user.LoginName.Contains(keyword!) ||
                info.Name!.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((user, info) => user.Account)
            .Select((user, info) => new SocialUserDto
            {
                UserId = user.Id,
                Account = user.Account,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                IsFriend = SqlFunc.Subqueryable<SocialFriend>()
                    .Where(friend => friend.UserId == userId && friend.FriendId == user.Id)
                    .Any(),
                HasPendingRequestFromMe = SqlFunc.Subqueryable<SocialFriendRequest>()
                    .Where(request => request.FromUserId == userId && request.ToUserId == user.Id && request.Status == FriendRequestStatus.Pending)
                    .Any(),
                HasPendingRequestToMe = SqlFunc.Subqueryable<SocialFriendRequest>()
                    .Where(request => request.FromUserId == user.Id && request.ToUserId == userId && request.Status == FriendRequestStatus.Pending)
                    .Any(),
                IsFollowing = SqlFunc.Subqueryable<SocialFollow>()
                    .Where(follow => follow.FollowerUserId == userId && follow.FollowingUserId == user.Id)
                    .Any(),
                IsFollowedBy = SqlFunc.Subqueryable<SocialFollow>()
                    .Where(follow => follow.FollowerUserId == user.Id && follow.FollowingUserId == userId)
                    .Any()
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SocialUserDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<List<FriendDto>> GetFriendsAsync(Guid userId, Guid? groupId)
    {
        return db.Queryable<SocialFriend>()
            .InnerJoin<SUser>((friend, user) => friend.FriendId == user.Id)
            .LeftJoin<SUserInfo>((friend, user, info) => user.Id == info.UserId)
            .Where((friend, user, info) => friend.UserId == userId)
            .WhereIF(groupId.HasValue, (friend, user, info) => friend.GroupId == groupId)
            .OrderBy((friend, user, info) => friend.Remark)
            .OrderBy((friend, user, info) => info.Nickname)
            .Select((friend, user, info) => new FriendDto
            {
                UserId = user.Id,
                Account = user.Account,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                IsFriend = true,
                Remark = friend.Remark,
                GroupId = friend.GroupId,
                CreatedAt = friend.CreatedAt
            })
            .ToListAsync();
    }

    public async Task<PageResult<FriendDto>> GetFriendsPageAsync(Guid userId, FriendPageQuery input)
    {
        var query = db.Queryable<SocialFriend>()
            .InnerJoin<SUser>((friend, user) => friend.FriendId == user.Id)
            .LeftJoin<SUserInfo>((friend, user, info) => user.Id == info.UserId)
            .Where((friend, user, info) => friend.UserId == userId)
            .WhereIF(input.GroupId.HasValue && !input.Ungrouped, (friend, user, info) => friend.GroupId == input.GroupId)
            .WhereIF(input.Ungrouped, (friend, user, info) => friend.GroupId == null)
            .OrderBy((friend, user, info) => friend.Remark)
            .OrderBy((friend, user, info) => info.Nickname)
            .Select((friend, user, info) => new FriendDto
            {
                UserId = user.Id,
                Account = user.Account,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                IsFriend = true,
                Remark = friend.Remark,
                GroupId = friend.GroupId,
                CreatedAt = friend.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<FriendDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<FriendStateDto> GetFriendStateAsync(Guid targetUserId, Guid userId)
    {
        var isFriend = await db.Queryable<SocialFriend>()
            .AnyAsync(x => x.UserId == userId && x.FriendId == targetUserId);
        var pendingRequest = await db.Queryable<SocialFriendRequest>()
            .Where(x => x.Status == FriendRequestStatus.Pending &&
                        ((x.FromUserId == userId && x.ToUserId == targetUserId) ||
                         (x.FromUserId == targetUserId && x.ToUserId == userId)))
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new { x.Id, x.FromUserId })
            .FirstAsync();
        return new FriendStateDto
        {
            UserId = targetUserId,
            IsFriend = isFriend,
            PendingRequestId = pendingRequest?.Id,
            HasPendingRequestFromMe = pendingRequest?.FromUserId == userId,
            HasPendingRequestToMe = pendingRequest?.FromUserId == targetUserId
        };
    }

    public Task<List<FriendRequestDto>> GetReceivedRequestsAsync(Guid userId) => GetRequestsAsync(userId, true);

    public Task<List<FriendRequestDto>> GetSentRequestsAsync(Guid userId) => GetRequestsAsync(userId, false);

    public async Task<Guid> SendRequestAsync(SendFriendRequestInput input, Guid userId)
    {
        if (input.ToUserId == userId)
        {
            throw new UserFriendlyException("不能添加自己为好友。");
        }
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == input.ToUserId && x.State == 1))
        {
            throw new UserFriendlyException("用户不存在或已禁用。");
        }
        if (await IsBlockedBetweenAsync(userId, input.ToUserId))
        {
            throw new UserFriendlyException("双方存在拉黑关系，不能发送好友申请。");
        }
        if (await db.Queryable<SocialFriend>().AnyAsync(x => x.UserId == userId && x.FriendId == input.ToUserId))
        {
            throw new UserFriendlyException("对方已经是你的好友。");
        }
        if (await db.Queryable<SocialFriendRequest>().AnyAsync(x =>
            x.Status == FriendRequestStatus.Pending &&
            ((x.FromUserId == userId && x.ToUserId == input.ToUserId) ||
             (x.FromUserId == input.ToUserId && x.ToUserId == userId))))
        {
            throw new UserFriendlyException("双方已有待处理的好友申请。");
        }

        var id = IdGenerator.New();
        await db.Insertable(new SocialFriendRequest
        {
            Id = id,
            FromUserId = userId,
            ToUserId = input.ToUserId,
            Message = string.IsNullOrWhiteSpace(input.Message) ? null : input.Message.Trim(),
            Status = FriendRequestStatus.Pending,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        await notificationService.CreateAsync(new CreateNotificationInput
        {
            UserId = input.ToUserId,
            ActorUserId = userId,
            Type = NotificationTypes.FriendRequest,
            Title = "收到新的好友申请",
            BizType = NotificationBizTypes.FriendRequest,
            BizId = id
        });
        return id;
    }

    public Task AcceptRequestAsync(Guid requestId, Guid userId) => HandleRequestAsync(requestId, userId, true);

    public Task RejectRequestAsync(Guid requestId, Guid userId) => HandleRequestAsync(requestId, userId, false);

    public async Task CancelSentRequestAsync(Guid requestId, Guid userId)
    {
        var affected = await db.Updateable<SocialFriendRequest>()
            .SetColumns(x => new SocialFriendRequest
            {
                Status = FriendRequestStatus.Canceled,
                HandledAt = DateTime.UtcNow
            })
            .Where(x => x.Id == requestId && x.FromUserId == userId && x.Status == FriendRequestStatus.Pending)
            .ExecuteCommandAsync();
        if (affected == 0)
        {
            throw new UserFriendlyException("好友申请不存在、已处理或无权撤回。");
        }
    }

    public async Task UpdateFriendAsync(Guid friendId, UpdateFriendInput input, Guid userId)
    {
        if (input.GroupId.HasValue &&
            !await db.Queryable<SocialContactGroup>().AnyAsync(x => x.Id == input.GroupId.Value && x.UserId == userId))
        {
            throw new UserFriendlyException("联系人分组不存在。");
        }

        var affected = await db.Updateable<SocialFriend>()
            .SetColumns(x => new SocialFriend
            {
                Remark = string.IsNullOrWhiteSpace(input.Remark) ? null : input.Remark.Trim(),
                GroupId = input.GroupId
            })
            .Where(x => x.UserId == userId && x.FriendId == friendId)
            .ExecuteCommandAsync();
        if (affected == 0)
        {
            throw new UserFriendlyException("好友关系不存在。");
        }
    }

    public async Task DeleteFriendAsync(Guid friendId, Guid userId)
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

    public Task<List<ContactGroupDto>> GetGroupsAsync(Guid userId) => db.Queryable<SocialContactGroup>()
        .Where(x => x.UserId == userId)
        .OrderBy(x => x.Sort)
        .OrderBy(x => x.Name)
        .Select(x => new ContactGroupDto
        {
            Id = x.Id,
            Name = x.Name,
            Sort = x.Sort,
            FriendCount = SqlFunc.Subqueryable<SocialFriend>()
                .Where(friend => friend.UserId == userId && friend.GroupId == x.Id)
                .Count()
        })
        .ToListAsync();

    public async Task<ContactGroupSummaryDto> GetGroupSummaryAsync(Guid userId)
    {
        return new ContactGroupSummaryDto
        {
            Groups = await GetGroupsAsync(userId),
            UngroupedCount = await db.Queryable<SocialFriend>()
                .CountAsync(x => x.UserId == userId && x.GroupId == null)
        };
    }

    public async Task<Guid> SaveGroupAsync(SaveContactGroupInput input, Guid userId)
    {
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new UserFriendlyException("分组名称不能为空。");
        }
        if (await db.Queryable<SocialContactGroup>()
                .Where(x => x.UserId == userId && x.Name == name)
                .WhereIF(input.Id.HasValue, x => x.Id != input.Id!.Value)
                .AnyAsync())
        {
            throw new UserFriendlyException("分组名称已存在。");
        }

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            var update = db.Updateable<SocialContactGroup>()
                .SetColumns(x => new SocialContactGroup { Name = name, UpdatedAt = now });
            if (input.Sort.HasValue)
            {
                update = update.SetColumns(x => new SocialContactGroup { Sort = input.Sort.Value });
            }
            var affected = await update
                .Where(x => x.Id == input.Id.Value && x.UserId == userId)
                .ExecuteCommandAsync();
            if (affected == 0)
            {
                throw new UserFriendlyException("联系人分组不存在。");
            }
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new SocialContactGroup
        {
            Id = id,
            UserId = userId,
            Name = name,
            Sort = input.Sort ?? 0,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteGroupAsync(Guid id, Guid userId)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<SocialFriend>()
                .SetColumns(x => x.GroupId == null)
                .Where(x => x.UserId == userId && x.GroupId == id)
                .ExecuteCommandAsync();
            await db.Deleteable<SocialContactGroup>().Where(x => x.Id == id && x.UserId == userId).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<List<BlockedUserDto>> GetBlocksAsync(Guid userId) => db.Queryable<SocialBlock>()
        .InnerJoin<SUser>((block, user) => block.BlockedUserId == user.Id)
        .LeftJoin<SUserInfo>((block, user, info) => user.Id == info.UserId)
        .Where((block, user, info) => block.UserId == userId)
        .OrderBy((block, user, info) => block.CreatedAt, OrderByType.Desc)
        .Select((block, user, info) => new BlockedUserDto
        {
            UserId = user.Id,
            Account = user.Account,
            Nickname = info.Nickname,
            Avatar = info.Avatar,
            CreatedAt = block.CreatedAt
        })
        .ToListAsync();

    public async Task<PageResult<BlockedUserDto>> GetBlocksPageAsync(Guid userId, BlockPageQuery input)
    {
        var query = db.Queryable<SocialBlock>()
            .InnerJoin<SUser>((block, user) => block.BlockedUserId == user.Id)
            .LeftJoin<SUserInfo>((block, user, info) => user.Id == info.UserId)
            .Where((block, user, info) => block.UserId == userId)
            .OrderBy((block, user, info) => block.CreatedAt, OrderByType.Desc)
            .Select((block, user, info) => new BlockedUserDto
            {
                UserId = user.Id,
                Account = user.Account,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                CreatedAt = block.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<BlockedUserDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task BlockAsync(Guid blockedUserId, Guid userId)
    {
        if (blockedUserId == userId)
        {
            throw new UserFriendlyException("不能拉黑自己。");
        }
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == blockedUserId && x.State == 1))
        {
            throw new UserFriendlyException("用户不存在或已禁用。");
        }
        if (await db.Queryable<SocialBlock>().AnyAsync(x => x.UserId == userId && x.BlockedUserId == blockedUserId))
        {
            return;
        }

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(new SocialBlock
            {
                UserId = userId,
                BlockedUserId = blockedUserId,
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await db.Deleteable<SocialFriendRequest>().Where(x =>
                x.Status == FriendRequestStatus.Pending &&
                ((x.FromUserId == userId && x.ToUserId == blockedUserId) ||
                 (x.FromUserId == blockedUserId && x.ToUserId == userId))).ExecuteCommandAsync();
            await db.Deleteable<SocialFollow>().Where(x =>
                (x.FollowerUserId == userId && x.FollowingUserId == blockedUserId) ||
                (x.FollowerUserId == blockedUserId && x.FollowingUserId == userId)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task UnblockAsync(Guid blockedUserId, Guid userId) => db.Deleteable<SocialBlock>()
        .Where(x => x.UserId == userId && x.BlockedUserId == blockedUserId)
        .ExecuteCommandAsync();

    public async Task FollowAsync(Guid followingUserId, Guid userId)
    {
        if (followingUserId == userId)
        {
            throw new UserFriendlyException("不能关注自己。");
        }
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == followingUserId && x.State == 1))
        {
            throw new UserFriendlyException("用户不存在或已禁用。");
        }
        if (await IsBlockedBetweenAsync(userId, followingUserId))
        {
            throw new UserFriendlyException("双方存在拉黑关系，不能关注。");
        }
        if (await db.Queryable<SocialFollow>().AnyAsync(x =>
                x.FollowerUserId == userId && x.FollowingUserId == followingUserId))
        {
            return;
        }

        await db.Insertable(new SocialFollow
        {
            Id = IdGenerator.New(),
            FollowerUserId = userId,
            FollowingUserId = followingUserId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        await notificationService.CreateAsync(new CreateNotificationInput
        {
            UserId = followingUserId,
            ActorUserId = userId,
            Type = NotificationTypes.Follow,
            Title = "有人关注了你",
            BizType = NotificationBizTypes.User,
            BizId = userId
        });
    }

    public Task UnfollowAsync(Guid followingUserId, Guid userId) => db.Deleteable<SocialFollow>()
        .Where(x => x.FollowerUserId == userId && x.FollowingUserId == followingUserId)
        .ExecuteCommandAsync();

    public async Task<PageResult<FollowUserDto>> GetFollowingAsync(Guid userId, FollowUserQuery input, Guid? viewerId = null)
    {
        var query = db.Queryable<SocialFollow>()
            .InnerJoin<SUser>((follow, user) => follow.FollowingUserId == user.Id)
            .LeftJoin<SUserInfo>((follow, user, info) => user.Id == info.UserId)
            .Where((follow, user, info) => follow.FollowerUserId == userId && user.State == 1)
            .OrderBy((follow, user, info) => follow.CreatedAt, OrderByType.Desc)
            .OrderBy((follow, user, info) => follow.Id, OrderByType.Desc)
            .Select((follow, user, info) => new FollowUserDto
            {
                UserId = user.Id,
                Account = user.Account,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                FollowedAt = follow.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillFollowRelationsAsync(items, viewerId);
        return new PageResult<FollowUserDto>(items, total, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<FollowUserDto>> GetFollowersAsync(Guid userId, FollowUserQuery input, Guid? viewerId = null)
    {
        var query = db.Queryable<SocialFollow>()
            .InnerJoin<SUser>((follow, user) => follow.FollowerUserId == user.Id)
            .LeftJoin<SUserInfo>((follow, user, info) => user.Id == info.UserId)
            .Where((follow, user, info) => follow.FollowingUserId == userId && user.State == 1)
            .OrderBy((follow, user, info) => follow.CreatedAt, OrderByType.Desc)
            .OrderBy((follow, user, info) => follow.Id, OrderByType.Desc)
            .Select((follow, user, info) => new FollowUserDto
            {
                UserId = user.Id,
                Account = user.Account,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                FollowedAt = follow.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillFollowRelationsAsync(items, viewerId);
        return new PageResult<FollowUserDto>(items, total, input.PageIndex, input.PageSize);
    }

    private async Task FillFollowRelationsAsync(List<FollowUserDto> items, Guid? viewerId)
    {
        if (!viewerId.HasValue || items.Count == 0) return;

        var targetIds = items.Select(x => x.UserId).Distinct().ToList();
        var relations = await db.Queryable<SocialFollow>()
            .Where(x =>
                (x.FollowerUserId == viewerId.Value && targetIds.Contains(x.FollowingUserId)) ||
                (x.FollowingUserId == viewerId.Value && targetIds.Contains(x.FollowerUserId)))
            .Select(x => new { x.FollowerUserId, x.FollowingUserId })
            .ToListAsync();

        var following = relations
            .Where(x => x.FollowerUserId == viewerId.Value)
            .Select(x => x.FollowingUserId)
            .ToHashSet();
        var followedBy = relations
            .Where(x => x.FollowingUserId == viewerId.Value)
            .Select(x => x.FollowerUserId)
            .ToHashSet();

        foreach (var item in items)
        {
            item.IsFollowing = following.Contains(item.UserId);
            item.IsFollowedBy = followedBy.Contains(item.UserId);
        }
    }

    public async Task<FollowStatsDto> GetFollowStatsAsync(Guid userId)
    {
        var followingCount = await db.Queryable<SocialFollow>().CountAsync(x => x.FollowerUserId == userId);
        var followerCount = await db.Queryable<SocialFollow>().CountAsync(x => x.FollowingUserId == userId);
        return new FollowStatsDto
        {
            UserId = userId,
            FollowingCount = followingCount,
            FollowerCount = followerCount
        };
    }

    public async Task<FollowStateDto> GetFollowStateAsync(Guid targetUserId, Guid userId)
    {
        return new FollowStateDto
        {
            UserId = targetUserId,
            IsFollowing = await db.Queryable<SocialFollow>()
                .AnyAsync(x => x.FollowerUserId == userId && x.FollowingUserId == targetUserId),
            IsFollowedBy = await db.Queryable<SocialFollow>()
                .AnyAsync(x => x.FollowerUserId == targetUserId && x.FollowingUserId == userId)
        };
    }

    private async Task HandleRequestAsync(Guid requestId, Guid userId, bool accept)
    {
        var request = await db.Queryable<SocialFriendRequest>()
            .Where(x => x.Id == requestId && x.ToUserId == userId && x.Status == FriendRequestStatus.Pending)
            .FirstAsync();
        if (request == null)
        {
            throw new UserFriendlyException("好友申请不存在或已处理。");
        }
        if (accept && await IsBlockedBetweenAsync(request.FromUserId, request.ToUserId))
        {
            throw new UserFriendlyException("双方存在拉黑关系，不能接受好友申请。");
        }

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<SocialFriendRequest>()
                .SetColumns(x => new SocialFriendRequest
                {
                    Status = accept ? FriendRequestStatus.Accepted : FriendRequestStatus.Rejected,
                    HandledAt = now
                })
                .Where(x => x.Id == requestId && x.Status == FriendRequestStatus.Pending)
                .ExecuteCommandAsync();

            if (accept)
            {
                if (!await db.Queryable<SocialFriend>().AnyAsync(x => x.UserId == request.FromUserId && x.FriendId == request.ToUserId))
                {
                    await db.Insertable(new SocialFriend { UserId = request.FromUserId, FriendId = request.ToUserId, CreatedAt = now }).ExecuteCommandAsync();
                }
                if (!await db.Queryable<SocialFriend>().AnyAsync(x => x.UserId == request.ToUserId && x.FriendId == request.FromUserId))
                {
                    await db.Insertable(new SocialFriend { UserId = request.ToUserId, FriendId = request.FromUserId, CreatedAt = now }).ExecuteCommandAsync();
                }
                await notificationService.CreateAsync(new CreateNotificationInput
                {
                    UserId = request.FromUserId,
                    ActorUserId = request.ToUserId,
                    Type = NotificationTypes.FriendRequest,
                    Title = "好友申请已通过",
                    BizType = NotificationBizTypes.FriendRequest,
                    BizId = request.Id
                });
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private Task<List<FriendRequestDto>> GetRequestsAsync(Guid userId, bool received)
    {
        return db.Queryable<SocialFriendRequest>()
            .InnerJoin<SUser>((request, user) => (received ? request.FromUserId : request.ToUserId) == user.Id)
            .LeftJoin<SUserInfo>((request, user, info) => user.Id == info.UserId)
            .Where((request, user, info) => received ? request.ToUserId == userId : request.FromUserId == userId)
            .OrderBy((request, user, info) => request.CreatedAt, OrderByType.Desc)
            .Select((request, user, info) => new FriendRequestDto
            {
                Id = request.Id,
                UserId = user.Id,
                Account = user.Account,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                Message = request.Message,
                Status = request.Status,
                CreatedAt = request.CreatedAt,
                HandledAt = request.HandledAt
            })
            .ToListAsync();
    }

    private Task<bool> IsBlockedBetweenAsync(Guid userId, Guid otherUserId) => db.Queryable<SocialBlock>().AnyAsync(x =>
        (x.UserId == userId && x.BlockedUserId == otherUserId) ||
        (x.UserId == otherUserId && x.BlockedUserId == userId));
}
