using Hui.Core.Caching;
using Microsoft.Extensions.Caching.Memory;

namespace Hui.Core.Infrastructure.Caching;

public sealed class MemoryCacheProvider(IMemoryCache cache) : ICache
{
    public Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
    {
        return Task.FromResult(cache.TryGetValue(key, out T? value) ? value : default);
    }

    public Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? expiration = null,
        CancellationToken cancellationToken = default)
    {
        if (expiration.HasValue)
        {
            cache.Set(key, value, expiration.Value);
        }
        else
        {
            cache.Set(key, value);
        }

        return Task.CompletedTask;
    }

    public Task RemoveAsync(string key, CancellationToken cancellationToken = default)
    {
        cache.Remove(key);
        return Task.CompletedTask;
    }
}

