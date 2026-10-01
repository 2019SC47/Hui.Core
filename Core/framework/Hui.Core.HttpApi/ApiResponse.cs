namespace Hui.Core.HttpApi;

public interface IApiResponse
{
}

public sealed class ApiResponse<T> : IApiResponse
{
    public bool Success { get; init; }
    public string Msg { get; init; } = string.Empty;
    public int Code { get; init; }
    public T? Data { get; init; }

    public static ApiResponse<T> Ok(T? data) => new()
    {
        Success = true,
        Msg = "success",
        Code = ApiResponseCodes.Success,
        Data = data
    };

    public static ApiResponse<T> Fail(string msg, int code) => new()
    {
        Success = false,
        Msg = msg,
        Code = code,
        Data = default
    };
}

public static class ApiResponseCodes
{
    public const int Success = 0;
    public const int InvalidArgument = 1000001;
    public const int NotFound = 1000002;
    public const int Conflict = 1000003;
    public const int TooManyRequests = 1000004;
    public const int Unauthorized = 1100001;
    public const int LoginExpired = 1100002;
    public const int Forbidden = 1200001;
    public const int BusinessRule = 1300001;
    public const int StorageNotFound = 1400001;
    public const int StorageTooLarge = 1400002;
    public const int InternalError = 1900001;
}
