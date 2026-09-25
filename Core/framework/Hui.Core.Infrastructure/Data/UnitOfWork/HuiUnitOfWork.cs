using Hui.Core.UnitOfWork;
using Microsoft.Extensions.Logging;
using SqlSugar;

namespace Hui.Core.Infrastructure.Data.UnitOfWork;

public sealed class HuiUnitOfWork(
    ISqlSugarClient db,
    ILogger<HuiUnitOfWork> logger) : IHuiUnitOfWork
{
    private readonly List<Func<CancellationToken, Task>> _committedActions = [];
    private readonly List<Func<CancellationToken, Task>> _rollbackActions = [];

    public bool IsActive { get; private set; }

    public Task BeginAsync(CancellationToken cancellationToken = default)
    {
        if (IsActive)
        {
            throw new InvalidOperationException("The unit of work has already started.");
        }

        db.Ado.BeginTran();
        IsActive = true;
        return Task.CompletedTask;
    }

    public async Task CommitAsync(CancellationToken cancellationToken = default)
    {
        EnsureActive();

        db.Ado.CommitTran();
        IsActive = false;

        await ExecuteActionsAsync(_committedActions, "committed", cancellationToken);
        ClearActions();
    }

    public async Task RollbackAsync(CancellationToken cancellationToken = default)
    {
        if (!IsActive)
        {
            return;
        }

        db.Ado.RollbackTran();
        IsActive = false;

        await ExecuteActionsAsync(_rollbackActions, "rollback", cancellationToken);
        ClearActions();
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

