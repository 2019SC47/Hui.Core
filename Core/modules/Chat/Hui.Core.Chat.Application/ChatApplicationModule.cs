using Hui.Core.System;
using Hui.Core.Social;
using Volo.Abp.Modularity;

namespace Hui.Core.Chat;

[DependsOn(typeof(ChatDomainModule), typeof(ChatApplicationContractsModule), typeof(HuiCoreSystemDomainModule), typeof(SocialDomainModule))]
public class ChatApplicationModule : AbpModule
{
}
