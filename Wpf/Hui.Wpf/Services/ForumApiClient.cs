using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class ForumApiClient(HttpClient http)
{
    public async Task<List<ForumBoardTreeDto>> GetBoardTreeAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/forum/boards/tree", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<ForumBoardTreeDto>>(response, cancellationToken);
    }

    public async Task<PagedResult<ForumTopicDto>> GetTopicsAsync(Guid? boardId, string? keyword, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/forum/topics?pageIndex={pageIndex}&pageSize={pageSize}";
        if (boardId.HasValue) url += $"&boardId={boardId.Value}";
        if (!string.IsNullOrWhiteSpace(keyword)) url += $"&keyword={Uri.EscapeDataString(keyword.Trim())}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<ForumTopicDto>>(response, cancellationToken);
    }

    public async Task<ForumTopicDetailDto> GetTopicAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/forum/topics/{id}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ForumTopicDetailDto>(response, cancellationToken);
    }

    public async Task<PagedResult<ForumReplyDto>> GetRepliesAsync(Guid topicId, int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/forum/topics/{topicId}/replies?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<ForumReplyDto>>(response, cancellationToken);
    }

    public async Task<Guid> AddReplyAsync(Guid topicId, string content, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync($"api/v1/forum/topics/{topicId}/replies",
            new { parentId = (Guid?)null, replyUserId = (Guid?)null, content }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task<ToggleForumResultDto> ToggleLikeAsync(Guid topicId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/forum/topics/{topicId}/like", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleForumResultDto>(response, cancellationToken);
    }

    public async Task<ToggleForumResultDto> ToggleFavoriteAsync(Guid topicId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/forum/topics/{topicId}/favorite", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleForumResultDto>(response, cancellationToken);
    }

    public async Task<Guid> SaveTopicAsync(SaveForumTopicInput input, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/forum/topics/save", input, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task DeleteTopicAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/forum/topics/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }
}
