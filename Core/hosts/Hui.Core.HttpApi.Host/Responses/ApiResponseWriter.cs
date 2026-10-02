using Hui.Core.HttpApi;

namespace Hui.Core.HttpApi.Host.Responses;

public static class ApiResponseWriter
{
    public static Task WriteErrorAsync(HttpContext context, int statusCode, int code, string msg)
    {
        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/json; charset=utf-8";
        return context.Response.WriteAsJsonAsync(ApiResponse<object?>.Fail(msg, code));
    }

    public static int GetCode(int statusCode) => statusCode switch
    {
        StatusCodes.Status400BadRequest => ApiResponseCodes.InvalidArgument,
        StatusCodes.Status401Unauthorized => ApiResponseCodes.Unauthorized,
        StatusCodes.Status403Forbidden => ApiResponseCodes.Forbidden,
        StatusCodes.Status404NotFound => ApiResponseCodes.NotFound,
        StatusCodes.Status409Conflict => ApiResponseCodes.Conflict,
        StatusCodes.Status413PayloadTooLarge => ApiResponseCodes.InvalidArgument,
        StatusCodes.Status429TooManyRequests => ApiResponseCodes.TooManyRequests,
        >= StatusCodes.Status500InternalServerError => ApiResponseCodes.InternalError,
        _ => ApiResponseCodes.InvalidArgument
    };

    public static string GetDefaultMessage(int statusCode) => statusCode switch
    {
        StatusCodes.Status400BadRequest => "请求参数错误。",
        StatusCodes.Status401Unauthorized => "未登录或登录凭证无效。",
        StatusCodes.Status403Forbidden => "无权限执行该操作。",
        StatusCodes.Status404NotFound => "资源不存在。",
        StatusCodes.Status409Conflict => "请求存在冲突。",
        StatusCodes.Status413PayloadTooLarge => "文件过大。",
        StatusCodes.Status429TooManyRequests => "请求过于频繁，请稍后重试。",
        >= StatusCodes.Status500InternalServerError => "系统内部错误。",
        _ => "请求失败。"
    };
}
