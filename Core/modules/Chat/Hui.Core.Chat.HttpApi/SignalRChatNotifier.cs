using Microsoft.AspNetCore.SignalR;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Chat;

[ExposeServices(typeof(IChatNotifier))]
public sealed class SignalRChatNotifier(IHubContext<ChatHub> hub) : IChatNotifier, ITransientDependency
{
    public Task MessageCreatedAsync(ChatMessageDto message, CancellationToken cancellationToken = default)
    {
        return hub.Clients.Group(ChatHub.GetGroup(message.SessionId))
            .SendAsync("MessageCreated", message, cancellationToken);
    }

    public Task MessageRecalledAsync(ChatMessageDto message, CancellationToken cancellationToken = default)
    {
        return hub.Clients.Group(ChatHub.GetGroup(message.SessionId))
            .SendAsync("MessageRecalled", message, cancellationToken);
    }

    public Task SessionChangedAsync(Guid sessionId, IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default)
    {
        if (userIds.Count == 0) return Task.CompletedTask;
        return hub.Clients.Groups(userIds.Select(ChatHub.GetUserGroup))
            .SendAsync("SessionChanged", sessionId, cancellationToken);
    }
}
