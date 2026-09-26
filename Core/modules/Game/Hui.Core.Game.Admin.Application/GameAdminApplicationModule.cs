using Volo.Abp.Modularity;

namespace Hui.Core.Game.Admin;

[DependsOn(typeof(GameDomainModule), typeof(GameApplicationModule), typeof(GameAdminApplicationContractsModule))]
public class GameAdminApplicationModule : AbpModule
{
}
