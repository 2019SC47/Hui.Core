using Microsoft.Extensions.DependencyInjection;
using Volo.Abp.Modularity;

namespace Hui.Core.Chat;

[DependsOn(typeof(ChatApplicationModule))]
public class ChatHttpApiModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        context.Services.AddSignalR();
        context.Services.AddTransient<IChatNotifier, SignalRChatNotifier>();
        context.Services.AddSingleton<IChatPresenceTracker, ChatPresenceTracker>();
    }
}
