using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class VideoApiClient(HttpClient http)
{
    public async Task<List<VideoCategoryDto>> GetCategoriesAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/videos/categories", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<VideoCategoryDto>>(response, cancellationToken);
    }

    /// <summary>sort 取 Core 排序档位：latest（缺省）/ popular / liked。</summary>
    public async Task<PagedResult<VideoDto>> GetVideosAsync(Guid? categoryId, string? keyword, string? sort, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/videos?pageIndex={pageIndex}&pageSize={pageSize}";
        if (categoryId.HasValue) url += $"&categoryId={categoryId.Value}";
        if (!string.IsNullOrWhiteSpace(keyword)) url += $"&keyword={Uri.EscapeDataString(keyword.Trim())}";
        if (!string.IsNullOrWhiteSpace(sort)) url += $"&sort={Uri.EscapeDataString(sort.Trim())}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<VideoDto>>(response, cancellationToken);
    }

    public async Task<VideoDetailDto> GetVideoAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/videos/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<VideoDetailDto>(response, cancellationToken);
    }

    public async Task AddPlayAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/videos/{id}/play", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task SaveProgressAsync(Guid id, double seconds, double durationSeconds, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync($"api/v1/videos/{id}/progress",
            new { seconds, durationSeconds }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<ToggleResultDto> ToggleLikeAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/videos/{id}/like", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleResultDto>(response, cancellationToken);
    }

    public async Task<ToggleResultDto> ToggleFavoriteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/videos/{id}/favorite", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleResultDto>(response, cancellationToken);
    }
}
