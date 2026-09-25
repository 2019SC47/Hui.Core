using Microsoft.AspNetCore.SignalR;

namespace Hui.Core.Chat;

public sealed class SignalRChatNotifier(IHubContext<ChatHub> hub) : IChatNotifier
{
    public Task MessageCreatedAsync(ChatMessageDto message, CancellationToken cancellationToken = default)
    {
        return hub.Clients.Group(ChatHub.GetGroup(message.SessionId))
            .SendAsync("MessageCreated", message, cancellationToken);
    }
}
