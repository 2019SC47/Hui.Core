using System.Reflection;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Microsoft.Extensions.Logging.Abstractions;
using SqlSugar;

static class UnitOfWorkAsyncChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        var ado = DispatchProxy.Create<IAdo, TransactionAdoProbe>();
        var probe = (TransactionAdoProbe)ado;
        var client = DispatchProxy.Create<ISqlSugarClient, TransactionClientProbe>();
        ((TransactionClientProbe)client).Ado = ado;
        var unit = new UnitOfWork(client, NullLogger<UnitOfWork>.Instance);
        var completion = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        probe.Begin = () => completion.Task;
        var beginning = unit.BeginAsync();
        check(!beginning.IsCompleted && !unit.IsActive, "async begin waits before marking transaction active");
        completion.SetResult();
        await beginning;
        try { await unit.BeginAsync(); throw new InvalidOperationException("duplicate begin accepted"); }
        catch (InvalidOperationException error) when (error.Message.Contains("already started")) { }
        check(unit.IsActive && probe.BeginCalls == 1, "duplicate begin never calls database again");

        var committed = 0;
        var rolledBack = 0;
        unit.OnCommitted(_ => { committed++; return Task.CompletedTask; });
        unit.OnRollback(_ => { rolledBack++; return Task.CompletedTask; });
        completion = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        probe.Commit = () => completion.Task;
        var committing = unit.CommitAsync();
        check(!committing.IsCompleted && unit.IsActive && committed == 0, "async commit waits before callbacks and state change");
        completion.SetException(new InvalidOperationException("synthetic commit failure"));
        try { await committing; throw new InvalidOperationException("commit failure lost"); }
        catch (InvalidOperationException error) when (error.Message == "synthetic commit failure") { }
        check(unit.IsActive && committed == 0, "commit failure preserves active transaction and suppresses commit callbacks");

        completion = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        probe.Rollback = () => completion.Task;
        var disposing = unit.DisposeAsync().AsTask();
        check(!disposing.IsCompleted && unit.IsActive && rolledBack == 0, "dispose awaits rollback and delays rollback callbacks");
        completion.SetResult();
        await disposing;
        check(!unit.IsActive && rolledBack == 1 && committed == 0, "failed commit is recovered by disposal rollback");
        await unit.DisposeAsync();
        check(probe.RollbackCalls == 1, "inactive disposal does not repeat rollback");

        probe.Begin = () => Task.FromException(new InvalidOperationException("synthetic begin failure"));
        try { await unit.BeginAsync(); throw new InvalidOperationException("begin failure lost"); }
        catch (InvalidOperationException error) when (error.Message == "synthetic begin failure") { }
        check(!unit.IsActive, "failed begin leaves transaction inactive");
        probe.Begin = () => Task.CompletedTask;
        await unit.BeginAsync();
        probe.Rollback = () => Task.FromException(new InvalidOperationException("synthetic rollback failure"));
        try { await unit.RollbackAsync(); throw new InvalidOperationException("rollback failure lost"); }
        catch (InvalidOperationException error) when (error.Message == "synthetic rollback failure") { }
        check(unit.IsActive, "failed rollback leaves transaction active for recovery");
        probe.Rollback = () => Task.CompletedTask;
        await unit.RollbackAsync();
        probe.Commit = () => Task.CompletedTask;
        await unit.BeginAsync();
        unit.OnCommitted(_ => throw new InvalidOperationException("synthetic callback failure"));
        using var deadline = new CancellationTokenSource();
        var receivedToken = false;
        unit.OnCommitted(token => { receivedToken = token == deadline.Token; return Task.CompletedTask; });
        await unit.CommitAsync(deadline.Token);
        check(!unit.IsActive && receivedToken, "callback failure does not suppress later callbacks or lose caller token");
        check(probe.SyncCalls == 0, "unit of work never invokes synchronous transaction APIs");
    }
}

public class TransactionClientProbe : DispatchProxy
{
    public IAdo Ado { get; set; } = null!;
    protected override object? Invoke(MethodInfo? method, object?[]? arguments) =>
        method?.Name == "get_Ado" ? Ado : throw new NotSupportedException(method?.Name);
}

public class TransactionAdoProbe : DispatchProxy
{
    public Func<Task> Begin { get; set; } = () => Task.CompletedTask;
    public Func<Task> Commit { get; set; } = () => Task.CompletedTask;
    public Func<Task> Rollback { get; set; } = () => Task.CompletedTask;
    public int BeginCalls { get; private set; }
    public int RollbackCalls { get; private set; }
    public int SyncCalls { get; private set; }
    protected override object? Invoke(MethodInfo? method, object?[]? arguments)
    {
        switch (method?.Name)
        {
            case "BeginTranAsync": BeginCalls++; return Begin();
            case "CommitTranAsync": return Commit();
            case "RollbackTranAsync": RollbackCalls++; return Rollback();
            case "BeginTran": case "CommitTran": case "RollbackTran": SyncCalls++; throw new InvalidOperationException("synchronous transaction API invoked");
            default: throw new NotSupportedException(method?.Name);
        }
    }
}
