using Hui.Core.HttpApi;
using Hui.Core.HttpApi.Host.Responses;

namespace Hui.Core.HttpApi.Host.Middleware;

public sealed class GlobalExceptionMiddleware(
    RequestDelegate next,
    ILogger<GlobalExceptionMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex) when (!context.Response.HasStarted)
        {
            logger.LogError(ex, "Unhandled exception. TraceId: {TraceId}", context.TraceIdentifier);
            await ApiResponseWriter.WriteErrorAsync(
                context,
                StatusCodes.Status500InternalServerError,
                ApiResponseCodes.InternalError,
                "系统内部错误。");
        }
    }
}

