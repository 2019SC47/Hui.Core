using System.Net.Http;

namespace Hui.Wpf;

/// <summary>对齐 Core/modules/Recommend 用户端 Controller（/api/v1/me）。</summary>
public sealed class MeApiClient(HttpClient http)
{
    private static string BuildUrl(string path, string? contentType, int pageIndex, int pageSize)
    {
        var url = $"api/v1/me/{path}?pageIndex={pageIndex}&pageSize={pageSize}";
        if (!string.IsNullOrWhiteSpace(contentType)) url += $"&contentType={Uri.EscapeDataString(contentType.Trim())}";
        return url;
    }

    public async Task<PagedResult<UserContentActivityDto>> GetFavoritesAsync(string? contentType, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync(BuildUrl("favorites", contentType, pageIndex, pageSize), cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<UserContentActivityDto>>(response, cancellationToken);
    }

    public async Task<UserContentActivityCountDto> GetFavoriteCountsAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/me/favorites/counts", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<UserContentActivityCountDto>(response, cancellationToken);
    }

    public async Task<PagedResult<UserContentActivityDto>> GetHistoryAsync(string? contentType, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync(BuildUrl("history", contentType, pageIndex, pageSize), cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<UserContentActivityDto>>(response, cancellationToken);
    }

    public async Task<UserContentActivityCountDto> GetHistoryCountsAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/me/history/counts", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<UserContentActivityCountDto>(response, cancellationToken);
    }

    public async Task RemoveHistoryAsync(string contentType, Guid contentId, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/me/history/{Uri.EscapeDataString(contentType)}/{contentId}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task ClearHistoryAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync("api/v1/me/history", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }
}
