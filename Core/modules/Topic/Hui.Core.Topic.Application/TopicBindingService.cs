using Hui.Core.Topic.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Topic;

public sealed class TopicBindingService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ITopicBindingService, ITransientDependency
{
    public async Task SetBindingsAsync(
        string targetType,
        Guid targetId,
        IReadOnlyCollection<Guid> topicIds,
        Guid userId)
    {
        targetType = NormalizeTargetType(targetType);
        if (targetId == Guid.Empty) throw new UserFriendlyException("Topic 绑定目标不能为空。");

        var ids = topicIds.Where(x => x != Guid.Empty).Distinct().ToList();
        if (ids.Count > TopicLimits.MaxTopicsPerTarget)
            throw new UserFriendlyException($"单个内容最多绑定 {TopicLimits.MaxTopicsPerTarget} 个 Topic。");
        if (ids.Count > 0)
        {
            var activeCount = await db.Queryable<TopicInfo>()
                .Where(x => ids.Contains(x.Id) && x.Status == TopicStatuses.Active)
                .CountAsync();
            if (activeCount != ids.Count) throw new UserFriendlyException("绑定的 Topic 不存在或已停用。");
        }

        await unitOfWork.BeginAsync();
        try
        {
            var existing = await db.Queryable<TopicBinding>()
                .Where(x => x.TargetType == targetType && x.TargetId == targetId)
                .Select(x => x.TopicId)
                .ToListAsync();
            var removed = existing.Except(ids).ToList();
            var added = ids.Except(existing).ToList();
            var now = DateTime.UtcNow;

            if (removed.Count > 0)
            {
                await db.Deleteable<TopicBinding>()
                    .Where(x => x.TargetType == targetType && x.TargetId == targetId && removed.Contains(x.TopicId))
                    .ExecuteCommandAsync();
                await db.Updateable<TopicInfo>()
                    .SetColumns(x => new TopicInfo
                    {
                        ContentCount = x.ContentCount - 1,
                        UpdatedAt = now
                    })
                    .Where(x => removed.Contains(x.Id) && x.ContentCount > 0)
                    .ExecuteCommandAsync();
            }

            if (added.Count > 0)
            {
                await db.Insertable(added.Select(topicId => new TopicBinding
                {
                    TopicId = topicId,
                    TargetType = targetType,
                    TargetId = targetId,
                    CreatedBy = userId,
                    CreatedAt = now
                }).ToList()).ExecuteCommandAsync();
                await db.Updateable<TopicInfo>()
                    .SetColumns(x => new TopicInfo
                    {
                        ContentCount = x.ContentCount + 1,
                        UpdatedAt = now
                    })
                    .Where(x => added.Contains(x.Id))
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

    public async Task<IReadOnlyList<TopicDto>> GetTopicsAsync(
        string targetType,
        Guid targetId,
        Guid? viewerUserId = null)
    {
        targetType = NormalizeTargetType(targetType);
        var rows = await db.Queryable<TopicBinding, TopicInfo>((binding, topic) =>
                new object[] { JoinType.Inner, binding.TopicId == topic.Id })
            .Where((binding, topic) => binding.TargetType == targetType && binding.TargetId == targetId &&
                topic.Status == TopicStatuses.Active)
            .OrderBy((binding, topic) => binding.CreatedAt, OrderByType.Asc)
            .Select((binding, topic) => new TopicDto
            {
                Id = topic.Id,
                CreatorUserId = topic.CreatorUserId,
                Code = topic.Code,
                Name = topic.Name,
                Description = topic.Description,
                CoverFileId = topic.CoverFileId,
                Status = topic.Status,
                FollowerCount = topic.FollowerCount,
                ContentCount = topic.ContentCount,
                Revision = topic.Revision,
                CreatedAt = topic.CreatedAt,
                UpdatedAt = topic.UpdatedAt
            })
            .ToListAsync();

        var followedIds = new HashSet<Guid>();
        if (viewerUserId.HasValue && rows.Count > 0)
        {
            var ids = rows.Select(x => x.Id).ToArray();
            followedIds = (await db.Queryable<TopicFollow>()
                    .Where(x => x.UserId == viewerUserId.Value && ids.Contains(x.TopicId))
                    .Select(x => x.TopicId)
                    .ToListAsync())
                .ToHashSet();
        }

        foreach (var row in rows) row.Followed = followedIds.Contains(row.Id);
        return rows;
    }

    private static string NormalizeTargetType(string targetType)
    {
        var value = targetType.Trim().ToLowerInvariant();
        if (!TopicBindingTargetTypes.All.Contains(value))
            throw new UserFriendlyException("当前业务对象不支持 Topic 绑定。");
        return value;
    }
}
