using Hui.Core.Poll.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Poll;

public sealed class PollBindingService(
    ISqlSugarClient db,
    IEnumerable<IPollBindingProvider> bindingProviders) : IPollBindingService, ITransientDependency
{
    private readonly IReadOnlyDictionary<string, IPollBindingProvider> _providers = bindingProviders
        .GroupBy(x => x.TargetType, StringComparer.OrdinalIgnoreCase)
        .ToDictionary(x => x.Key, x => x.Single(), StringComparer.OrdinalIgnoreCase);

    public async Task BindAsync(Guid pollId, string targetType, Guid targetId, string bindRole, Guid userId)
    {
        targetType = NormalizeTargetType(targetType);
        bindRole = NormalizeBindRole(bindRole);
        if (!_providers.TryGetValue(targetType, out var provider))
            throw new UserFriendlyException("当前业务对象未注册 Poll Binding Provider。");

        var poll = await db.Queryable<PollInfo>()
            .Where(x => x.Id == pollId)
            .Select(x => new { x.Id, x.CreatorUserId, x.Status })
            .FirstAsync();
        if (poll == null) throw new UserFriendlyException("投票不存在。");
        if (poll.CreatorUserId != userId) throw new AbpAuthorizationException("只能绑定自己创建的投票。");
        if (poll.Status == PollStatuses.Cancelled) throw new UserFriendlyException("已取消投票不能绑定业务对象。");
        if (!await provider.CanBindAsync(targetId, userId)) throw new AbpAuthorizationException("无权绑定该业务对象。");

        if (!provider.AllowMultiplePrimary && bindRole == "primary")
        {
            var existsPrimary = await db.Queryable<PollBinding>()
                .AnyAsync(x => x.TargetType == targetType && x.TargetId == targetId && x.BindRole == "primary" && x.PollId != pollId);
            if (existsPrimary) throw new UserFriendlyException("该业务对象已经绑定主投票。");
        }

        if (await db.Queryable<PollBinding>()
            .AnyAsync(x => x.PollId == pollId && x.TargetType == targetType && x.TargetId == targetId && x.BindRole == bindRole))
            return;

        await db.Insertable(new PollBinding
        {
            PollId = pollId,
            TargetType = targetType,
            TargetId = targetId,
            BindRole = bindRole,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
    }

    public async Task<Guid?> GetPrimaryPollIdAsync(string targetType, Guid targetId, Guid? userId)
    {
        targetType = NormalizeTargetType(targetType);
        if (!_providers.TryGetValue(targetType, out var provider)) return null;

        var readable = await provider.FilterReadableAsync([targetId], userId);
        if (!readable.Contains(targetId)) return null;

        return await db.Queryable<PollBinding, PollInfo>((binding, poll) =>
                new object[] { JoinType.Inner, binding.PollId == poll.Id })
            .Where((binding, poll) => binding.TargetType == targetType &&
                binding.TargetId == targetId && binding.BindRole == "primary" &&
                poll.Status != PollStatuses.Cancelled)
            .OrderBy((binding, poll) => binding.CreatedAt, OrderByType.Desc)
            .Select((binding, poll) => (Guid?)binding.PollId)
            .FirstAsync();
    }

    public Task<bool> CanReadAsync(Guid pollId, Guid? userId) => CheckBindingsAsync(pollId, userId, false);

    public Task<bool> CanVoteAsync(Guid pollId, Guid userId) => CheckBindingsAsync(pollId, userId, true);

    private async Task<bool> CheckBindingsAsync(Guid pollId, Guid? userId, bool vote)
    {
        var bindings = await db.Queryable<PollBinding>()
            .Where(x => x.PollId == pollId)
            .Select(x => new { x.TargetType, x.TargetId })
            .ToListAsync();
        if (bindings.Count == 0) return true;
        if (vote && !userId.HasValue) return false;

        foreach (var group in bindings.GroupBy(x => x.TargetType, StringComparer.OrdinalIgnoreCase))
        {
            if (!_providers.TryGetValue(group.Key, out var provider)) continue;
            var targetIds = group.Select(x => x.TargetId).Distinct().ToArray();
            var allowedIds = vote
                ? await provider.FilterVotableAsync(targetIds, userId!.Value)
                : await provider.FilterReadableAsync(targetIds, userId);
            if (allowedIds.Count > 0) return true;
        }

        return false;
    }

    private static string NormalizeTargetType(string targetType)
    {
        var value = targetType.Trim().ToLowerInvariant();
        if (value.Length is < 1 or > 40) throw new UserFriendlyException("Binding targetType 无效。");
        return value;
    }

    private static string NormalizeBindRole(string bindRole)
    {
        var value = string.IsNullOrWhiteSpace(bindRole) ? "primary" : bindRole.Trim().ToLowerInvariant();
        if (value.Length > 20) throw new UserFriendlyException("Binding bindRole 无效。");
        return value;
    }
}
