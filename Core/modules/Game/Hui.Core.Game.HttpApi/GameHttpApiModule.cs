using Volo.Abp.Modularity;

namespace Hui.Core.Game;

[DependsOn(typeof(GameApplicationModule))]
public class GameHttpApiModule : AbpModule
{
}
