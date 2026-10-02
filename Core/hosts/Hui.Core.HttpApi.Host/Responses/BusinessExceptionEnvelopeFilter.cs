using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Volo.Abp;

namespace Hui.Core.HttpApi.Host.Responses;

// 把 Application / Domain 抛出的 UserFriendlyException 收口到统一包络：HTTP 403、code=1300001。
// ABP 的 AbpExceptionFilter 对 BusinessException 仍会输出 {"error":...} 形状；本过滤器不依赖执行顺序——
// 若先于 ABP 执行，ExceptionHandled 使其跳过；若后于 ABP 执行，覆写 Result 保证最终响应是包络。
public sealed class BusinessExceptionEnvelopeFilter : IAsyncExceptionFilter
{
    public Task OnExceptionAsync(ExceptionContext context)
    {
        if (context.Exception is not UserFriendlyException)
        {
            return Task.CompletedTask;
        }

        context.ExceptionHandled = true;
        context.Result = new ObjectResult(ApiResponse<object?>.Fail(context.Exception.Message, ApiResponseCodes.BusinessRule))
        {
            StatusCode = StatusCodes.Status403Forbidden
        };
        return Task.CompletedTask;
    }
}
