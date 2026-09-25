using Hui.Core.Caching;
using Microsoft.Extensions.Options;
using System.Text.Json;
using StackExchange.Redis;

namespace Hui.Core.Infrastructure.Caching;

public sealed class RedisCacheProvider(
    IConnectionMultiplexer redis,
    IOptions<CacheOptions> options) : ICache
{
    private readonly IDatabase _database = redis.GetDatabase();
    private readonly CacheOptions _options = options.Value;

    public async Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
    {
        var value = await _database.StringGetAsync(BuildKey(key));
        return value.HasValue ? JsonSerializer.Deserialize<T>(value.ToString()) : default;
    }

    public Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? expiration = null,
        CancellationToken cancellationToken = default)
    {
        var json = JsonSerializer.Serialize(value);
        var actualExpiration = expiration ?? GetDefaultExpiration();
        return actualExpiration.HasValue
            ? _database.StringSetAsync(BuildKey(key), json, actualExpiration.Value)
            : _database.StringSetAsync(BuildKey(key), json);
    }

    public Task RemoveAsync(string key, CancellationToken cancellationToken = default)
    {
        return _database.KeyDeleteAsync(BuildKey(key));
    }

    private string BuildKey(string key) => _options.KeyPrefix + key;

    private TimeSpan? GetDefaultExpiration() =>
        _options.DefaultExpirationMinutes.HasValue
            ? TimeSpan.FromMinutes(_options.DefaultExpirationMinutes.Value)
            : null;
}

