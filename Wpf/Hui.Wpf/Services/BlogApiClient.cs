using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class BlogApiClient(HttpClient http)
{
    public async Task<PagedResult<BlogPostDto>> GetPostsAsync(string? keyword, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/blog/posts?pageIndex={pageIndex}&pageSize={pageSize}";
        if (!string.IsNullOrWhiteSpace(keyword)) url += $"&keyword={Uri.EscapeDataString(keyword.Trim())}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<BlogPostDto>>(response, cancellationToken);
    }

    public async Task<BlogPostDetailDto> GetPostAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/blog/posts/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<BlogPostDetailDto>(response, cancellationToken);
    }
}
