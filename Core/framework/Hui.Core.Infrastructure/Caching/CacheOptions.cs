namespace Hui.Core.Infrastructure.Caching;

public sealed class CacheOptions
{
    public const string SectionName = "Cache";

    public string Provider { get; set; } = "Memory";

    public RedisCacheOptions Redis { get; set; } = new();
}

public sealed class RedisCacheOptions
{
    public string ConnectionString { get; set; } = "127.0.0.1:6379";
}

