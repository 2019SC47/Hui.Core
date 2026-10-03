using Hui.Core.Circle.Entities;
using Hui.Core.Poll;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Circle;

[ExposeServices(typeof(IPollBindingProvider))]
public sealed class CirclePollBindingProvider(ISqlSugarClient db) : IPollBindingProvider, ITransientDependency
{
    public string TargetType => PollBindingTargetTypes.Circle;
    public bool AllowMultiplePrimary => true;

    public async Task<IReadOnlyCollection<Guid>> FilterReadableAsync(IReadOnlyCollection<Guid> targetIds, Guid? userId)
    {
        if (targetIds.Count == 0) return Array.Empty<Guid>();

        var query = db.Queryable<CircleInfo>().Where(x => targetIds.Contains(x.Id) && x.Status != CircleStatuses.Disabled);
        if (!userId.HasValue)
        {
            return await query
                .Where(x => x.Visibility == CircleVisibilities.Public || x.Visibility == CircleVisibilities.Unlisted)
                .Select(x => x.Id)
                .ToListAsync();
        }

        var uid = userId.Value;
        return await query
            .Where(x => x.Visibility == CircleVisibilities.Public || x.Visibility == CircleVisibilities.Unlisted ||
                SqlFunc.Subqueryable<CircleMember>()
                    .Where(member => member.CircleId == x.Id && member.UserId == uid && member.Status == CircleMemberStatuses.Active)
                    .Any())
            .Select(x => x.Id)
            .ToListAsync();
    }

    public Task<bool> CanBindAsync(Guid targetId, Guid userId) =>
        db.Queryable<CircleInfo, CircleMember>((circle, member) => new object[]
            {
                JoinType.Inner, circle.Id == member.CircleId
            })
            .Where((circle, member) => circle.Id == targetId && circle.Status == CircleStatuses.Active &&
                member.UserId == userId && member.Status == CircleMemberStatuses.Active &&
                (member.RoleCode == CircleMemberRoles.Owner || member.RoleCode == CircleMemberRoles.Admin || member.RoleCode == CircleMemberRoles.Moderator))
            .AnyAsync();

    public async Task<IReadOnlyCollection<Guid>> FilterVotableAsync(IReadOnlyCollection<Guid> targetIds, Guid userId)
    {
        if (targetIds.Count == 0) return Array.Empty<Guid>();
        return await db.Queryable<CircleInfo, CircleMember>((circle, member) => new object[]
            {
                JoinType.Inner, circle.Id == member.CircleId
            })
            .Where((circle, member) => targetIds.Contains(circle.Id) && circle.Status == CircleStatuses.Active &&
                member.UserId == userId && member.Status == CircleMemberStatuses.Active)
            .Select((circle, member) => circle.Id)
            .ToListAsync();
    }
}
