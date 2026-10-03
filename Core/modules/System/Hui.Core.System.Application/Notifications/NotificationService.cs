using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Notifications;

public sealed class NotificationService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<AdminNotificationDto>> GetAdminListAsync(AdminNotificationQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var pointQuery = db.Queryable<SNotification, SUser, SUserInfo>((notification, user, info) => new object[]
            {
                JoinType.Inner, notification.UserId == user.Id,
                JoinType.Left, user.Id == info.UserId
            })
            .Where((notification, user, info) => notification.Type == NotificationTypes.System)
            .WhereIF(input.UserId.HasValue, (notification, user, info) => notification.UserId == input.UserId)
            .WhereIF(input.From.HasValue, (notification, user, info) => notification.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, (notification, user, info) => notification.CreatedAt <= input.To)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (notification, user, info) =>
                notification.Title.Contains(keyword!) || notification.Content!.Contains(keyword!) ||
                user.Account.Contains(keyword!) || info.Nickname!.Contains(keyword!))
            .OrderBy((notification, user, info) => notification.CreatedAt, OrderByType.Desc)
            .Select((notification, user, info) => new AdminNotificationDto
            {
                Id = notification.Id,
                UserId = notification.UserId,
                UserName = info.Nickname ?? info.Name ?? user.Account,
                IsBroadcast = false,
                Title = notification.Title,
                Content = notification.Content,
                IsRead = notification.IsRead,
                ReadAt = notification.ReadAt,
                CreatedAt = notification.CreatedAt
            });

        var visibleBroadcastIds = input.UserId.HasValue
            ? await GetVisibleBroadcastIdsAsync(input.UserId.Value)
            : null;
        var broadcastQuery = db.Queryable<SNotificationBroadcast>()
            .Where(x => x.Type == NotificationTypes.System)
            .WhereIF(input.UserId.HasValue, x => visibleBroadcastIds!.Contains(x.Id))
            .WhereIF(input.From.HasValue, x => x.CreatedAt >= input.From)
            .WhereIF(input.To.HasValue, x => x.CreatedAt <= input.To)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.Title.Contains(keyword!) || x.Content!.Contains(keyword!));

        var pointTotal = await pointQuery.CountAsync();
        var broadcastTotal = input.UserId.HasValue && visibleBroadcastIds!.Count == 0
            ? 0
            : await broadcastQuery.CountAsync();
        var take = input.PageIndex * input.PageSize;
        var pointItems = await pointQuery.OrderBy(x => x.CreatedAt, OrderByType.Desc).Take(take).ToListAsync();
        var broadcastRows = broadcastTotal == 0
            ? []
            : await broadcastQuery.OrderBy(x => x.CreatedAt, OrderByType.Desc).Take(take).ToListAsync();
        var broadcastIds = broadcastRows.Select(x => x.Id).ToList();
        var allBroadcastIds = broadcastIds.Count == 0
            ? []
            : await db.Queryable<SNotificationBroadcastTarget>()
                .Where(x => broadcastIds.Contains(x.BroadcastId) &&
                    x.TargetType == NotificationBroadcastTargetTypes.All)
                .Select(x => x.BroadcastId)
                .ToListAsync();
        var broadcastItems = broadcastRows.Select(x => new AdminNotificationDto
        {
            Id = x.Id,
            UserId = null,
            UserName = allBroadcastIds.Contains(x.Id) ? "全体广播" : "范围广播",
            IsBroadcast = true,
            Title = x.Title,
            Content = x.Content,
            IsRead = false,
            CreatedAt = x.CreatedAt
        });
        var skip = (input.PageIndex - 1) * input.PageSize;
        var items = pointItems.Concat(broadcastItems)
            .OrderByDescending(x => x.CreatedAt)
            .ThenByDescending(x => x.Id)
            .Skip(skip)
            .Take(input.PageSize)
            .ToList();
        return new PageResult<AdminNotificationDto>(items, pointTotal + broadcastTotal, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<NotificationDto>> GetListAsync(NotificationQuery input, Guid userId)
    {
        var pointQuery = db.Queryable<SNotification>()
            .Where(x => x.UserId == userId)
            .WhereIF(input.IsRead.HasValue, x => x.IsRead == input.IsRead)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Type), x => x.Type == input.Type)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new NotificationDto
            {
                Id = x.Id,
                IsBroadcast = false,
                ActorUserId = x.ActorUserId,
                Type = x.Type,
                Title = x.Title,
                Content = x.Content,
                BizType = x.BizType,
                BizId = x.BizId,
                IsRead = x.IsRead,
                ReadAt = x.ReadAt,
                CreatedAt = x.CreatedAt
            });

        var broadcastQuery = await BuildVisibleBroadcastQueryAsync(userId);
        broadcastQuery = broadcastQuery
            .WhereIF(!string.IsNullOrWhiteSpace(input.Type), x => x.Type == input.Type)
            .Where(x => !SqlFunc.Subqueryable<SNotificationBroadcastState>()
                .Where(state => state.BroadcastId == x.Id && state.UserId == userId && state.DeletedAt != null)
                .Any());
        if (input.IsRead == true)
        {
            broadcastQuery = broadcastQuery.Where(x => SqlFunc.Subqueryable<SNotificationBroadcastState>()
                .Where(state => state.BroadcastId == x.Id && state.UserId == userId && state.ReadAt != null && state.DeletedAt == null)
                .Any());
        }
        else if (input.IsRead == false)
        {
            broadcastQuery = broadcastQuery.Where(x => !SqlFunc.Subqueryable<SNotificationBroadcastState>()
                .Where(state => state.BroadcastId == x.Id && state.UserId == userId && state.ReadAt != null)
                .Any());
        }

        var pointTotal = await pointQuery.CountAsync();
        var broadcastTotal = await broadcastQuery.CountAsync();
        var take = input.PageIndex * input.PageSize;
        var pointItems = await pointQuery.OrderBy(x => x.CreatedAt, OrderByType.Desc).Take(take).ToListAsync();
        var broadcastRows = broadcastTotal == 0
            ? []
            : await broadcastQuery.OrderBy(x => x.CreatedAt, OrderByType.Desc).Take(take).ToListAsync();
        var broadcastIds = broadcastRows.Select(x => x.Id).ToList();
        var states = broadcastIds.Count == 0
            ? []
            : await db.Queryable<SNotificationBroadcastState>()
                .Where(x => x.UserId == userId && broadcastIds.Contains(x.BroadcastId))
                .ToListAsync();
        var stateMap = states.ToDictionary(x => x.BroadcastId);
        var broadcastItems = broadcastRows.Select(x =>
        {
            stateMap.TryGetValue(x.Id, out var state);
            return new NotificationDto
            {
                Id = x.Id,
                IsBroadcast = true,
                ActorUserId = x.ActorUserId,
                Type = x.Type,
                Title = x.Title,
                Content = x.Content,
                BizType = x.BizType,
                BizId = x.BizId,
                IsRead = state?.ReadAt != null,
                ReadAt = state?.ReadAt,
                CreatedAt = x.CreatedAt
            };
        });
        var skip = (input.PageIndex - 1) * input.PageSize;
        var items = pointItems.Concat(broadcastItems)
            .OrderByDescending(x => x.CreatedAt)
            .ThenByDescending(x => x.Id)
            .Skip(skip)
            .Take(input.PageSize)
            .ToList();
        await FillActorsAsync(items);
        return new PageResult<NotificationDto>(items, pointTotal + broadcastTotal, input.PageIndex, input.PageSize);
    }

    private async Task FillActorsAsync(List<NotificationDto> items)
    {
        var actorIds = items
            .Where(x => x.ActorUserId.HasValue)
            .Select(x => x.ActorUserId!.Value)
            .Distinct()
            .ToList();
        if (actorIds.Count > 0)
        {
            var actors = await db.Queryable<SUser>()
                .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
                .Where((user, info) => actorIds.Contains(user.Id))
                .Select((user, info) => new
                {
                    user.Id,
                    Nickname = info.Nickname ?? info.Name ?? user.Account,
                    info.Avatar
                })
                .ToListAsync();
            var actorMap = actors.ToDictionary(x => x.Id);
            foreach (var item in items)
            {
                if (!item.ActorUserId.HasValue || !actorMap.TryGetValue(item.ActorUserId.Value, out var actor)) continue;
                item.ActorNickname = actor.Nickname;
                item.ActorAvatar = actor.Avatar;
            }
        }
    }

    public async Task<int> GetUnreadCountAsync(Guid userId)
    {
        var pointCount = await db.Queryable<SNotification>()
            .Where(x => x.UserId == userId && !x.IsRead)
            .CountAsync();
        var broadcastQuery = await BuildVisibleBroadcastQueryAsync(userId);
        var broadcastCount = await broadcastQuery
            .Where(x => !SqlFunc.Subqueryable<SNotificationBroadcastState>()
                .Where(state => state.BroadcastId == x.Id && state.UserId == userId &&
                    (state.ReadAt != null || state.DeletedAt != null))
                .Any())
            .CountAsync();
        return pointCount + broadcastCount;
    }

    public async Task<NotificationUnreadSummaryDto> GetUnreadSummaryAsync(Guid userId)
    {
        var pointRows = await db.Queryable<SNotification>()
            .Where(x => x.UserId == userId && !x.IsRead)
            .GroupBy(x => x.Type)
            .Select(x => new { Type = x.Type, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        var counts = pointRows.ToDictionary(x => x.Type, x => x.Count);
        var broadcastQuery = await BuildVisibleBroadcastQueryAsync(userId);
        var broadcastRows = await broadcastQuery
            .Where(x => !SqlFunc.Subqueryable<SNotificationBroadcastState>()
                .Where(state => state.BroadcastId == x.Id && state.UserId == userId &&
                    (state.ReadAt != null || state.DeletedAt != null))
                .Any())
            .GroupBy(x => x.Type)
            .Select(x => new { Type = x.Type, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        foreach (var row in broadcastRows)
        {
            counts[row.Type] = counts.GetValueOrDefault(row.Type) + row.Count;
        }
        return new NotificationUnreadSummaryDto
        {
            Total = counts.Values.Sum(),
            ByType = counts
        };
    }

    public async Task MarkReadAsync(Guid id, Guid userId)
    {
        var now = DateTime.UtcNow;
        var changed = await db.Updateable<SNotification>()
            .SetColumns(x => new SNotification { IsRead = true, ReadAt = now })
            .Where(x => x.Id == id && x.UserId == userId && !x.IsRead)
            .ExecuteCommandAsync();
        if (changed > 0) return;

        if (!await IsBroadcastVisibleAsync(id, userId)) return;
        var state = await db.Queryable<SNotificationBroadcastState>()
            .Where(x => x.BroadcastId == id && x.UserId == userId)
            .FirstAsync();
        if (state?.DeletedAt != null) return;
        if (state == null)
        {
            await db.Insertable(new SNotificationBroadcastState
            {
                BroadcastId = id,
                UserId = userId,
                ReadAt = now
            }).ExecuteCommandAsync();
        }
        else if (state.ReadAt == null)
        {
            await db.Updateable<SNotificationBroadcastState>()
                .SetColumns(x => new SNotificationBroadcastState { ReadAt = now })
                .Where(x => x.BroadcastId == id && x.UserId == userId && x.DeletedAt == null)
                .ExecuteCommandAsync();
        }
    }

    public async Task MarkAllReadAsync(Guid userId)
    {
        var now = DateTime.UtcNow;
        await db.Updateable<SNotification>()
            .SetColumns(x => new SNotification { IsRead = true, ReadAt = now })
            .Where(x => x.UserId == userId && !x.IsRead)
            .ExecuteCommandAsync();

        var visibleBroadcastIds = await GetVisibleBroadcastIdsAsync(userId);
        if (visibleBroadcastIds.Count == 0) return;
        await db.Updateable<SNotificationBroadcastState>()
            .SetColumns(x => new SNotificationBroadcastState { ReadAt = now })
            .Where(x => x.UserId == userId && visibleBroadcastIds.Contains(x.BroadcastId) &&
                x.ReadAt == null && x.DeletedAt == null)
            .ExecuteCommandAsync();
        var existingIds = await db.Queryable<SNotificationBroadcastState>()
            .Where(x => x.UserId == userId && visibleBroadcastIds.Contains(x.BroadcastId))
            .Select(x => x.BroadcastId)
            .ToListAsync();
        var missingIds = visibleBroadcastIds.Except(existingIds).ToList();
        if (missingIds.Count > 0)
        {
            await db.Insertable(missingIds.Select(id => new SNotificationBroadcastState
            {
                BroadcastId = id,
                UserId = userId,
                ReadAt = now
            }).ToList()).ExecuteCommandAsync();
        }
    }

    public async Task DeleteAsync(Guid id, Guid userId)
    {
        if (await db.Deleteable<SNotification>()
                .Where(x => x.Id == id && x.UserId == userId)
                .ExecuteCommandAsync() > 0)
            return;

        if (!await IsBroadcastVisibleAsync(id, userId)) return;
        var now = DateTime.UtcNow;
        var state = await db.Queryable<SNotificationBroadcastState>()
            .Where(x => x.BroadcastId == id && x.UserId == userId)
            .FirstAsync();
        if (state == null)
        {
            await db.Insertable(new SNotificationBroadcastState
            {
                BroadcastId = id,
                UserId = userId,
                DeletedAt = now
            }).ExecuteCommandAsync();
            return;
        }
        await db.Updateable<SNotificationBroadcastState>()
            .SetColumns(x => new SNotificationBroadcastState { DeletedAt = now })
            .Where(x => x.BroadcastId == id && x.UserId == userId && x.DeletedAt == null)
            .ExecuteCommandAsync();
    }

    public async Task ClearReadAsync(Guid userId)
    {
        await db.Deleteable<SNotification>()
            .Where(x => x.UserId == userId && x.IsRead)
            .ExecuteCommandAsync();
        var visibleBroadcastIds = await GetVisibleBroadcastIdsAsync(userId);
        if (visibleBroadcastIds.Count == 0) return;
        var now = DateTime.UtcNow;
        await db.Updateable<SNotificationBroadcastState>()
            .SetColumns(x => new SNotificationBroadcastState { DeletedAt = now })
            .Where(x => x.UserId == userId && visibleBroadcastIds.Contains(x.BroadcastId) &&
                x.ReadAt != null && x.DeletedAt == null)
            .ExecuteCommandAsync();
    }

    public async Task<Guid?> CreateAsync(CreateNotificationInput input)
    {
        if (input.UserId == Guid.Empty || input.UserId == input.ActorUserId)
        {
            return null;
        }

        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new UserFriendlyException("通知标题不能为空。");
        }

        var id = IdGenerator.New();
        await db.Insertable(new SNotification
        {
            Id = id,
            UserId = input.UserId,
            ActorUserId = input.ActorUserId,
            Type = string.IsNullOrWhiteSpace(input.Type) ? NotificationTypes.System : input.Type.Trim(),
            Title = title,
            Content = string.IsNullOrWhiteSpace(input.Content) ? null : input.Content.Trim(),
            BizType = string.IsNullOrWhiteSpace(input.BizType) ? null : input.BizType.Trim().ToLowerInvariant(),
            BizId = input.BizId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<int> CreateManyAsync(IReadOnlyCollection<CreateNotificationInput> inputs)
    {
        var rows = inputs
            .Where(x => x.UserId != Guid.Empty && x.UserId != x.ActorUserId)
            .GroupBy(x => new { x.UserId, x.BizType, x.BizId, x.Title })
            .Select(x => x.First())
            .ToList();
        if (rows.Count == 0) return 0;

        var now = DateTime.UtcNow;
        var entities = new List<SNotification>(rows.Count);
        foreach (var input in rows)
        {
            var title = input.Title.Trim();
            if (string.IsNullOrWhiteSpace(title))
                throw new UserFriendlyException("通知标题不能为空。");

            entities.Add(new SNotification
            {
                Id = IdGenerator.New(),
                UserId = input.UserId,
                ActorUserId = input.ActorUserId,
                Type = string.IsNullOrWhiteSpace(input.Type) ? NotificationTypes.System : input.Type.Trim(),
                Title = title,
                Content = string.IsNullOrWhiteSpace(input.Content) ? null : input.Content.Trim(),
                BizType = string.IsNullOrWhiteSpace(input.BizType) ? null : input.BizType.Trim().ToLowerInvariant(),
                BizId = input.BizId,
                CreatedAt = now
            });
        }

        await db.Insertable(entities).ExecuteCommandAsync();
        return entities.Count;
    }

    public async Task<Guid> CreateBroadcastAsync(CreateNotificationBroadcastInput input)
    {
        var title = input.Title.Trim();
        if (string.IsNullOrWhiteSpace(title)) throw new UserFriendlyException("通知标题不能为空。");
        var targets = input.Targets
            .Select(x => new
            {
                Type = x.TargetType.Trim().ToUpperInvariant(),
                x.TargetId
            })
            .ToList();
        if (targets.Count == 0) throw new UserFriendlyException("广播通知必须设置目标范围。");
        foreach (var target in targets)
        {
            if (target.Type is not (NotificationBroadcastTargetTypes.All or
                NotificationBroadcastTargetTypes.User or NotificationBroadcastTargetTypes.Department))
                throw new UserFriendlyException("广播通知目标范围不正确。");
            if (target.Type == NotificationBroadcastTargetTypes.All && target.TargetId.HasValue)
                throw new UserFriendlyException("全体广播不能指定 targetId。");
            if (target.Type != NotificationBroadcastTargetTypes.All &&
                (!target.TargetId.HasValue || target.TargetId == Guid.Empty))
                throw new UserFriendlyException("指定用户或部门广播必须提供 targetId。");
        }
        if (targets.Any(x => x.Type == NotificationBroadcastTargetTypes.All))
        {
            targets = [new { Type = NotificationBroadcastTargetTypes.All, TargetId = (Guid?)null }];
        }
        else
        {
            targets = targets.DistinctBy(x => new { x.Type, x.TargetId }).ToList();
        }

        var id = IdGenerator.New();
        var now = DateTime.UtcNow;
        await db.Insertable(new SNotificationBroadcast
        {
            Id = id,
            ActorUserId = input.ActorUserId,
            Type = string.IsNullOrWhiteSpace(input.Type) ? NotificationTypes.System : input.Type.Trim(),
            Title = title,
            Content = string.IsNullOrWhiteSpace(input.Content) ? null : input.Content.Trim(),
            BizType = string.IsNullOrWhiteSpace(input.BizType) ? null : input.BizType.Trim().ToLowerInvariant(),
            BizId = input.BizId,
            CreatedAt = now
        }).ExecuteCommandAsync();
        await db.Insertable(targets.Select(target => new SNotificationBroadcastTarget
        {
            Id = IdGenerator.New(),
            BroadcastId = id,
            TargetType = target.Type,
            TargetId = target.TargetId
        }).ToList()).ExecuteCommandAsync();
        return id;
    }

    public async Task<int> SendSystemAsync(SendSystemNotificationInput input)
    {
        var title = input.Title.Trim();
        var content = string.IsNullOrWhiteSpace(input.Content) ? null : input.Content.Trim();
        if (input.UserId.HasValue)
        {
            if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == input.UserId.Value && x.State == 1)) return 0;
            await CreateAsync(new CreateNotificationInput
            {
                UserId = input.UserId.Value,
                Type = NotificationTypes.System,
                Title = title,
                Content = content
            });
            return 1;
        }

        var receiverCount = await db.Queryable<SUser>().Where(x => x.State == 1).CountAsync();
        if (receiverCount == 0) return 0;
        await CreateBroadcastAsync(new CreateNotificationBroadcastInput
        {
            Type = NotificationTypes.System,
            Title = title,
            Content = content,
            Targets =
            [
                new CreateNotificationBroadcastTargetInput
                {
                    TargetType = NotificationBroadcastTargetTypes.All
                }
            ]
        });
        return receiverCount;
    }

    private async Task<ISugarQueryable<SNotificationBroadcast>> BuildVisibleBroadcastQueryAsync(Guid userId)
    {
        var departmentIds = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .Select(x => x.DeptId)
            .Distinct()
            .ToListAsync();
        var query = db.Queryable<SNotificationBroadcast>();
        if (departmentIds.Count == 0)
        {
            return query.Where(x => SqlFunc.Subqueryable<SNotificationBroadcastTarget>().Where(target =>
                target.BroadcastId == x.Id &&
                (target.TargetType == NotificationBroadcastTargetTypes.All ||
                 (target.TargetType == NotificationBroadcastTargetTypes.User && target.TargetId == userId)))
                .Any());
        }
        return query.Where(x => SqlFunc.Subqueryable<SNotificationBroadcastTarget>().Where(target =>
            target.BroadcastId == x.Id &&
            (target.TargetType == NotificationBroadcastTargetTypes.All ||
             (target.TargetType == NotificationBroadcastTargetTypes.User && target.TargetId == userId) ||
             (target.TargetType == NotificationBroadcastTargetTypes.Department && target.TargetId != null &&
                departmentIds.Contains(target.TargetId.Value))))
            .Any());
    }

    private async Task<List<Guid>> GetVisibleBroadcastIdsAsync(Guid userId)
    {
        var query = await BuildVisibleBroadcastQueryAsync(userId);
        return await query.Select(x => x.Id).ToListAsync();
    }

    private async Task<bool> IsBroadcastVisibleAsync(Guid broadcastId, Guid userId)
    {
        var query = await BuildVisibleBroadcastQueryAsync(userId);
        return await query.AnyAsync(x => x.Id == broadcastId);
    }
}
