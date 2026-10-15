namespace Hui.Core.AI;

public sealed class AiExecutionContextAccessor : IAiExecutionContextAccessor
{
    private sealed record Holder(AiExecutionContext Context, Holder? Parent);
    private readonly AsyncLocal<Holder?> current = new();

    public AiExecutionContext? Current => current.Value?.Context;

    public IDisposable Push(AiExecutionContext context)
    {
        var previous = current.Value;
        current.Value = new(context, previous);
        return new Scope(() => current.Value = previous);
    }

    private sealed class Scope(Action dispose) : IDisposable
    {
        private Action? action = dispose;
        public void Dispose() => Interlocked.Exchange(ref action, null)?.Invoke();
    }
}
