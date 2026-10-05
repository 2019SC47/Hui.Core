using System.Diagnostics;
using Hui.Core.Infrastructure.Diagnostics;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class ApiRequestLoggingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger _logger;

    public ApiRequestLoggingMiddleware(RequestDelegate next, ILoggerFactory loggerFactory)
    {
        _next = next;
        _logger = loggerFactory.CreateLogger(CoreLogCategories.Api);
    }

    public async Task InvokeAsync(HttpContext context)
    {
        if (!IsApiRequest(context.Request.Path))
        {
            await _next(context);
            return;
        }

        var stopwatch = Stopwatch.StartNew();
        try
        {
            await _next(context);
            stopwatch.Stop();

            var traceId = Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier;
            if (context.Response.StatusCode >= StatusCodes.Status500InternalServerError)
            {
                _logger.LogError(
                    "[API] {Method} {Path} => {StatusCode} {Elapsed:0.0} ms TraceId={TraceId}",
                    context.Request.Method,
                    context.Request.Path.Value,
                    context.Response.StatusCode,
                    stopwatch.Elapsed.TotalMilliseconds,
                    traceId);
                return;
            }

            _logger.LogInformation(
                "[API] {Method} {Path} => {StatusCode} {Elapsed:0.0} ms TraceId={TraceId}",
                context.Request.Method,
                context.Request.Path.Value,
                context.Response.StatusCode,
                stopwatch.Elapsed.TotalMilliseconds,
                traceId);
        }
        catch
        {
            stopwatch.Stop();
            var traceId = Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier;
            _logger.LogError(
                "[API] {Method} {Path} => FAILED {Elapsed:0.0} ms TraceId={TraceId}",
                context.Request.Method,
                context.Request.Path.Value,
                stopwatch.Elapsed.TotalMilliseconds,
                traceId);
            throw;
        }
    }

    private static bool IsApiRequest(PathString path)
    {
        return path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase) ||
               path.StartsWithSegments("/hubs", StringComparison.OrdinalIgnoreCase);
    }
}
