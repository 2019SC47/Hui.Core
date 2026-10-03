namespace Hui.Core.Poll;

public interface IPollBindingProvider
{
    string TargetType { get; }
    bool AllowMultiplePrimary { get; }


    Task<IReadOnlyCollection<Guid>> FilterReadableAsync(IReadOnlyCollection<Guid> targetIds, Guid? userId);

    Task<bool> CanBindAsync(Guid targetId, Guid userId);

    Task<IReadOnlyCollection<Guid>> FilterVotableAsync(IReadOnlyCollection<Guid> targetIds, Guid userId);
}

public interface IPollBindingService
{
    Task BindAsync(Guid pollId, string targetType, Guid targetId, string bindRole, Guid userId);

    Task<Guid?> GetPrimaryPollIdAsync(string targetType, Guid targetId, Guid? userId);
}
