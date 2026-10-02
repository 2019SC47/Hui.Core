using System.Net.Http;
using System.Net.Http.Json;

namespace Hui.Wpf;

public sealed class SocialApiClient(HttpClient http)
{
    public async Task<PagedResult<SocialUserDto>> SearchUsersAsync(string keyword, int pageIndex = 1, int pageSize = 20, CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync(
            $"api/v1/social/users?keyword={Uri.EscapeDataString(keyword)}&pageIndex={pageIndex}&pageSize={pageSize}", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<SocialUserDto>>(response, cancellationToken);
    }

    public async Task SendRequestAsync(Guid toUserId, string? message, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/social/requests",
            new { toUserId, message }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<List<FriendDto>> GetFriendsAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/social/friends", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<FriendDto>>(response, cancellationToken);
    }

    public async Task<List<ContactGroupDto>> GetGroupsAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/social/groups", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<ContactGroupDto>>(response, cancellationToken);
    }

    public async Task<Guid> SaveGroupAsync(string name, Guid? id = null, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsJsonAsync("api/v1/social/groups/save",
            new { id, name }, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<Guid>(response, cancellationToken);
    }

    public async Task DeleteGroupAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/social/groups/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task<List<FriendRequestDto>> GetReceivedRequestsAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/social/requests/received", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<FriendRequestDto>>(response, cancellationToken);
    }

    public async Task<List<FriendRequestDto>> GetSentRequestsAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/social/requests/sent", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<List<FriendRequestDto>>(response, cancellationToken);
    }

    public async Task AcceptRequestAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/social/requests/{id}/accept", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task RejectRequestAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/social/requests/{id}/reject", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task UpdateFriendAsync(Guid friendId, string? remark, Guid? groupId, CancellationToken cancellationToken = default)
    {
        using var response = await http.PutAsJsonAsync($"api/v1/social/friends/{friendId}",
            new { remark, groupId }, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task DeleteFriendAsync(Guid friendId, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/social/friends/{friendId}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }
}

public sealed class NotificationApiClient(HttpClient http)
{
    private const int PageSize = 30;

    public async Task<PagedResult<NotificationDto>> GetListAsync(bool? isRead, int pageIndex = 1, CancellationToken cancellationToken = default)
    {
        var url = $"api/v1/notifications?pageIndex={pageIndex}&pageSize={PageSize}";
        if (isRead.HasValue) url += $"&isRead={isRead.Value.ToString().ToLowerInvariant()}";
        using var response = await http.GetAsync(url, cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<PagedResult<NotificationDto>>(response, cancellationToken);
    }

    public async Task<int> GetUnreadCountAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.GetAsync("api/v1/notifications/unread-count", cancellationToken);
        return await ApiEnvelopeReader.ReadAsync<int>(response, cancellationToken);
    }

    public async Task MarkReadAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync($"api/v1/notifications/{id}/read", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task MarkAllReadAsync(CancellationToken cancellationToken = default)
    {
        using var response = await http.PostAsync("api/v1/notifications/read-all", null, cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        using var response = await http.DeleteAsync($"api/v1/notifications/{id}", cancellationToken);
        await ApiEnvelopeReader.ReadVoidAsync(response, cancellationToken);
    }
}
