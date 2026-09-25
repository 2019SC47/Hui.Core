using Hui.Core.System;
using Hui.Core.Social;
using Hui.Core.Storage;
using Volo.Abp.Modularity;

namespace Hui.Core.Chat;

[DependsOn(typeof(ChatDomainModule), typeof(ChatApplicationContractsModule), typeof(HuiCoreSystemDomainModule), typeof(SocialDomainModule), typeof(StorageApplicationModule))]
public class ChatApplicationModule : AbpModule
{
}
