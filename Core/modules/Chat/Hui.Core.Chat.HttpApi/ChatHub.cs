using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Hui.Core.Chat;

[Authorize]
public class ChatHub : Hub
{
    public async Task JoinSession(Guid sessionId)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, GetGroup(sessionId));
    }

    public async Task LeaveSession(Guid sessionId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetGroup(sessionId));
    }

    internal static string GetGroup(Guid sessionId) => $"chat:{sessionId:N}";
}
