using Volo.Abp.Modularity;
using Hui.Core.System;

namespace Hui.Core.Chat.Admin;

[DependsOn(typeof(ChatApplicationModule), typeof(HuiCoreSystemApplicationModule), typeof(ChatDomainModule), typeof(ChatAdminApplicationContractsModule))]
public class ChatAdminApplicationModule : AbpModule
{
}
