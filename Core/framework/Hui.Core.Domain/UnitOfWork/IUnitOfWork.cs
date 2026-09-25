namespace Hui.Core.UnitOfWork;

public interface IUnitOfWork : IAsyncDisposable
{
    bool IsActive { get; }

    Task BeginAsync(CancellationToken cancellationToken = default);

    Task CommitAsync(CancellationToken cancellationToken = default);

    Task RollbackAsync(CancellationToken cancellationToken = default);

    void OnCommitted(Func<CancellationToken, Task> action);

    void OnRollback(Func<CancellationToken, Task> action);
}

