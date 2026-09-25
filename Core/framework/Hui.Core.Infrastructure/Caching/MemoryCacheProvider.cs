using Hui.Core.Caching;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace Hui.Core.Infrastructure.Caching;

public sealed class MemoryCacheProvider(
    IMemoryCache cache,
    IOptions<CacheOptions> options) : ICache
{
    private readonly CacheOptions _options = options.Value;

    public Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
    {
        return Task.FromResult(cache.TryGetValue(BuildKey(key), out T? value) ? value : default);
    }

    public Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? expiration = null,
        CancellationToken cancellationToken = default)
    {
        var actualExpiration = expiration ?? GetDefaultExpiration();
        if (actualExpiration.HasValue)
        {
            cache.Set(BuildKey(key), value, actualExpiration.Value);
        }
        else
        {
            cache.Set(BuildKey(key), value);
        }

        return Task.CompletedTask;
    }

    public Task RemoveAsync(string key, CancellationToken cancellationToken = default)
    {
        cache.Remove(BuildKey(key));
        return Task.CompletedTask;
    }

    private string BuildKey(string key) => _options.KeyPrefix + key;

    private TimeSpan? GetDefaultExpiration() =>
        _options.DefaultExpirationMinutes.HasValue
            ? TimeSpan.FromMinutes(_options.DefaultExpirationMinutes.Value)
            : null;
}

