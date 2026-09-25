using System.Diagnostics;
using Hui.Core.System.OperationLogs;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class OperationLogMiddleware(RequestDelegate next, ILogger<OperationLogMiddleware> logger)
{
    private static readonly HashSet<string> WriteMethods = new(StringComparer.OrdinalIgnoreCase)
    {
        HttpMethods.Post,
        HttpMethods.Put,
        HttpMethods.Patch,
        HttpMethods.Delete
    };

    public async Task InvokeAsync(HttpContext context, OperationLogService service)
    {
        var shouldLog = context.Request.Path.StartsWithSegments("/api") && WriteMethods.Contains(context.Request.Method);
        if (!shouldLog)
        {
            await next(context);
            return;
        }

        var stopwatch = Stopwatch.StartNew();
        var success = true;
        var statusCode = StatusCodes.Status200OK;
        try
        {
            await next(context);
            statusCode = context.Response.StatusCode;
            success = statusCode < 400;
        }
        catch
        {
            success = false;
            statusCode = StatusCodes.Status500InternalServerError;
            throw;
        }
        finally
        {
            stopwatch.Stop();
            try
            {
                await service.WriteAsync(new WriteOperationLogInput
                {
                    UserId = GetGuidClaim(context, "Uid", "sub"),
                    EmployeeId = GetGuidClaim(context, "EmployeeId"),
                    OrgId = GetGuidClaim(context, "OrgId"),
                    Method = context.Request.Method,
                    Path = context.Request.Path.Value ?? string.Empty,
                    StatusCode = statusCode,
                    Success = success,
                    DurationMs = stopwatch.ElapsedMilliseconds,
                    Ip = context.Connection.RemoteIpAddress?.ToString(),
                    UserAgent = Truncate(context.Request.Headers.UserAgent.ToString(), 500),
                    TraceId = context.TraceIdentifier
                });
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to write operation log for {Method} {Path}", context.Request.Method, context.Request.Path);
            }
        }
    }

    private static Guid? GetGuidClaim(HttpContext context, params string[] claimTypes)
    {
        foreach (var claimType in claimTypes)
        {
            var value = context.User.FindFirst(claimType)?.Value;
            if (Guid.TryParse(value, out var id)) return id;
        }
        return null;
    }

    private static string? Truncate(string value, int maxLength) =>
        string.IsNullOrWhiteSpace(value) ? null : value[..Math.Min(value.Length, maxLength)];
}
