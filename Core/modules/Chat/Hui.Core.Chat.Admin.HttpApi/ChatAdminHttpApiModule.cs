using Volo.Abp.Modularity;

namespace Hui.Core.Chat.Admin;

[DependsOn(typeof(ChatAdminApplicationModule))]
public class ChatAdminHttpApiModule : AbpModule
{
}
