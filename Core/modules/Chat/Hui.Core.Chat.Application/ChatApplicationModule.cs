using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Chat;

[DependsOn(typeof(ChatDomainModule), typeof(ChatApplicationContractsModule), typeof(HuiCoreSystemDomainModule))]
public class ChatApplicationModule : AbpModule
{
}
