using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Hui.Core.Chat;

[Authorize]
public class ChatHub : Hub
{
    private readonly ChatService service;
    private readonly IChatPresenceTracker presence;

    public ChatHub(ChatService service, IChatPresenceTracker presence)
    {
        this.service = service;
        this.presence = presence;
    }

    public override async Task OnConnectedAsync()
    {
        var userId = GetUserId();
        presence.Connected(userId, Context.ConnectionId);
        await Groups.AddToGroupAsync(Context.ConnectionId, GetUserGroup(userId));
        await base.OnConnectedAsync();
    }

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        presence.Disconnected(Context.ConnectionId);
        return base.OnDisconnectedAsync(exception);
    }

    public async Task JoinSession(Guid sessionId)
    {
        var userId = GetUserId();
        await service.GetMembersAsync(sessionId, userId);
        await Groups.AddToGroupAsync(Context.ConnectionId, GetGroup(sessionId));
        presence.JoinSession(userId, Context.ConnectionId, sessionId);
    }

    public async Task LeaveSession(Guid sessionId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetGroup(sessionId));
        presence.LeaveSession(Context.ConnectionId, sessionId);
    }

    internal static string GetGroup(Guid sessionId) => $"chat:{sessionId:N}";
    internal static string GetUserGroup(Guid userId) => $"chat-user:{userId:N}";

    private Guid GetUserId()
    {
        var value = Context.User?.FindFirst("Uid")?.Value ?? Context.User?.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new HubException("Unauthorized");
    }
}
