using Volo.Abp.Modularity;

namespace Hui.Core.Chat;

[DependsOn(typeof(ChatDomainSharedModule))]
public class ChatApplicationContractsModule : AbpModule
{
}
