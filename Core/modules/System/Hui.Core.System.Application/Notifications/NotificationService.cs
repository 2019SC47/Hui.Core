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
        var query = db.Queryable<SNotification, SUser, SUserInfo>((notification, user, info) => new object[]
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
                Title = notification.Title,
                Content = notification.Content,
                IsRead = notification.IsRead,
                ReadAt = notification.ReadAt,
                CreatedAt = notification.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<AdminNotificationDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<NotificationDto>> GetListAsync(NotificationQuery input, Guid userId)
    {
        var query = db.Queryable<SNotification>()
            .Where(x => x.UserId == userId)
            .WhereIF(input.IsRead.HasValue, x => x.IsRead == input.IsRead)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Type), x => x.Type == input.Type)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new NotificationDto
            {
                Id = x.Id,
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

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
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
        return new PageResult<NotificationDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<int> GetUnreadCountAsync(Guid userId) =>
        db.Queryable<SNotification>().Where(x => x.UserId == userId && !x.IsRead).CountAsync();

    public async Task<NotificationUnreadSummaryDto> GetUnreadSummaryAsync(Guid userId)
    {
        var rows = await db.Queryable<SNotification>()
            .Where(x => x.UserId == userId && !x.IsRead)
            .GroupBy(x => x.Type)
            .Select(x => new { Type = x.Type, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();
        return new NotificationUnreadSummaryDto
        {
            Total = rows.Sum(x => x.Count),
            ByType = rows.ToDictionary(x => x.Type, x => x.Count)
        };
    }

    public async Task MarkReadAsync(Guid id, Guid userId)
    {
        var now = DateTime.UtcNow;
        await db.Updateable<SNotification>()
            .SetColumns(x => new SNotification { IsRead = true, ReadAt = now })
            .Where(x => x.Id == id && x.UserId == userId && !x.IsRead)
            .ExecuteCommandAsync();
    }

    public Task MarkAllReadAsync(Guid userId)
    {
        var now = DateTime.UtcNow;
        return db.Updateable<SNotification>()
            .SetColumns(x => new SNotification { IsRead = true, ReadAt = now })
            .Where(x => x.UserId == userId && !x.IsRead)
            .ExecuteCommandAsync();
    }

    public Task DeleteAsync(Guid id, Guid userId) => db.Deleteable<SNotification>()
        .Where(x => x.Id == id && x.UserId == userId)
        .ExecuteCommandAsync();

    public Task ClearReadAsync(Guid userId) => db.Deleteable<SNotification>()
        .Where(x => x.UserId == userId && x.IsRead)
        .ExecuteCommandAsync();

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

    public async Task<int> SendSystemAsync(SendSystemNotificationInput input)
    {
        var title = input.Title.Trim();
        var content = string.IsNullOrWhiteSpace(input.Content) ? null : input.Content.Trim();
        var now = DateTime.UtcNow;

        List<Guid> userIds;
        if (input.UserId.HasValue)
        {
            userIds = await db.Queryable<SUser>()
                .Where(x => x.Id == input.UserId.Value && x.State == 1)
                .Select(x => x.Id)
                .ToListAsync();
        }
        else
        {
            userIds = await db.Queryable<SUser>()
                .Where(x => x.State == 1)
                .Select(x => x.Id)
                .ToListAsync();
        }

        if (userIds.Count == 0)
        {
            return 0;
        }

        await db.Insertable(userIds.Select(userId => new SNotification
        {
            Id = IdGenerator.New(),
            UserId = userId,
            Type = NotificationTypes.System,
            Title = title,
            Content = content,
            CreatedAt = now
        }).ToList()).ExecuteCommandAsync();
        return userIds.Count;
    }
}
