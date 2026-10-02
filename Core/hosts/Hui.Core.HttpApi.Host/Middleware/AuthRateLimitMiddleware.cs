using Hui.Core.System.Configs;
using Hui.Core.HttpApi;
using Hui.Core.HttpApi.Host.Responses;
using Microsoft.Extensions.Caching.Memory;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class AuthRateLimitMiddleware(RequestDelegate next)
{
    private static readonly IReadOnlyDictionary<string, (string ConfigKey, int DefaultLimit)> Rules =
        new Dictionary<string, (string, int)>(StringComparer.OrdinalIgnoreCase)
        {
            ["/api/v1/auth/login"] = ("security.auth.login_per_minute", 15),
            ["/api/v1/auth/register"] = ("security.auth.register_per_minute", 5),
            ["/api/v1/auth/refresh"] = ("security.auth.refresh_per_minute", 60),
            ["/api/v1/auth/qr/create"] = ("security.auth.qr_per_minute", 30),
            ["/api/v1/internal/auth/prepare"] = ("security.auth.internal_per_minute", 15),
            ["/api/v1/internal/auth/login"] = ("security.auth.internal_per_minute", 15)
        };

    public async Task InvokeAsync(HttpContext context, IMemoryCache cache, ConfigService configService)
    {
        if (!HttpMethods.IsPost(context.Request.Method) ||
            !Rules.TryGetValue(context.Request.Path.Value ?? string.Empty, out var rule))
        {
            await next(context);
            return;
        }

        var limit = await configService.GetIntAsync(rule.ConfigKey, rule.DefaultLimit, 1, 10000);
        var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var window = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 60;
        var cacheKey = $"aster:auth-rate:{context.Request.Path}:{ip}:{window}";
        var counter = cache.GetOrCreate(cacheKey, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(2);
            return new RateCounter();
        })!;
        var count = Interlocked.Increment(ref counter.Count);
        if (count > limit)
        {
            context.Response.Headers["Retry-After"] = "60";
            await ApiResponseWriter.WriteErrorAsync(
                context,
                StatusCodes.Status429TooManyRequests,
                ApiResponseCodes.TooManyRequests,
                "请求过于频繁，请稍后重试。");
            return;
        }

        await next(context);
    }

    private sealed class RateCounter
    {
        public int Count;
    }
}
