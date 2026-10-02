using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class AuthApiClient(HttpClient http, SessionService session)
{
    public HttpClient Http { get; } = http;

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

    public async Task<AuthMeDto> GetMeAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/auth/me", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<AuthMeDto>(response, cancellationToken);
    }

    public async Task ChangePasswordAsync(string currentPassword, string newPassword, CancellationToken cancellationToken = default)
    {
        using var response = await http.PutAsJsonAsync("api/v1/auth/password",
            new { currentPassword, newPassword }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    private sealed class ApiResponse<T>
    {
        public required T Data { get; init; }
    }
}
