using Hui.Core.Forum.Entities;
using Hui.Core.Poll;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Forum;

[ExposeServices(typeof(IPollBindingProvider))]
public sealed class ForumPollBindingProvider(ISqlSugarClient db) : IPollBindingProvider, ITransientDependency
{
    public string TargetType => PollBindingTargetTypes.ForumTopic;

    public bool AllowMultiplePrimary => false;

    public async Task<IReadOnlyCollection<Guid>> FilterReadableAsync(IReadOnlyCollection<Guid> targetIds, Guid? userId)
    {
        if (targetIds.Count == 0) return Array.Empty<Guid>();
        var query = db.Queryable<ForumTopic>().Where(x => targetIds.Contains(x.Id));
        if (userId.HasValue)
        {
            var uid = userId.Value;
            query = query.Where(x => x.Status == ForumTopicStatus.Published ||
                x.Status == ForumTopicStatus.Closed || x.AuthorId == uid);
        }
        else
        {
            query = query.Where(x => x.Status == ForumTopicStatus.Published || x.Status == ForumTopicStatus.Closed);
        }
        return await query.Select(x => x.Id).ToListAsync();
    }

    public Task<bool> CanBindAsync(Guid targetId, Guid userId) =>
        db.Queryable<ForumTopic>().AnyAsync(x => x.Id == targetId && x.AuthorId == userId);

    public Task<IReadOnlyCollection<Guid>> FilterVotableAsync(IReadOnlyCollection<Guid> targetIds, Guid userId) =>
        FilterReadableAsync(targetIds, userId);
}
