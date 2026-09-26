using Volo.Abp.Modularity;

namespace Hui.Core.Game.Admin;

[DependsOn(typeof(GameAdminApplicationModule))]
public class GameAdminHttpApiModule : AbpModule
{
}
