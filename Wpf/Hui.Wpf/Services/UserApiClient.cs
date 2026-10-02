using System.Net.Http;

namespace Hui.Wpf;

public sealed class UserApiClient(HttpClient http)
{
    /// <summary>批量取用户简要资料；匿名可用，单次上限 200 个。</summary>
    public async Task<List<UserBriefDto>> GetUserBriefsAsync(IEnumerable<Guid> ids, CancellationToken cancellationToken = default)
    {
        var query = string.Join(",", ids.Select(id => id.ToString()));
        using var response = await http.GetAsync($"api/v1/users/batch?ids={Uri.EscapeDataString(query)}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<UserBriefDto>>(response, cancellationToken);
    }
}
