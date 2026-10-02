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

    public async Task<PagedResult<BlogCommentDto>> GetCommentsAsync(Guid postId, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/blog/posts/{postId}/comments?pageIndex={pageIndex}&pageSize={pageSize}".Replace("{postId}", postId.ToString()), cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<BlogCommentDto>>(response, cancellationToken);
    }

    public async Task<Guid> AddCommentAsync(Guid postId, string content, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/blog/posts/{postId}/comments".Replace("{postId}", postId.ToString()),
            new { content }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task<ToggleBlogResultDto> ToggleLikeAsync(Guid postId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync("api/v1/blog/posts/{postId}/like".Replace("{postId}", postId.ToString()), null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleBlogResultDto>(response, cancellationToken);
    }

    public async Task<ToggleBlogResultDto> ToggleFavoriteAsync(Guid postId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync("api/v1/blog/posts/{postId}/favorite".Replace("{postId}", postId.ToString()), null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleBlogResultDto>(response, cancellationToken);
    }

    public async Task<BlogPostDetailDto> GetPostAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/blog/posts/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<BlogPostDetailDto>(response, cancellationToken);
    }
}
