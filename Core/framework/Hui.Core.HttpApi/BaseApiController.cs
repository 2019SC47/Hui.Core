using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.HttpApi;

public abstract class BaseApiController : AbpControllerBase
{
    protected static ApiResponse<T> Success<T>(T? data) => ApiResponse<T>.Ok(data);

    protected static ApiResponse<object?> Success() => ApiResponse<object?>.Ok(null);

    protected static async Task<ApiResponse<T>> SuccessAsync<T>(Task<T> task) =>
        Success(await task);

    protected static async Task<ApiResponse<object?>> SuccessAsync(Task task)
    {
        await task;
        return Success();
    }

    protected ActionResult<ApiResponse<T>> SuccessOrNotFound<T>(T? data)
    {
        if (data is null)
        {
            return NotFound();
        }

        return Success(data);
    }
}
