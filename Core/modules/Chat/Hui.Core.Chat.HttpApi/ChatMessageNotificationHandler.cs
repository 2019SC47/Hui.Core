using Microsoft.Extensions.Logging;
using Volo.Abp.DependencyInjection;
using Volo.Abp.EventBus;

namespace Hui.Core.Chat;

public sealed class ChatMessageNotificationHandler(IChatNotifier notifier, ILogger<ChatMessageNotificationHandler> logger)
    : ILocalEventHandler<ChatMessageSentEvent>, ILocalEventHandler<ChatMessageRecalledEvent>, ITransientDependency
{
    public async Task HandleEventAsync(ChatMessageSentEvent eventData)
    {
        await NotifyAsync(() => notifier.MessageCreatedAsync(eventData.Message), eventData.Message.Id, "MessageCreated");
        await NotifyAsync(() => notifier.SessionChangedAsync(eventData.Message.SessionId, eventData.MemberIds), eventData.Message.Id, "SessionChanged");
    }

    public async Task HandleEventAsync(ChatMessageRecalledEvent eventData)
    {
        await NotifyAsync(() => notifier.MessageRecalledAsync(eventData.Message), eventData.Message.Id, "MessageRecalled");
        await NotifyAsync(() => notifier.SessionChangedAsync(eventData.Message.SessionId, eventData.MemberIds), eventData.Message.Id, "SessionChanged");
    }

    private async Task NotifyAsync(Func<Task> notify, Guid messageId, string eventName)
    {
        try { await notify(); }
        catch (Exception exception)
        {
            logger.LogWarning("Chat notification {EventName} for {MessageId} failed: {ErrorType}", eventName, messageId, exception.GetType().Name);
        }
    }
}
