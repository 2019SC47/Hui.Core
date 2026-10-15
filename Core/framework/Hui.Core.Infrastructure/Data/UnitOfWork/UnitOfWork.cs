using Hui.Core.UnitOfWork;
using Microsoft.Extensions.Logging;
using SqlSugar;

namespace Hui.Core.Infrastructure.Data.UnitOfWork;

public sealed class UnitOfWork(
    ISqlSugarClient db,
    ILogger<UnitOfWork> logger) : IUnitOfWork
{
    private readonly List<Func<CancellationToken, Task>> _committedActions = [];
    private readonly List<Func<CancellationToken, Task>> _rollbackActions = [];

    public bool IsActive { get; private set; }

    public async Task BeginAsync(CancellationToken cancellationToken = default)
    {
        if (IsActive)
        {
            throw new InvalidOperationException("The unit of work has already started.");
        }

        await db.Ado.BeginTranAsync();
        IsActive = true;
    }

    public async Task CommitAsync(CancellationToken cancellationToken = default)
    {
        EnsureActive();

        await db.Ado.CommitTranAsync();
        IsActive = false;

        var actions = _committedActions.ToArray();
        ClearActions();
        await ExecuteActionsAsync(actions, "committed", cancellationToken);
    }

    public async Task RollbackAsync(CancellationToken cancellationToken = default)
    {
        if (!IsActive)
        {
            return;
        }

        await db.Ado.RollbackTranAsync();
        IsActive = false;

        var actions = _rollbackActions.ToArray();
        ClearActions();
        await ExecuteActionsAsync(actions, "rollback", cancellationToken);
    }

    public void OnCommitted(Func<CancellationToken, Task> action)
    {
        ArgumentNullException.ThrowIfNull(action);
        _committedActions.Add(action);
    }

    public void OnRollback(Func<CancellationToken, Task> action)
    {
        ArgumentNullException.ThrowIfNull(action);
        _rollbackActions.Add(action);
    }

    public async ValueTask DisposeAsync()
    {
        if (IsActive)
        {
            await RollbackAsync();
        }
    }

    private void EnsureActive()
    {
        if (!IsActive)
        {
            throw new InvalidOperationException("The unit of work has not started.");
        }
    }

    private async Task ExecuteActionsAsync(
        IEnumerable<Func<CancellationToken, Task>> actions,
        string stage,
        CancellationToken cancellationToken)
    {
        foreach (var action in actions)
        {
            try
            {
                await action(cancellationToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unit of work {Stage} callback failed.", stage);
            }
        }
    }

    private void ClearActions()
    {
        _committedActions.Clear();
        _rollbackActions.Clear();
    }
}

