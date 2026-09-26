using Volo.Abp.Modularity;

namespace Hui.Core.Game.Admin;

[DependsOn(typeof(GameDomainSharedModule))]
public class GameAdminApplicationContractsModule : AbpModule
{
}
