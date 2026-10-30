using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;

namespace Hui.Wpf;

/// <summary>刷新结果。服务端明确拒绝才清本地凭证；网络或服务端故障不得据此登出。</summary>
public enum TokenRefreshOutcome
{
    Refreshed,
    Rejected,
    Unavailable
}

public sealed class AuthApiClient(HttpClient http, SessionService session)
{
    public HttpClient Http { get; } = http;

    public async Task LoginAsync(string account, string password, CancellationToken cancellationToken = default)
    {
        using var response = await Http.PostAsJsonAsync("api/v1/auth/login", new { account, password }, cancellationToken);
        response.EnsureSuccessStatusCode();
        session.Apply((await response.Content.ReadFromJsonAsync<ApiResponse<TokenDto>>(cancellationToken: cancellationToken))!.Data);
    }

    public async Task<TokenRefreshOutcome> RefreshAsync(CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(session.RefreshToken)) return TokenRefreshOutcome.Rejected;
        try
        {
            using var response = await Http.PostAsJsonAsync("api/v1/auth/refresh", new { refreshToken = session.RefreshToken }, cancellationToken);
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.BadRequest)
                return TokenRefreshOutcome.Rejected;
            if (!response.IsSuccessStatusCode) return TokenRefreshOutcome.Unavailable;

            var body = await response.Content.ReadFromJsonAsync<ApiResponse<TokenDto>>(cancellationToken: cancellationToken);
            if (body?.Data is null || string.IsNullOrWhiteSpace(body.Data.AccessToken)) return TokenRefreshOutcome.Unavailable;
            session.Apply(body.Data);
            return TokenRefreshOutcome.Refreshed;
        }
        catch (Exception error) when (error is HttpRequestException or JsonException
                                      || (error is TaskCanceledException && !cancellationToken.IsCancellationRequested))
        {
            return TokenRefreshOutcome.Unavailable;
        }
    }

    /// <summary>撤销当前刷新令牌。服务端失败或没有令牌时仍清掉本机会话。</summary>
    public async Task LogoutAsync(CancellationToken cancellationToken = default)
    {
        var refreshToken = session.RefreshToken;
        try
        {
            if (!string.IsNullOrWhiteSpace(refreshToken))
            {
                using var response = await Http.PostAsJsonAsync(
                    "api/v1/auth/logout",
                    new { refreshToken },
                    cancellationToken);
            }
        }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException)
        {
            // 超时和断网都不能把本机留在已退出的中间态
        }
        finally
        {
            session.Clear();
        }
    }

    public async Task<AuthMeDto> GetMeAsync(CancellationToken cancellationToken = default)
    {
        using var response = await Http.GetAsync("api/v1/auth/me", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<AuthMeDto>(response, cancellationToken);
    }

    public async Task ChangePasswordAsync(string currentPassword, string newPassword, CancellationToken cancellationToken = default)
    {
        using var response = await Http.PutAsJsonAsync("api/v1/auth/password",
            new { currentPassword, newPassword }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    private sealed class ApiResponse<T>
    {
        public required T Data { get; init; }
    }
}
