using Volo.Abp.DependencyInjection;
using Volo.Abp.EventBus;

namespace Hui.Core.Chat;

public sealed class ChatAiMessageSentHandler(ChatAiWakeup wakeup) : ILocalEventHandler<ChatMessageSentEvent>, ITransientDependency
{
    public Task HandleEventAsync(ChatMessageSentEvent eventData)
    {
        if (eventData.AiReplyQueued) wakeup.Signal();
        return Task.CompletedTask;
    }
}
