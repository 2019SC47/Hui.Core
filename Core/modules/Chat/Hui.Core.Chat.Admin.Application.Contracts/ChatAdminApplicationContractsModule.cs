using Volo.Abp.Modularity;

namespace Hui.Core.Chat.Admin;

[DependsOn(typeof(ChatDomainSharedModule))]
public class ChatAdminApplicationContractsModule : AbpModule
{
}
