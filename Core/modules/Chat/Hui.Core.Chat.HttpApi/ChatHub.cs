using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Hui.Core.Chat;

[Authorize]
public class ChatHub : Hub
{
    private readonly ChatService service;

    public ChatHub(ChatService service)
    {
        this.service = service;
    }

    public async Task JoinSession(Guid sessionId)
    {
        var userId = GetUserId();
        await service.GetMembersAsync(sessionId, userId);
        await Groups.AddToGroupAsync(Context.ConnectionId, GetGroup(sessionId));
    }

    public async Task LeaveSession(Guid sessionId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetGroup(sessionId));
    }

    internal static string GetGroup(Guid sessionId) => $"chat:{sessionId:N}";

    private Guid GetUserId()
    {
        var value = Context.User?.FindFirst("Uid")?.Value ?? Context.User?.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new HubException("Unauthorized");
    }
}
