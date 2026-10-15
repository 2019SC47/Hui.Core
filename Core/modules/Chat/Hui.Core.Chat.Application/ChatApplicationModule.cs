using Hui.Core.System;
using Hui.Core.Social;
using Hui.Core.Storage;
using Volo.Abp.Modularity;
using Hui.Core.AI;
using Microsoft.Extensions.DependencyInjection;
using Volo.Abp.EventBus;

namespace Hui.Core.Chat;

[DependsOn(typeof(AbpEventBusModule), typeof(AiApplicationModule), typeof(ChatDomainModule), typeof(ChatApplicationContractsModule), typeof(HuiCoreSystemDomainModule), typeof(SocialDomainModule), typeof(StorageApplicationModule))]
public class ChatApplicationModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        context.Services.AddOptions<ChatAiOptions>().Bind(context.Services.GetConfiguration().GetSection("ChatAI"));
        context.Services.AddHostedService<ChatAiWorker>();
    }
}
