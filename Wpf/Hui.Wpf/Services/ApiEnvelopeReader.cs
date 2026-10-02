using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;

namespace Hui.Wpf;

/// <summary>统一解包 ApiResponse 包络；success=false 或非 2xx 抛出带服务端文案的异常。</summary>
public static class ApiEnvelopeReader
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    /// <summary>读取带数据的响应；data 缺失视为失败。</summary>
    public static async Task<T> ReadAsync<T>(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var envelope = await ParseAsync<T>(response, cancellationToken);
        if (envelope is null || !envelope.Success || envelope.Data is null)
        {
            throw new InvalidOperationException(FailureText(envelope, response));
        }
        return envelope.Data;
    }

    /// <summary>读取无数据（void / object?）响应；只看 success 与 HTTP 状态。</summary>
    public static async Task ReadVoidAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var envelope = await ParseAsync<object?>(response, cancellationToken);
        if (envelope is null || !envelope.Success)
        {
            throw new InvalidOperationException(FailureText(envelope, response));
        }
    }

    private static async Task<ApiEnvelope<T>?> ParseAsync<T>(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        try
        {
            return await response.Content.ReadFromJsonAsync<ApiEnvelope<T>>(Options, cancellationToken);
        }
        catch (JsonException)
        {
            throw new InvalidOperationException($"服务响应无法解析（HTTP {(int)response.StatusCode}）。");
        }
    }

    private static string FailureText<T>(ApiEnvelope<T>? envelope, HttpResponseMessage response) =>
        string.IsNullOrWhiteSpace(envelope?.Msg)
            ? $"请求失败（HTTP {(int)response.StatusCode}）。"
            : envelope.Msg.TrimEnd('。') + '。';
}

public sealed class ApiEnvelope<T>
{
    public bool Success { get; init; }
    public string? Msg { get; init; }
    public T? Data { get; init; }
}
