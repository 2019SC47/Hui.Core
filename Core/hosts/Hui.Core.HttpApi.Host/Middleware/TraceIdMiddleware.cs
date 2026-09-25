using System.Diagnostics;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class TraceIdMiddleware(
    RequestDelegate next,
    ILogger<TraceIdMiddleware> logger)
{
    public const string HeaderName = "X-Trace-Id";

    public async Task InvokeAsync(HttpContext context)
    {
        var traceId = Activity.Current?.TraceId.ToString();
        if (string.IsNullOrWhiteSpace(traceId))
        {
            traceId = context.TraceIdentifier;
        }

        context.Response.OnStarting(() =>
        {
            context.Response.Headers[HeaderName] = traceId;
            return Task.CompletedTask;
        });

        using (logger.BeginScope(new Dictionary<string, object>
               {
                   ["TraceId"] = traceId
               }))
        {
            await next(context);
        }
    }
}

