using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class AuthApiClient(HttpClient http, SessionService session)
{
    public async Task LoginAsync(string account, string password, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/auth/login", new { account, password }, cancellationToken);
        response.EnsureSuccessStatusCode();
        session.Apply((await response.Content.ReadFromJsonAsync<ApiResponse<TokenDto>>(cancellationToken: cancellationToken))!.Data);
    }

    public async Task<bool> RefreshAsync(CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(session.RefreshToken)) return false;
        using var response = await http.PostAsJsonAsync("api/v1/auth/refresh", new { refreshToken = session.RefreshToken }, cancellationToken);
        if (!response.IsSuccessStatusCode) return false;
        session.Apply((await response.Content.ReadFromJsonAsync<ApiResponse<TokenDto>>(cancellationToken: cancellationToken))!.Data);
        return true;
    }

    private sealed class ApiResponse<T>
    {
        public required T Data { get; init; }
    }
}
