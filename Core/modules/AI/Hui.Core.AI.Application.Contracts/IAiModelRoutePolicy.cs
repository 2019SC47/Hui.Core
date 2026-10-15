namespace Hui.Core.AI;

public interface IAiModelRoutePolicy
{
    Task ValidateAsync(
        string modelCode,
        string dataLevel,
        bool requireLocal,
        CancellationToken cancellationToken = default);
}
