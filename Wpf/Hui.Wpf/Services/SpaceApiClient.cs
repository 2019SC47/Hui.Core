using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class SpaceApiClient(HttpClient http)
{
    public async Task<PagedResult<SpacePostDto>> GetPostsAsync(int pageIndex, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync($"api/v1/space/posts?pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<SpacePostDto>>(response, cancellationToken);
    }

    public async Task<Guid> SavePostAsync(SaveSpacePostInput input, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/space/posts/save", input, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task DeletePostAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/space/posts/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<ToggleResultDto> ToggleLikeAsync(Guid postId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/space/posts/{postId}/like", null, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<ToggleResultDto>(response, cancellationToken);
    }
}
