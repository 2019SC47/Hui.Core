using System.Net.Http;

namespace Hui.Wpf;

public sealed class PodcastApiClient(HttpClient http)
{
    public async Task<List<PodcastCategoryDto>> GetCategoriesAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/podcasts/categories", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<PodcastCategoryDto>>(response, cancellationToken);
    }

    public async Task<PagedResult<PodcastDto>> GetPodcastsAsync(Guid? categoryId, string? keyword, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/podcasts?pageIndex={pageIndex}&pageSize={pageSize}";
        if (categoryId.HasValue) url += $"&categoryId={categoryId.Value}";
        if (!string.IsNullOrWhiteSpace(keyword)) url += $"&keyword={Uri.EscapeDataString(keyword.Trim())}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<PodcastDto>>(response, cancellationToken);
    }

    public async Task<PodcastDetailDto> GetPodcastAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/podcasts/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PodcastDetailDto>(response, cancellationToken);
    }

    public async Task<PagedResult<PodcastEpisodeDto>> GetEpisodesAsync(Guid podcastId, int pageIndex, int pageSize = 50, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/podcasts/{podcastId}/episodes?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<PodcastEpisodeDto>>(response, cancellationToken);
    }

    public async Task AddEpisodePlayAsync(Guid episodeId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/podcasts/episodes/{episodeId}/play", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<ToggleResultDto> ToggleSubscribeAsync(Guid podcastId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/podcasts/{podcastId}/subscribe", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleResultDto>(response, cancellationToken);
    }
}
