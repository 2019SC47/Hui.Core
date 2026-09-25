using Volo.Abp.Modularity;

namespace Hui.Core.Chat.Admin;

[DependsOn(typeof(ChatDomainModule), typeof(ChatAdminApplicationContractsModule))]
public class ChatAdminApplicationModule : AbpModule
{
}
