namespace Hui.Core.AI;

public sealed class AiRequestGate : IDisposable, Volo.Abp.DependencyInjection.ISingletonDependency
{
    public SemaphoreSlim Local { get; } = new(1, 1);
    public SemaphoreSlim External { get; } = new(2, 2);
    public void Dispose()
    {
        Local.Dispose();
        External.Dispose();
    }
}
