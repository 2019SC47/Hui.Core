using Hui.Core.Poll;
using Hui.Core.Social.Entities;
using Hui.Core.Space.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Space;

[ExposeServices(typeof(IPollBindingProvider))]
public sealed class SpacePollBindingProvider(ISqlSugarClient db) : IPollBindingProvider, ITransientDependency
{
    public string TargetType => PollBindingTargetTypes.SpacePost;

    public bool AllowMultiplePrimary => false;

    public async Task<IReadOnlyCollection<Guid>> FilterReadableAsync(IReadOnlyCollection<Guid> targetIds, Guid? userId)
    {
        if (targetIds.Count == 0) return Array.Empty<Guid>();
        var query = db.Queryable<SpacePost>().Where(x => targetIds.Contains(x.Id));
        if (!userId.HasValue)
        {
            return await query.Where(x => x.Visibility == SpaceVisibility.Public).Select(x => x.Id).ToListAsync();
        }

        var uid = userId.Value;
        return await query.Where(x => x.Visibility == SpaceVisibility.Public ||
                x.UserId == uid ||
                (x.Visibility == SpaceVisibility.Friends &&
                 SqlFunc.Subqueryable<SocialFriend>()
                     .Where(friend => friend.UserId == x.UserId && friend.FriendId == uid)
                     .Any()))
            .Select(x => x.Id)
            .ToListAsync();
    }

    public Task<bool> CanBindAsync(Guid targetId, Guid userId) =>
        db.Queryable<SpacePost>().AnyAsync(x => x.Id == targetId && x.UserId == userId);

    public Task<IReadOnlyCollection<Guid>> FilterVotableAsync(IReadOnlyCollection<Guid> targetIds, Guid userId) =>
        FilterReadableAsync(targetIds, userId);
}
